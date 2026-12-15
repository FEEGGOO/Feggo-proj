from flask import Blueprint, g, jsonify, request
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError

from ..extensions import db
from ..helpers import (
    can_view_content,
    is_blocked_between,
    error,
    follow_status,
    get_data,
    login_required,
    notify,
    page_args,
    remove_notification,
    visible_post_query,
)
from ..models import Follow, Post, Profile, Repost, User, UserBlock
from ..routes.auth import _validate_username
from ..serializers import post_to_dict, user_full, user_row
from ..utils import media

bp = Blueprint("users", __name__, url_prefix="/api/users")


def _active_user(username):
    return User.query.filter_by(username=username.lower(), is_active=True).first()


def _truthy(value):
    return str(value).strip().lower() in ("1", "true", "yes", "on")


@bp.post("/presence/ping")
@login_required
def presence_ping():
    from ..models import utcnow
    g.me.last_seen_at = utcnow()
    db.session.commit()
    return jsonify({"ok": True, "last_seen_at": g.me.last_seen_at.isoformat() + "Z"})


@bp.get("/<username>/presence")
@login_required
def user_presence(username):
    from datetime import datetime, timezone
    other = _active_user(username)
    if not other or other.id == g.me.id or is_blocked_between(g.me.id, other.id):
        return error("User not found.", 404)
    connected = bool(
        Follow.query.filter_by(follower_id=g.me.id, following_id=other.id, status="accepted").first()
        or Follow.query.filter_by(follower_id=other.id, following_id=g.me.id, status="accepted").first()
    )
    if not connected:
        return jsonify({"is_online": False, "last_seen_at": None})
    last = other.last_seen_at
    online = bool(last and (datetime.now(timezone.utc).replace(tzinfo=None) - last).total_seconds() <= 120)
    return jsonify({"is_online": online, "last_seen_at": last.isoformat() + "Z" if last else None})


# ---------- my profile ----------
@bp.get("/profile")
@login_required
def my_profile():
    return jsonify({"user": user_full(g.me, g.me)})


@bp.put("/profile")
@login_required
def update_profile():
    me = g.me
    data = get_data()
    profile = me.profile

    if "username" in data:
        username = (data.get("username") or "").strip().lower()
        if username != me.username:
            msg = _validate_username(username)
            if msg:
                return error(msg)
            if User.query.filter(User.username == username, User.id != me.id).first():
                return error("That username is already taken.", 409)
            me.username = username
    if "full_name" in data:
        profile.full_name = (data.get("full_name") or "").strip()[:80]
    if "bio" in data:
        bio = (data.get("bio") or "").strip()
        if len(bio) > 300:
            return error("Bio must be 300 characters or fewer.")
        profile.bio = bio
    if "is_private" in data:
        profile.is_private = _truthy(data.get("is_private"))
        if not profile.is_private:  # going public approves everyone who was waiting
            pending = Follow.query.filter_by(following_id=me.id, status="pending").all()
            for f in pending:
                f.status = "accepted"
                notify(f.follower_id, me.id, "follow_accepted")

    old = (profile.profile_picture_public_id, profile.profile_picture_url)
    new_file = request.files.get("profile_picture")
    try:
        if new_file and new_file.filename:
            raw, ext = media.validate_image(new_file)
            stored = media.store_image(raw, ext, "avatars", max_size=600)
            profile.profile_picture_url = stored["url"]
            profile.profile_picture_public_id = stored["public_id"]
            media.delete_image(*old)
        elif _truthy(data.get("remove_picture", False)):
            profile.profile_picture_url = None
            profile.profile_picture_public_id = None
            media.delete_image(*old)
    except media.ImageError as exc:
        db.session.rollback()
        return error(str(exc))
    except Exception:
        db.session.rollback()
        return error("Could not upload the image. Please try again.", 502)

    db.session.commit()
    return jsonify({"user": user_full(me, me)})


# ---------- follow requests (private accounts) ----------
@bp.get("/requests")
@login_required
def follow_requests():
    rows = Follow.query.filter_by(following_id=g.me.id, status="pending").order_by(Follow.id.desc()).all()
    return jsonify({"users": [user_row(r.follower, g.me) for r in rows]})


@bp.post("/requests/<username>/accept")
@login_required
def accept_request(username):
    other = _active_user(username)
    row = other and Follow.query.filter_by(
        follower_id=other.id, following_id=g.me.id, status="pending"
    ).first()
    if not row or is_blocked_between(g.me.id, other.id):
        return error("No pending request from that user.", 404)
    row.status = "accepted"
    remove_notification(g.me.id, other.id, "follow_request")
    notify(g.me.id, other.id, "follow")
    notify(other.id, g.me.id, "follow_accepted")
    db.session.commit()
    return jsonify({"message": "Request accepted."})


@bp.delete("/requests/<username>")
@login_required
def decline_request(username):
    other = _active_user(username)
    if other:
        Follow.query.filter_by(follower_id=other.id, following_id=g.me.id, status="pending").delete()
        remove_notification(g.me.id, other.id, "follow_request")
        db.session.commit()
    return jsonify({"message": "Request declined."})


# ---------- suggestions ----------
@bp.get("/suggestions")
@login_required
def suggestions():
    me = g.me
    counts = (
        db.session.query(Follow.following_id.label("uid"), func.count(Follow.id).label("c"))
        .filter(Follow.status == "accepted")
        .group_by(Follow.following_id)
        .subquery()
    )
    already = db.session.query(Follow.following_id).filter(Follow.follower_id == me.id)
    users = (
        User.query.outerjoin(counts, counts.c.uid == User.id)
        .filter(User.is_active.is_(True), User.id != me.id, User.id.notin_(already))
        .filter(~User.id.in_(db.select(UserBlock.blocked_id).where(UserBlock.blocker_id == me.id)))
        .filter(~User.id.in_(db.select(UserBlock.blocker_id).where(UserBlock.blocked_id == me.id)))
        .order_by(func.coalesce(counts.c.c, 0).desc(), User.id.desc())
        .limit(int(request.args.get("limit", 5)))
        .all()
    )
    return jsonify({"users": [user_row(u, me) for u in users]})


# ---------- other people's profiles ----------
@bp.get("/<username>")
@login_required
def get_profile(username):
    user = _active_user(username)
    if not user or is_blocked_between(g.me.id, user.id):
        return error("User not found.", 404)
    return jsonify({"user": user_full(user, g.me)})


@bp.get("/<username>/posts")
@login_required
def user_posts(username):
    user = _active_user(username)
    if not user:
        return error("User not found.", 404)
    if not can_view_content(g.me, user):
        return jsonify({"posts": [], "private": True, "page": 1, "has_more": False})
    page, per_page = page_args(12, 30)
    rows = (
        Post.query.filter_by(user_id=user.id)
        .order_by(Post.created_at.desc())
        .offset((page - 1) * per_page)
        .limit(per_page + 1)
        .all()
    )
    return jsonify(
        {
            "posts": [post_to_dict(p, g.me) for p in rows[:per_page]],
            "private": False,
            "page": page,
            "has_more": len(rows) > per_page,
        }
    )


@bp.get("/<username>/reposts")
@login_required
def user_reposts(username):
    user = _active_user(username)
    if not user:
        return error("User not found.", 404)
    if not can_view_content(g.me, user):
        return jsonify({"posts": [], "private": True, "page": 1, "has_more": False})
    page, per_page = page_args(12, 30)
    visible_ids = visible_post_query(g.me).with_entities(Post.id).subquery()
    rows = (
        Repost.query.filter_by(user_id=user.id)
        .filter(Repost.post_id.in_(db.select(visible_ids.c.id)))
        .order_by(Repost.created_at.desc())
        .offset((page - 1) * per_page)
        .limit(per_page + 1)
        .all()
    )
    return jsonify(
        {
            "posts": [post_to_dict(r.post, g.me, reposted_by=user) for r in rows[:per_page]],
            "private": False,
            "page": page,
            "has_more": len(rows) > per_page,
        }
    )


def _user_list(username, mine_is_follower):
    user = _active_user(username)
    if not user:
        return error("User not found.", 404)
    if not can_view_content(g.me, user):
        return jsonify({"users": [], "private": True, "page": 1, "has_more": False})
    page, per_page = page_args(30, 50)
    q = Follow.query.filter_by(status="accepted")
    q = q.filter_by(following_id=user.id) if mine_is_follower else q.filter_by(follower_id=user.id)
    rows = q.order_by(Follow.id.desc()).offset((page - 1) * per_page).limit(per_page + 1).all()
    people = [r.follower if mine_is_follower else r.following for r in rows[:per_page]]
    people = [p for p in people if p.is_active and not is_blocked_between(g.me.id, p.id)]
    return jsonify(
        {
            "users": [user_row(p, g.me) for p in people],
            "private": False,
            "page": page,
            "has_more": len(rows) > per_page,
        }
    )


@bp.get("/<username>/followers")
@login_required
def followers(username):
    return _user_list(username, True)


@bp.get("/<username>/following")
@login_required
def following(username):
    return _user_list(username, False)


# ---------- follow / unfollow ----------
@bp.post("/<username>/follow")
@login_required
def follow(username):
    me = g.me
    target = _active_user(username)
    if not target:
        return error("User not found.", 404)
    if target.id == me.id:
        return error("You cannot follow yourself.")
    if is_blocked_between(me.id, target.id):
        return error("You cannot follow this account.", 403)

    existing = Follow.query.filter_by(follower_id=me.id, following_id=target.id).first()
    if existing:  # duplicate request: just report the current state
        return jsonify({"follow_status": follow_status(me, target)})

    private = bool(target.profile and target.profile.is_private)
    db.session.add(
        Follow(
            follower_id=me.id,
            following_id=target.id,
            status="pending" if private else "accepted",
        )
    )
    notify(target.id, me.id, "follow_request" if private else "follow")
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
    return jsonify({"follow_status": follow_status(me, target)}), 201


@bp.delete("/<username>/follow")
@login_required
def unfollow(username):
    me = g.me
    target = _active_user(username)
    if not target:
        return error("User not found.", 404)
    Follow.query.filter_by(follower_id=me.id, following_id=target.id).delete()
    remove_notification(target.id, me.id, "follow")
    remove_notification(target.id, me.id, "follow_request")
    db.session.commit()
    return jsonify({"follow_status": "none"})
