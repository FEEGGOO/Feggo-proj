from functools import wraps
import json
import logging
import threading
import urllib.request

from flask import g, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required
from sqlalchemy import or_, select

from .extensions import db
from .models import (
    Comment,
    Follow,
    Like,
    Notification,
    Post,
    PostImage,
    Profile,
    Repost,
    SavedPost,
    User,
    UserBlock,
)
from .utils import media


def error(message, code=400):
    return jsonify({"error": message}), code


def get_data():
    """Body fields from JSON or from a form (multipart) request."""
    if request.is_json:
        return request.get_json(silent=True) or {}
    return request.form


def current_user():
    uid = get_jwt_identity()
    if uid is None:
        return None
    user = db.session.get(User, int(uid))
    if not user or not user.is_active:
        return None
    return user


def login_required(fn):
    """Every protected route uses this: valid token AND an active account."""

    @jwt_required()
    @wraps(fn)
    def wrapper(*args, **kwargs):
        me = current_user()
        if me is None:
            return error("Please log in to continue.", 401)
        g.me = me
        return fn(*args, **kwargs)

    return wrapper


def page_args(default=10, maximum=30):
    try:
        page = max(1, int(request.args.get("page", 1)))
        per_page = min(maximum, max(1, int(request.args.get("per_page", default))))
    except ValueError:
        page, per_page = 1, default
    return page, per_page


def like_pattern(text):
    text = text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{text}%"


# ---------- relationships & visibility ----------
def follow_status(viewer, target):
    """'none' | 'following' | 'requested' (viewer's relation to target)."""
    if viewer is None or viewer.id == target.id:
        return "none"
    row = Follow.query.filter_by(follower_id=viewer.id, following_id=target.id).first()
    if not row:
        return "none"
    return "following" if row.status == "accepted" else "requested"


def is_blocked_between(first_id, second_id):
    if first_id == second_id:
        return False
    return UserBlock.query.filter(
        or_(
            (UserBlock.blocker_id == first_id) & (UserBlock.blocked_id == second_id),
            (UserBlock.blocker_id == second_id) & (UserBlock.blocked_id == first_id),
        )
    ).first() is not None


def can_view_content(viewer, target):
    if viewer is not None and viewer.id == target.id:
        return True
    if viewer is not None and is_blocked_between(viewer.id, target.id):
        return False
    if not target.is_active:
        return False
    if not (target.profile and target.profile.is_private):
        return True
    return follow_status(viewer, target) == "following"


def accepted_following_ids(user_id):
    return select(Follow.following_id).where(
        Follow.follower_id == user_id, Follow.status == "accepted"
    )


def visible_post_query(viewer):
    """Posts the viewer is allowed to see (own, public accounts, accounts they follow)."""
    return (
        Post.query.join(User, Post.user_id == User.id)
        .join(Profile, Profile.user_id == User.id)
        .filter(User.is_active.is_(True))
        .filter(~User.id.in_(db.select(UserBlock.blocked_id).where(UserBlock.blocker_id == viewer.id)))
        .filter(~User.id.in_(db.select(UserBlock.blocker_id).where(UserBlock.blocked_id == viewer.id)))
        .filter(
            or_(
                Post.user_id == viewer.id,
                Profile.is_private.is_(False),
                Post.user_id.in_(accepted_following_ids(viewer.id)),
            )
        )
    )


# ---------- notifications ----------
def _send_expo_push(tokens, title, body, data):
    """Send a small, privacy-preserving Expo push batch without blocking the request."""
    if not tokens:
        return
    messages = [
        {"to": token, "sound": "default", "title": title, "body": body, "data": data, "priority": "high"}
        for token in tokens[:100]
    ]
    payload = json.dumps(messages).encode("utf-8")
    req = urllib.request.Request(
        "https://exp.host/--/api/v2/push/send", data=payload,
        headers={"Content-Type": "application/json", "Accept": "application/json"}, method="POST"
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as response:
            response.read(4096)
    except Exception:
        logging.getLogger(__name__).warning("Expo push delivery failed", exc_info=True)


def _push_copy(type_):
    return {
        "follow": ("New family connection", "Someone started following you."),
        "follow_request": ("Follow request", "Someone requested to follow you."),
        "follow_accepted": ("Request accepted", "Your follow request was accepted."),
        "like": ("New like", "Someone liked your post."),
        "comment": ("New comment", "Someone commented on your post."),
        "repost": ("Post shared", "Someone shared your post."),
    }.get(type_, ("FEGGO PROJ activity", "You have a new notification."))


def notify(receiver_id, sender_id, type_, post_id=None, preview=None):
    """Queue a notification (caller commits). Never notifies yourself; no duplicates."""
    if receiver_id == sender_id:
        return
    if type_ != "comment":
        dup = Notification.query.filter_by(
            receiver_id=receiver_id, sender_id=sender_id, type=type_, post_id=post_id
        ).first()
        if dup:
            return
    db.session.add(
        Notification(
            receiver_id=receiver_id,
            sender_id=sender_id,
            type=type_,
            post_id=post_id,
            comment_preview=(preview[:120] if preview else None),
        )
    )
    # Push delivery is best-effort; the in-app notification remains authoritative.
    try:
        from .models import PushDevice
        tokens = [d.expo_push_token for d in PushDevice.query.filter_by(user_id=receiver_id).all()]
        title, body = _push_copy(type_)
        if tokens:
            threading.Thread(
                target=_send_expo_push, args=(tokens, title, body, {"type": type_, "post_id": post_id}),
                daemon=True,
            ).start()
    except Exception:
        logging.getLogger(__name__).warning("Could not queue Expo push notification", exc_info=True)


def remove_notification(receiver_id, sender_id, type_, post_id=None):
    q = Notification.query.filter_by(receiver_id=receiver_id, sender_id=sender_id, type=type_)
    if post_id is not None:
        q = q.filter_by(post_id=post_id)
    q.delete(synchronize_session=False)


# ---------- deleting data ----------
def delete_post_data(post):
    """Remove a post, its images (from storage too) and everything attached to it."""
    for img in post.images:
        media.delete_image(img.public_id, img.url)
    pid = post.id
    Like.query.filter_by(post_id=pid).delete(synchronize_session=False)
    Comment.query.filter_by(post_id=pid).delete(synchronize_session=False)
    Repost.query.filter_by(post_id=pid).delete(synchronize_session=False)
    SavedPost.query.filter_by(post_id=pid).delete(synchronize_session=False)
    Notification.query.filter_by(post_id=pid).delete(synchronize_session=False)
    PostImage.query.filter_by(post_id=pid).delete(synchronize_session=False)
    db.session.expire(post)
    db.session.delete(post)


def delete_user_account(user):
    for post in Post.query.filter_by(user_id=user.id).all():
        delete_post_data(post)
    uid = user.id
    Like.query.filter_by(user_id=uid).delete(synchronize_session=False)
    Comment.query.filter_by(user_id=uid).delete(synchronize_session=False)
    Repost.query.filter_by(user_id=uid).delete(synchronize_session=False)
    SavedPost.query.filter_by(user_id=uid).delete(synchronize_session=False)
    Follow.query.filter(or_(Follow.follower_id == uid, Follow.following_id == uid)).delete(
        synchronize_session=False
    )
    Notification.query.filter(
        or_(Notification.receiver_id == uid, Notification.sender_id == uid)
    ).delete(synchronize_session=False)
    if user.profile and user.profile.profile_picture_public_id:
        media.delete_image(user.profile.profile_picture_public_id, user.profile.profile_picture_url)
    db.session.delete(user)
    db.session.commit()
