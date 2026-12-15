"""Authenticated one-to-one audio/video call signalling over REST + WebRTC."""
import base64
import hashlib
import hmac
import json
import time

from datetime import timedelta

from flask import Blueprint, current_app, g, jsonify, request
from sqlalchemy import or_

from ..extensions import db
from ..helpers import is_blocked_between, login_required
from ..models import CallSession, CallSignal, User, utcnow
from ..serializers import user_brief

bp = Blueprint("calls", __name__, url_prefix="/api/calls")


def _current_id():
    return g.me.id


def _participant(call, user_id):
    return user_id in (call.caller_id, call.callee_id)


def _call_payload(call, user_id):
    other_id = call.callee_id if user_id == call.caller_id else call.caller_id
    other = db.session.get(User, other_id)
    return {
        "id": call.id,
        "mode": call.mode,
        "status": call.status,
        "direction": "outgoing" if user_id == call.caller_id else "incoming",
        "created_at": call.created_at.isoformat() + "Z",
        "ended_at": call.ended_at.isoformat() + "Z" if call.ended_at else None,
        "other_user": user_brief(other),
    }


@bp.get("/ice-servers")
@login_required
def ice_servers():
    """Return short-lived TURN credentials when a coturn REST secret is configured."""
    servers = [{"urls": "stun:stun.l.google.com:19302"}]
    secret = current_app.config.get("TURN_SHARED_SECRET", "")
    urls = current_app.config.get("TURN_URLS", [])
    if secret and urls:
        username = f"{int(time.time()) + current_app.config.get('TURN_TTL_SECONDS', 3600)}:{g.me.id}"
        digest = hmac.new(secret.encode("utf-8"), username.encode("utf-8"), hashlib.sha1).digest()
        credential = base64.b64encode(digest).decode("ascii")
        servers.append({"urls": urls, "username": username, "credential": credential})
    return jsonify({"ice_servers": servers})


@bp.get("")
@login_required
def list_calls():
    uid = _current_id()
    # Unanswered rings expire so callers are never left in a permanent ringing state.
    stale = CallSession.query.filter(
        or_(CallSession.caller_id == uid, CallSession.callee_id == uid),
        CallSession.status == "ringing",
        CallSession.created_at < utcnow() - timedelta(seconds=45),
    ).all()
    for item in stale:
        item.status = "missed"
        item.ended_at = utcnow()
        item.updated_at = utcnow()
        CallSignal.query.filter_by(call_id=item.id).delete(synchronize_session=False)
    if stale:
        db.session.commit()
    calls = (CallSession.query.filter(
        or_(CallSession.caller_id == uid, CallSession.callee_id == uid),
        CallSession.status.in_(["ringing", "active"]),
    ).order_by(CallSession.created_at.desc()).limit(10).all())
    return jsonify({"calls": [_call_payload(c, uid) for c in calls]})


@bp.get("/history")
@login_required
def call_history():
    """Return a participant's recent completed and active calls, newest first."""
    uid = _current_id()
    rows = (CallSession.query.filter(
        or_(CallSession.caller_id == uid, CallSession.callee_id == uid)
    ).order_by(CallSession.created_at.desc()).limit(50).all())
    return jsonify({"calls": [_call_payload(item, uid) for item in rows]})


@bp.post("")
@login_required
def start_call():
    uid = _current_id()
    data = request.get_json(silent=True) or {}
    try:
        callee_id = int(data.get("user_id"))
    except (TypeError, ValueError):
        return jsonify({"error": "A valid user_id is required."}), 400
    mode = data.get("mode", "video")
    if mode not in ("audio", "video"):
        return jsonify({"error": "Call mode must be audio or video."}), 400
    if callee_id == uid:
        return jsonify({"error": "You cannot call yourself."}), 400
    callee = db.session.get(User, callee_id)
    if not callee or not callee.is_active or is_blocked_between(uid, callee_id):
        return jsonify({"error": "This family member is not available."}), 404
    active = CallSession.query.filter(
        or_(CallSession.caller_id.in_([uid, callee_id]), CallSession.callee_id.in_([uid, callee_id])),
        CallSession.status.in_(["ringing", "active"]),
    ).first()
    if active:
        return jsonify({"error": "One of the family members is already on a call."}), 409
    call = CallSession(caller_id=uid, callee_id=callee_id, mode=mode, status="ringing")
    db.session.add(call)
    db.session.commit()
    return jsonify({"call": _call_payload(call, uid)}), 201


@bp.post("/<int:call_id>/answer")
@login_required
def answer_call(call_id):
    uid = _current_id()
    call = db.session.get(CallSession, call_id)
    if not call or call.callee_id != uid:
        return jsonify({"error": "Call not found."}), 404
    if call.status != "ringing":
        return jsonify({"error": "This call is no longer ringing."}), 409
    call.status = "active"
    call.updated_at = utcnow()
    db.session.commit()
    return jsonify({"call": _call_payload(call, uid)})


@bp.post("/<int:call_id>/decline")
@bp.post("/<int:call_id>/end")
@login_required
def end_call(call_id):
    uid = _current_id()
    call = db.session.get(CallSession, call_id)
    if not call or not _participant(call, uid):
        return jsonify({"error": "Call not found."}), 404
    if call.status not in ("ended", "declined", "missed"):
        call.status = "declined" if request.path.endswith("/decline") else "ended"
        call.ended_at = utcnow()
        call.updated_at = utcnow()
        CallSignal.query.filter_by(call_id=call.id).delete(synchronize_session=False)
        db.session.commit()
    return jsonify({"call": {"id": call.id, "status": call.status}})


@bp.get("/<int:call_id>/signals")
@login_required
def get_signals(call_id):
    uid = _current_id()
    call = db.session.get(CallSession, call_id)
    if not call or not _participant(call, uid):
        return jsonify({"error": "Call not found."}), 404
    try:
        after = max(0, int(request.args.get("after", 0)))
    except ValueError:
        after = 0
    rows = CallSignal.query.filter(
        CallSignal.call_id == call_id, CallSignal.id > after, CallSignal.sender_id != uid
    ).order_by(CallSignal.id.asc()).limit(100).all()
    return jsonify({"signals": [{"id": s.id, "kind": s.kind, "payload": json.loads(s.payload)} for s in rows], "status": call.status})


@bp.post("/<int:call_id>/signals")
@login_required
def send_signal(call_id):
    uid = _current_id()
    call = db.session.get(CallSession, call_id)
    if not call or not _participant(call, uid):
        return jsonify({"error": "Call not found."}), 404
    if call.status not in ("ringing", "active"):
        return jsonify({"error": "This call has ended."}), 409
    data = request.get_json(silent=True) or {}
    kind, payload = data.get("kind"), data.get("payload")
    if kind not in ("offer", "answer", "ice-candidate") or not isinstance(payload, dict):
        return jsonify({"error": "Invalid signalling message."}), 400
    encoded = json.dumps(payload, separators=(",", ":"))
    if len(encoded) > 50000:
        return jsonify({"error": "Signalling message is too large."}), 413
    signal = CallSignal(call_id=call_id, sender_id=uid, kind=kind, payload=encoded)
    db.session.add(signal)
    db.session.commit()
    return jsonify({"signal_id": signal.id}), 201
