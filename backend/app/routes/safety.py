from flask import Blueprint, g, jsonify
from sqlalchemy import or_

from ..extensions import db
from ..helpers import error, get_data, is_blocked_between, login_required
from ..models import (
    CallSession, CallSignal, Follow, ModerationReport, Notification,
    Post, User, UserBlock, utcnow,
)
from ..serializers import user_brief

bp = Blueprint("safety", __name__, url_prefix="/api")

REPORT_REASONS = {"spam", "harassment", "hate", "nudity", "violence", "scam", "impersonation", "other"}


def _active_user(username):
    return User.query.filter_by(username=username.lower(), is_active=True).first()


@bp.get("/users/blocks")
@login_required
def list_blocks():
    rows = UserBlock.query.filter_by(blocker_id=g.me.id).order_by(UserBlock.created_at.desc()).all()
    return jsonify({"users": [user_brief(row.blocked) for row in rows if row.blocked and row.blocked.is_active]})


@bp.post("/users/<username>/block")
@login_required
def block_user(username):
    target = _active_user(username)
    if not target:
        return error("User not found.", 404)
    if target.id == g.me.id:
        return error("You cannot block your own account.")
    existing = UserBlock.query.filter_by(blocker_id=g.me.id, blocked_id=target.id).first()
    if existing:
        return jsonify({"blocked": True})

    db.session.add(UserBlock(blocker_id=g.me.id, blocked_id=target.id))
    # Blocking ends the social connection in both directions and removes pending requests.
    Follow.query.filter(or_(
        (Follow.follower_id == g.me.id) & (Follow.following_id == target.id),
        (Follow.follower_id == target.id) & (Follow.following_id == g.me.id),
    )).delete(synchronize_session=False)
    Notification.query.filter(or_(
        (Notification.receiver_id == g.me.id) & (Notification.sender_id == target.id),
        (Notification.receiver_id == target.id) & (Notification.sender_id == g.me.id),
    )).delete(synchronize_session=False)
    # Stop active calls and discard their transient signalling payloads.
    calls = CallSession.query.filter(
        or_(
            (CallSession.caller_id == g.me.id) & (CallSession.callee_id == target.id),
            (CallSession.caller_id == target.id) & (CallSession.callee_id == g.me.id),
        ), CallSession.status.in_(["ringing", "active"])
    ).all()
    for call in calls:
        call.status = "ended"
        call.ended_at = utcnow()
        call.updated_at = utcnow()
        CallSignal.query.filter_by(call_id=call.id).delete(synchronize_session=False)
    db.session.commit()
    return jsonify({"blocked": True, "message": "Account blocked. You will no longer see each other's profiles or contact each other directly."}), 201


@bp.delete("/users/<username>/block")
@login_required
def unblock_user(username):
    target = _active_user(username)
    if not target:
        return error("User not found.", 404)
    UserBlock.query.filter_by(blocker_id=g.me.id, blocked_id=target.id).delete(synchronize_session=False)
    db.session.commit()
    return jsonify({"blocked": False})


@bp.post("/users/<username>/report")
@login_required
def report_user(username):
    target = _active_user(username)
    if not target:
        return error("User not found.", 404)
    if target.id == g.me.id:
        return error("You cannot report your own account.")
    data = get_data()
    reason = (data.get("reason") or "").strip().lower()
    details = (data.get("details") or "").strip()
    if reason not in REPORT_REASONS:
        return error("Choose a valid report reason: spam, harassment, hate, nudity, violence, scam, impersonation or other.")
    if len(details) > 1000:
        return error("Report details must be 1000 characters or fewer.")
    raw_post_id = data.get("post_id")
    post_id = None
    if raw_post_id not in (None, ""):
        try:
            post_id = int(raw_post_id)
        except (TypeError, ValueError):
            return error("post_id must be a valid post identifier.")
        reported_post = db.session.get(Post, post_id)
        if not reported_post or reported_post.user_id != target.id:
            return error("The reported post does not belong to this account.", 404)
    report = ModerationReport(
        reporter_id=g.me.id, reported_user_id=target.id, post_id=post_id,
        reason=reason, details=details,
    )
    db.session.add(report)
    db.session.commit()
    return jsonify({"report": {"id": report.id, "status": report.status, "message": "Thank you. Your report has been submitted for review."}}), 201
