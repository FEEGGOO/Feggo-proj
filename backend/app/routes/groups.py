from flask import Blueprint, g, jsonify, request
from sqlalchemy import func
from ..extensions import db
from ..helpers import error, get_data, login_required
from ..models import GroupConversation, GroupMember, GroupMessage, User, Follow, MessageReaction, utcnow
from ..serializers import user_brief
from ..utils import media
from ..utils.private_media import message_media_url

bp = Blueprint("groups", __name__, url_prefix="/api/groups")


def _member(group_id):
    return GroupMember.query.filter_by(group_id=group_id, user_id=g.me.id).first()


def _message_dict(message):
    attachment_url = message_media_url("group", message.id) if message.attachment_url else None
    return {"id": message.id, "body": ("This message was deleted." if message.deleted_at else message.body), "deleted": bool(message.deleted_at), "reactions": [{"reaction": r.reaction, "count": 1, "mine": r.user_id == g.me.id} for r in MessageReaction.query.filter_by(message_type="group", message_id=message.id).all()], "attachment_url": None if message.deleted_at else attachment_url, "attachment_type": None if message.deleted_at else message.attachment_type,
            "created_at": message.created_at.isoformat() + "Z",
            "sender": user_brief(message.sender), "is_mine": message.sender_id == g.me.id}


def _group_dict(group):
    members = GroupMember.query.filter_by(group_id=group.id).all()
    latest = GroupMessage.query.filter_by(group_id=group.id).order_by(GroupMessage.created_at.desc()).first()
    return {"id": group.id, "name": group.name, "created_at": group.created_at.isoformat() + "Z",
            "created_by": group.created_by, "is_admin": group.created_by == g.me.id,
            "members": [user_brief(m.user) for m in members if m.user and m.user.is_active],
            "last_message": _message_dict(latest) if latest else None}


@bp.get("")
@login_required
def list_groups():
    memberships = GroupMember.query.filter_by(user_id=g.me.id).all()
    groups = [db.session.get(GroupConversation, m.group_id) for m in memberships]
    groups = [group for group in groups if group]
    groups.sort(key=lambda group: (GroupMessage.query.filter_by(group_id=group.id).order_by(GroupMessage.created_at.desc()).first() or group).created_at, reverse=True)
    return jsonify({"groups": [_group_dict(group) for group in groups]})


@bp.post("")
@login_required
def create_group():
    data = get_data()
    name = (data.get("name") or "").strip()
    usernames = data.get("usernames") or []
    if not name or len(name) > 80:
        return error("Group name must contain 1–80 characters.")
    if not isinstance(usernames, list) or len(usernames) > 30:
        return error("Choose up to 30 family members.")
    wanted = {str(value).strip().lower() for value in usernames if str(value).strip()}
    users = User.query.filter(func.lower(User.username).in_(wanted), User.is_active.is_(True)).all() if wanted else []
    if len(users) != len(wanted):
        return error("One or more usernames could not be found.")
    for person in users:
        connected = (Follow.query.filter_by(follower_id=g.me.id, following_id=person.id, status="accepted").first()
                     or Follow.query.filter_by(follower_id=person.id, following_id=g.me.id, status="accepted").first())
        if not connected:
            return error(f"Follow {person.username} before adding them to a group.", 403)
    group = GroupConversation(name=name, created_by=g.me.id)
    db.session.add(group)
    db.session.flush()
    db.session.add(GroupMember(group_id=group.id, user_id=g.me.id))
    for person in users:
        db.session.add(GroupMember(group_id=group.id, user_id=person.id))
    db.session.commit()
    return jsonify({"group": _group_dict(group)}), 201


@bp.get("/<int:group_id>")
@login_required
def get_group(group_id):
    group = db.session.get(GroupConversation, group_id)
    if not group or not _member(group_id):
        return error("Group not found.", 404)
    messages = GroupMessage.query.filter_by(group_id=group_id).order_by(GroupMessage.created_at.asc()).limit(300).all()
    return jsonify({"group": _group_dict(group), "messages": [_message_dict(m) for m in messages]})


@bp.post("/<int:group_id>/messages")
@login_required
def send_group_message(group_id):
    group = db.session.get(GroupConversation, group_id)
    if not group or not _member(group_id):
        return error("Group not found.", 404)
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
    message = GroupMessage(group_id=group_id, sender_id=g.me.id, body=body,
                           attachment_url=stored["url"] if stored else None,
                           attachment_type=attachment_type)
    db.session.add(message)
    db.session.commit()
    return jsonify({"message": _message_dict(message)}), 201


@bp.patch("/<int:group_id>")
@login_required
def rename_group(group_id):
    group = db.session.get(GroupConversation, group_id)
    if not group or not _member(group_id):
        return error("Group not found.", 404)
    if group.created_by != g.me.id:
        return error("Only the group owner can change group details.", 403)
    name = (get_data().get("name") or "").strip()
    if not name or len(name) > 80:
        return error("Group name must contain 1–80 characters.")
    group.name = name
    db.session.commit()
    return jsonify({"group": _group_dict(group)})


@bp.post("/<int:group_id>/members")
@login_required
def add_group_members(group_id):
    group = db.session.get(GroupConversation, group_id)
    if not group or not _member(group_id):
        return error("Group not found.", 404)
    if group.created_by != g.me.id:
        return error("Only the group owner can add members.", 403)
    usernames = get_data().get("usernames") or []
    if not isinstance(usernames, list) or not usernames or len(usernames) > 30:
        return error("Choose between 1 and 30 family members.")
    wanted = {str(value).strip().lower() for value in usernames if str(value).strip()}
    users = User.query.filter(func.lower(User.username).in_(wanted), User.is_active.is_(True)).all()
    if len(users) != len(wanted):
        return error("One or more usernames could not be found.")
    current_ids = {m.user_id for m in GroupMember.query.filter_by(group_id=group_id).all()}
    if len(current_ids | {u.id for u in users}) > 31:
        return error("A family group can contain at most 31 members, including its owner.")
    for person in users:
        if person.id in current_ids:
            continue
        connected = (Follow.query.filter_by(follower_id=g.me.id, following_id=person.id, status="accepted").first()
                     or Follow.query.filter_by(follower_id=person.id, following_id=g.me.id, status="accepted").first())
        if not connected:
            return error(f"Follow {person.username} before adding them to a group.", 403)
        db.session.add(GroupMember(group_id=group_id, user_id=person.id))
    db.session.commit()
    return jsonify({"group": _group_dict(group)})


@bp.delete("/<int:group_id>/members/<int:user_id>")
@login_required
def remove_group_member(group_id, user_id):
    group = db.session.get(GroupConversation, group_id)
    if not group or not _member(group_id):
        return error("Group not found.", 404)
    if user_id != g.me.id and group.created_by != g.me.id:
        return error("Only the group owner can remove another member.", 403)
    if user_id == group.created_by:
        return error("Transfer group ownership before the owner leaves or is removed.", 400)
    membership = GroupMember.query.filter_by(group_id=group_id, user_id=user_id).first()
    if not membership:
        return error("Group member not found.", 404)
    db.session.delete(membership)
    db.session.commit()
    return jsonify({"message": "Member removed from the group."})


@bp.post("/<int:group_id>/transfer-owner")
@login_required
def transfer_group_owner(group_id):
    group = db.session.get(GroupConversation, group_id)
    if not group or not _member(group_id):
        return error("Group not found.", 404)
    if group.created_by != g.me.id:
        return error("Only the current owner can transfer group ownership.", 403)
    target_id = get_data().get("user_id")
    try:
        target_id = int(target_id)
    except (TypeError, ValueError):
        return error("Choose a valid group member.")
    if target_id == g.me.id or not GroupMember.query.filter_by(group_id=group_id, user_id=target_id).first():
        return error("The new owner must be another current group member.")
    group.created_by = target_id
    db.session.commit()
    return jsonify({"group": _group_dict(group), "message": "Group ownership transferred."})


@bp.post("/<int:group_id>/messages/<int:message_id>/reaction")
@login_required
def react_to_group_message(group_id, message_id):
    if not _member(group_id):
        return error("Group not found.", 404)
    msg = db.session.get(GroupMessage, message_id)
    if not msg or msg.group_id != group_id or msg.deleted_at:
        return error("Message not found.", 404)
    reaction = str((request.get_json(silent=True) or {}).get("reaction", "")).strip()
    if reaction not in {"❤️", "😂", "😮", "😢", "👏", "👍"}:
        return error("Choose a supported reaction.", 400)
    row = MessageReaction.query.filter_by(message_type="group", message_id=msg.id, user_id=g.me.id).first()
    if row and row.reaction == reaction:
        db.session.delete(row)
        active = None
    elif row:
        row.reaction = reaction
        active = reaction
    else:
        db.session.add(MessageReaction(message_type="group", message_id=msg.id, user_id=g.me.id, reaction=reaction))
        active = reaction
    db.session.commit()
    return jsonify({"my_reaction": active})


@bp.delete("/<int:group_id>/messages/<int:message_id>")
@login_required
def delete_group_message(group_id, message_id):
    if not _member(group_id):
        return error("Group not found.", 404)
    msg = db.session.get(GroupMessage, message_id)
    if not msg or msg.group_id != group_id or msg.sender_id != g.me.id:
        return error("You can only delete your own message.", 404)
    if not msg.deleted_at:
        msg.deleted_at = utcnow()
        msg.body = ""
        msg.attachment_url = None
        msg.attachment_type = None
        MessageReaction.query.filter_by(message_type="group", message_id=msg.id).delete(synchronize_session=False)
        db.session.commit()
    return jsonify({"message": "Message deleted for everyone."})
