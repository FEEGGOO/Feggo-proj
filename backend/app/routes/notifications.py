import re

from flask import Blueprint, g, jsonify, request

from ..extensions import db
from ..helpers import error, login_required, page_args
from ..models import Notification, PushDevice, utcnow
from ..serializers import notification_to_dict

bp = Blueprint("notifications", __name__, url_prefix="/api/notifications")


@bp.get("")
@login_required
def list_notifications():
    page, per_page = page_args(30, 50)
    rows = (
        Notification.query.filter_by(receiver_id=g.me.id)
        .order_by(Notification.created_at.desc(), Notification.id.desc())
        .offset((page - 1) * per_page)
        .limit(per_page + 1)
        .all()
    )
    rows = [n for n in rows if n.sender and n.sender.is_active]
    return jsonify(
        {
            "notifications": [notification_to_dict(n) for n in rows[:per_page]],
            "unread_count": Notification.query.filter_by(receiver_id=g.me.id, is_read=False).count(),
            "page": page,
            "has_more": len(rows) > per_page,
        }
    )


@bp.get("/unread-count")
@login_required
def unread_count():
    return jsonify(
        {"unread_count": Notification.query.filter_by(receiver_id=g.me.id, is_read=False).count()}
    )


@bp.post("/read-all")
@login_required
def read_all():
    Notification.query.filter_by(receiver_id=g.me.id, is_read=False).update({"is_read": True})
    db.session.commit()
    return jsonify({"unread_count": 0})


@bp.post("/<int:notification_id>/read")
@login_required
def read_one(notification_id):
    n = db.session.get(Notification, notification_id)
    if not n or n.receiver_id != g.me.id:
        return error("Notification not found.", 404)
    n.is_read = True
    db.session.commit()
    return jsonify({"message": "Marked as read."})


@bp.post("/devices")
@login_required
def register_push_device():
    """Register or move an Expo push token to the currently authenticated user."""
    data = request.get_json(silent=True) or {}
    token = str(data.get("expo_push_token", "")).strip()
    platform = str(data.get("platform", "unknown")).lower()
    if len(token) > 255 or not re.fullmatch(r"(?:ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]", token):
        return error("A valid Expo push token is required.", 400)
    if platform not in ("ios", "android"):
        return error("Platform must be ios or android.", 400)
    device = PushDevice.query.filter_by(expo_push_token=token).first()
    if device:
        device.user_id = g.me.id
        device.platform = platform
        device.updated_at = utcnow()
    else:
        db.session.add(PushDevice(user_id=g.me.id, expo_push_token=token, platform=platform))
    db.session.commit()
    return jsonify({"message": "Push device registered."}), 200


@bp.delete("/devices")
@login_required
def unregister_push_device():
    data = request.get_json(silent=True) or {}
    token = str(data.get("expo_push_token", "")).strip()
    if not token:
        return error("expo_push_token is required.", 400)
    PushDevice.query.filter_by(user_id=g.me.id, expo_push_token=token).delete(synchronize_session=False)
    db.session.commit()
    return jsonify({"message": "Push device removed."})
