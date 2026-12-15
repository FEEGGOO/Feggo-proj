from flask import Blueprint, g, jsonify, request
from sqlalchemy import or_, and_, func
from ..extensions import db
from ..helpers import error, get_data, is_blocked_between, login_required
from ..models import DirectMessage, User, Follow, MessageReaction, utcnow
from ..serializers import user_brief
from ..utils import media
from ..utils.private_media import message_media_url

bp = Blueprint("messages", __name__, url_prefix="/api/messages")


def _can_message(other):
    # Family members can start a conversation when at least one side follows the other.
    return bool(Follow.query.filter_by(follower_id=g.me.id, following_id=other.id, status="accepted").first()
                or Follow.query.filter_by(follower_id=other.id, following_id=g.me.id, status="accepted").first())


def _message_dict(m):
    attachment_url = message_media_url("direct", m.id) if m.attachment_url else None
    return {"id": m.id, "body": ("This message was deleted." if m.deleted_at else m.body), "deleted": bool(m.deleted_at), "reactions": [{"reaction": r.reaction, "count": 1, "mine": r.user_id == g.me.id} for r in MessageReaction.query.filter_by(message_type="direct", message_id=m.id).all()], "attachment_url": None if m.deleted_at else attachment_url, "attachment_type": None if m.deleted_at else m.attachment_type, "created_at": m.created_at.isoformat() + "Z",
            "read_at": m.read_at.isoformat() + "Z" if m.read_at else None,
            "is_mine": m.sender_id == g.me.id, "sender": user_brief(m.sender), "recipient": user_brief(m.recipient)}


@bp.get("/conversations")
@login_required
def conversations():
    rows = (DirectMessage.query.filter(or_(DirectMessage.sender_id == g.me.id, DirectMessage.recipient_id == g.me.id))
            .order_by(DirectMessage.created_at.desc()).limit(500).all())
    latest = {}
    for m in rows:
        other_id = m.recipient_id if m.sender_id == g.me.id else m.sender_id
        latest.setdefault(other_id, m)
    result = []
    for uid, msg in latest.items():
        other = db.session.get(User, uid)
        if other and other.is_active and not is_blocked_between(g.me.id, other.id):
            unread = DirectMessage.query.filter_by(sender_id=uid, recipient_id=g.me.id, read_at=None).count()
            result.append({"user": user_brief(other), "last_message": _message_dict(msg), "unread_count": unread})
    result.sort(key=lambda x: x["last_message"]["created_at"], reverse=True)
    return jsonify({"conversations": result})


@bp.get("/<username>")
@login_required
def conversation(username):
    username = username.strip().lstrip("@")
    other = User.query.filter(func.lower(User.username) == username.lower(), User.is_active.is_(True)).first()
    if not other or other.id == g.me.id or is_blocked_between(g.me.id, other.id):
        return error("Conversation not found.", 404)
    if not _can_message(other) and not DirectMessage.query.filter(or_(and_(DirectMessage.sender_id == g.me.id, DirectMessage.recipient_id == other.id), and_(DirectMessage.sender_id == other.id, DirectMessage.recipient_id == g.me.id))).first():
        return error("Follow this family member before starting a conversation.", 403)
    rows = (DirectMessage.query.filter(or_(and_(DirectMessage.sender_id == g.me.id, DirectMessage.recipient_id == other.id),
                                         and_(DirectMessage.sender_id == other.id, DirectMessage.recipient_id == g.me.id)))
            .order_by(DirectMessage.created_at.asc()).limit(300).all())
    for msg in rows:
        if msg.recipient_id == g.me.id and not msg.read_at:
            from ..models import utcnow
            msg.read_at = utcnow()
    db.session.commit()
    return jsonify({"user": user_brief(other), "messages": [_message_dict(m) for m in rows]})


@bp.post("/<username>")
@login_required
def send_message(username):
    username = username.strip().lstrip("@")
    other = User.query.filter(func.lower(User.username) == username.lower(), User.is_active.is_(True)).first()
    if not other or other.id == g.me.id or is_blocked_between(g.me.id, other.id):
        return error("Recipient not found.", 404)
    if not _can_message(other) and not DirectMessage.query.filter(or_(and_(DirectMessage.sender_id == g.me.id, DirectMessage.recipient_id == other.id), and_(DirectMessage.sender_id == other.id, DirectMessage.recipient_id == g.me.id))).first():
        return error("Follow this family member before starting a conversation.", 403)
    body = ((request.form.get("body") or "") if request.files else (get_data().get("body") or "")).strip()
    upload = request.files.get("image")
    audio = request.files.get("audio")
    if upload and audio:
        return error("Send a photo or a voice note, not both at once.")
    if len(body) > 2000 or (not body and not ((upload and upload.filename) or (audio and audio.filename))):
        return error("Add a message, photo or voice note.")
    stored = None
    attachment_type = None
    try:
        if upload and upload.filename:
            raw, ext = media.validate_image(upload)
            stored = media.store_image(raw, ext, "messages", max_size=1600)
            attachment_type = "image"
        elif audio and audio.filename:
            raw, ext = media.validate_audio(audio)
            stored = media.store_audio(raw, ext, "messages")
            attachment_type = "audio"
    except media.ImageError as exc:
        return error(str(exc))
    except Exception:
        return error("Could not upload the message attachment. Please try again.", 502)
    msg = DirectMessage(sender_id=g.me.id, recipient_id=other.id, body=body,
                        attachment_url=stored["url"] if stored else None,
                        attachment_type=attachment_type)
    db.session.add(msg)
    db.session.commit()
    return jsonify({"message": _message_dict(msg)}), 201


@bp.post("/message/<int:message_id>/reaction")
@login_required
def react_to_direct_message(message_id):
    msg = db.session.get(DirectMessage, message_id)
    if not msg or g.me.id not in (msg.sender_id, msg.recipient_id) or msg.deleted_at:
        return error("Message not found.", 404)
    reaction = str((request.get_json(silent=True) or {}).get("reaction", "")).strip()
    if reaction not in {"❤️", "😂", "😮", "😢", "👏", "👍"}:
        return error("Choose a supported reaction.", 400)
    row = MessageReaction.query.filter_by(message_type="direct", message_id=msg.id, user_id=g.me.id).first()
    if row and row.reaction == reaction:
        db.session.delete(row)
        active = None
    elif row:
        row.reaction = reaction
        active = reaction
    else:
        db.session.add(MessageReaction(message_type="direct", message_id=msg.id, user_id=g.me.id, reaction=reaction))
        active = reaction
    db.session.commit()
    return jsonify({"my_reaction": active})


@bp.delete("/message/<int:message_id>")
@login_required
def delete_direct_message(message_id):
    msg = db.session.get(DirectMessage, message_id)
    if not msg or msg.sender_id != g.me.id:
        return error("You can only delete your own message.", 404)
    if not msg.deleted_at:
        msg.deleted_at = utcnow()
        msg.body = ""
        msg.attachment_url = None
        msg.attachment_type = None
        MessageReaction.query.filter_by(message_type="direct", message_id=msg.id).delete(synchronize_session=False)
        db.session.commit()
    return jsonify({"message": "Message deleted for everyone."})
