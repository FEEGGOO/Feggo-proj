from datetime import timedelta
from flask import Blueprint, current_app, g, jsonify, request
from sqlalchemy.exc import IntegrityError
from ..extensions import db
from ..helpers import error, login_required, can_view_content
from ..models import Story, StoryView, StoryReaction, StoryReply, Follow, Notification, utcnow
from ..serializers import user_brief, media_url
from ..utils import media

bp = Blueprint("stories", __name__, url_prefix="/api/stories")


def story_dict(story, viewer):
    return {
        "id": story.id, "media_url": media_url(story.media_url), "media_type": story.media_type or "image", "caption": story.caption,
        "created_at": story.created_at.isoformat() + "Z", "expires_at": story.expires_at.isoformat() + "Z",
        "user": user_brief(story.user),
        "viewed_by_me": bool(StoryView.query.filter_by(story_id=story.id, viewer_id=viewer.id).first()),
        "views_count": StoryView.query.filter_by(story_id=story.id).count(),
        "reactions_count": StoryReaction.query.filter_by(story_id=story.id).count(),
        "replies_count": StoryReply.query.filter_by(story_id=story.id).count(),
        "my_reaction": (StoryReaction.query.filter_by(story_id=story.id, user_id=viewer.id).first().reaction if StoryReaction.query.filter_by(story_id=story.id, user_id=viewer.id).first() else None),
        "is_mine": story.user_id == viewer.id,
    }


@bp.get("")
@login_required
def list_stories():
    now = utcnow()
    # Lazy retention cleanup: remove expired rows and their stored media when the tray is opened.
    expired = Story.query.filter(Story.expires_at <= now).all()
    for old_story in expired:
        if (old_story.media_type or "image") == "video":
            media.delete_video(old_story.media_public_id, old_story.media_url)
        else:
            media.delete_image(old_story.media_public_id, old_story.media_url)
        db.session.delete(old_story)
    if expired:
        db.session.commit()
    following = [r.following_id for r in Follow.query.filter_by(follower_id=g.me.id, status="accepted").all()]
    rows = (Story.query.join(Story.user).filter(Story.expires_at > now)
            .filter((Story.user_id == g.me.id) | Story.user_id.in_(following))
            .order_by(Story.created_at.asc()).all())
    visible = [s for s in rows if can_view_content(g.me, s.user)]
    grouped = {}
    for story in visible:
        grouped.setdefault(str(story.user_id), {"user": user_brief(story.user), "stories": []})["stories"].append(story_dict(story, g.me))
    return jsonify({"users": list(grouped.values())})


@bp.post("")
@login_required
def create_story():
    upload = request.files.get("media") or request.files.get("image")
    caption = (request.form.get("caption") or "").strip()
    if not upload or not upload.filename:
        return error("Choose a photo or video for your story.")
    if len(caption) > 300:
        return error("Story caption must be 300 characters or fewer.")
    ext = upload.filename.rsplit(".", 1)[-1].lower() if "." in upload.filename else ""
    media_type = "video" if ext in {"mp4", "webm"} else "image"
    stored = None
    try:
        if media_type == "video":
            raw, ext = media.validate_video(upload, max_bytes=50 * 1024 * 1024)
            stored = media.store_video(raw, ext, "stories")
        else:
            raw, ext = media.validate_image(upload)
            stored = media.store_image(raw, ext, "stories", max_size=1080)
    except media.ImageError as exc:
        return error(str(exc))
    except Exception:
        current_app.logger.exception("Story media upload failed")
        return error("Could not upload your story. Please try again.", 502)
    now = utcnow()
    story = Story(user_id=g.me.id, media_url=stored["url"], media_public_id=stored["public_id"],
                  media_type=media_type, caption=caption,
                  created_at=now, expires_at=now + timedelta(hours=24))
    db.session.add(story)
    db.session.commit()
    return jsonify({"story": story_dict(story, g.me)}), 201

@bp.post("/<int:story_id>/view")
@login_required
def view_story(story_id):
    story = db.session.get(Story, story_id)
    if not story or story.expires_at <= utcnow() or not can_view_content(g.me, story.user):
        return error("Story not found.", 404)
    if story.user_id != g.me.id:
        db.session.add(StoryView(story_id=story.id, viewer_id=g.me.id))
        try:
            db.session.commit()
        except IntegrityError:
            db.session.rollback()
    return jsonify({"viewed": True})


@bp.delete("/<int:story_id>")
@login_required
def delete_story(story_id):
    story = db.session.get(Story, story_id)
    if not story:
        return error("Story not found.", 404)
    if story.user_id != g.me.id:
        return error("You can only delete your own stories.", 403)
    if (story.media_type or "image") == "video":
        media.delete_video(story.media_public_id, story.media_url)
    else:
        media.delete_image(story.media_public_id, story.media_url)
    db.session.delete(story)
    db.session.commit()
    return jsonify({"message": "Story deleted."})


@bp.post("/<int:story_id>/reaction")
@login_required
def react_to_story(story_id):
    story = db.session.get(Story, story_id)
    if not story or story.expires_at <= utcnow() or not can_view_content(g.me, story.user):
        return error("Story not found.", 404)
    data = request.get_json(silent=True) or {}
    reaction = str(data.get("reaction", "❤️")).strip()
    allowed = {"❤️", "😂", "😮", "😢", "👏", "🔥"}
    if reaction not in allowed:
        return error("Choose a supported reaction.", 400)
    row = StoryReaction.query.filter_by(story_id=story.id, user_id=g.me.id).first()
    if row and row.reaction == reaction:
        db.session.delete(row)
        active = None
    elif row:
        row.reaction = reaction
        active = reaction
    else:
        db.session.add(StoryReaction(story_id=story.id, user_id=g.me.id, reaction=reaction))
        active = reaction
    db.session.commit()
    return jsonify({"my_reaction": active, "reactions_count": StoryReaction.query.filter_by(story_id=story.id).count()})


@bp.post("/<int:story_id>/replies")
@login_required
def reply_to_story(story_id):
    story = db.session.get(Story, story_id)
    if not story or story.expires_at <= utcnow() or not can_view_content(g.me, story.user):
        return error("Story not found.", 404)
    body = str((request.get_json(silent=True) or {}).get("body", "")).strip()
    if not body or len(body) > 500:
        return error("Reply must contain 1–500 characters.", 400)
    reply = StoryReply(story_id=story.id, sender_id=g.me.id, body=body)
    db.session.add(reply)
    if story.user_id != g.me.id:
        db.session.add(Notification(receiver_id=story.user_id, sender_id=g.me.id, type="comment", comment_preview=body[:120]))
    db.session.commit()
    return jsonify({"reply": {"id": reply.id, "body": reply.body, "created_at": reply.created_at.isoformat() + "Z"}}), 201


@bp.get("/<int:story_id>/replies")
@login_required
def list_story_replies(story_id):
    story = db.session.get(Story, story_id)
    if not story or story.expires_at <= utcnow() or not can_view_content(g.me, story.user):
        return error("Story not found.", 404)
    rows = StoryReply.query.filter_by(story_id=story.id).order_by(StoryReply.created_at.asc()).limit(100).all()
    return jsonify({"replies": [{"id": r.id, "body": r.body, "created_at": r.created_at.isoformat() + "Z", "user": {"id": r.sender.id, "username": r.sender.username, "full_name": r.sender.profile.full_name if r.sender.profile else ""}} for r in rows if r.sender and r.sender.is_active]})
