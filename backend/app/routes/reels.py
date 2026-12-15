import io
import os
import uuid
from flask import Blueprint, current_app, g, jsonify, request
from sqlalchemy.exc import IntegrityError
from ..extensions import db
from ..helpers import error, login_required, can_view_content
from ..models import Reel, ReelLike, ReelComment, ReelView, ContentReport, AuditLog, utcnow
from ..serializers import user_brief, media_url, iso
from ..utils import media
from ..utils.private_media import reel_media_url

bp = Blueprint("reels", __name__, url_prefix="/api/reels")
MAX_VIDEO_BYTES = 50 * 1024 * 1024


def delete_video(public_id, url):
    try:
        if url and url.startswith("/media/"):
            path = os.path.join(current_app.config["UPLOAD_FOLDER"], os.path.basename(url))
            if os.path.exists(path):
                os.remove(path)
        elif public_id and media.cloudinary_enabled():
            import cloudinary.uploader
            media._cloudinary().destroy(public_id, resource_type="video")
    except Exception as exc:
        current_app.logger.warning("Could not remove Reel media %s: %s", public_id, exc)


def reel_dict(reel, viewer):
    return {
        "id": reel.id, "caption": reel.caption, "video_url": reel_media_url(reel.id),
        "video_format": reel.video_format, "created_at": iso(reel.created_at),
        "user": user_brief(reel.user),
        "likes_count": ReelLike.query.filter_by(reel_id=reel.id).count(),
        "comments_count": ReelComment.query.filter_by(reel_id=reel.id).count(),
        "views_count": ReelView.query.filter_by(reel_id=reel.id).count(),
        "liked_by_me": bool(ReelLike.query.filter_by(reel_id=reel.id, user_id=viewer.id).first()),
        "is_mine": reel.user_id == viewer.id,
    }


def store_video(data, ext):
    if media.cloudinary_enabled():
        result = media._cloudinary().upload(io.BytesIO(data), folder="feggo/reels", resource_type="video")
        return {"url": result["secure_url"], "public_id": result.get("public_id")}
    filename = f"{uuid.uuid4().hex}.{ext}"
    path = os.path.join(current_app.config["UPLOAD_FOLDER"], filename)
    with open(path, "wb") as target:
        target.write(data)
    return {"url": f"/media/{filename}", "public_id": filename}


@bp.get("")
@login_required
def list_reels():
    try:
        page = max(1, int(request.args.get("page", 1)))
        per_page = min(10, max(1, int(request.args.get("per_page", 5))))
    except ValueError:
        page, per_page = 1, 5
    rows = Reel.query.join(Reel.user).filter(Reel.user.has(is_active=True)).order_by(Reel.created_at.desc()).all()
    rows = [r for r in rows if can_view_content(g.me, r.user)]
    start = (page - 1) * per_page
    chunk = rows[start:start + per_page]
    return jsonify({"reels": [reel_dict(r, g.me) for r in chunk], "page": page, "has_more": len(rows) > start + per_page})


@bp.post("")
@login_required
def create_reel():
    upload = request.files.get("video")
    caption = (request.form.get("caption") or "").strip()
    if not upload or not upload.filename:
        return error("Choose a video to upload.")
    if len(caption) > 2200:
        return error("Caption must be 2,200 characters or fewer.")
    filename = upload.filename.lower()
    ext = filename.rsplit(".", 1)[-1] if "." in filename else ""
    if ext not in {"mp4", "webm"}:
        return error("For now, Reels support MP4 and WebM videos.")
    data = upload.read(MAX_VIDEO_BYTES + 1)
    if not data:
        return error("The selected video is empty.")
    if len(data) > MAX_VIDEO_BYTES:
        return error("Videos must be 50 MB or smaller.")
    valid = (ext == "mp4" and len(data) > 12 and data[4:8] == b"ftyp") or (ext == "webm" and data.startswith(b"\x1a\x45\xdf\xa3"))
    if not valid:
        return error("The video file content does not match its extension.")
    stored = None
    try:
        stored = store_video(data, ext)
        reel = Reel(user_id=g.me.id, caption=caption, video_url=stored["url"], video_public_id=stored["public_id"], video_format=ext)
        db.session.add(reel)
        db.session.flush()
        db.session.add(AuditLog(actor_id=g.me.id, action="reel.created", target_type="reel", target_id=reel.id))
        db.session.commit()
    except Exception:
        db.session.rollback()
        if stored:
            delete_video(stored.get("public_id"), stored.get("url"))
        current_app.logger.exception("Reel upload failed")
        return error("Could not publish your Reel. Please try again.", 502)
    return jsonify({"reel": reel_dict(reel, g.me)}), 201


@bp.post("/<int:reel_id>/like")
@login_required
def like_reel(reel_id):
    reel = db.session.get(Reel, reel_id)
    if not reel or not can_view_content(g.me, reel.user):
        return error("Reel not found.", 404)
    existing = ReelLike.query.filter_by(reel_id=reel.id, user_id=g.me.id).first()
    if existing:
        db.session.delete(existing)
        liked = False
    else:
        db.session.add(ReelLike(reel_id=reel.id, user_id=g.me.id))
        liked = True
    db.session.commit()
    return jsonify({"liked": liked, "likes_count": ReelLike.query.filter_by(reel_id=reel.id).count()})


@bp.get("/<int:reel_id>/comments")
@login_required
def list_reel_comments(reel_id):
    reel = db.session.get(Reel, reel_id)
    if not reel or not can_view_content(g.me, reel.user):
        return error("Reel not found.", 404)
    rows = ReelComment.query.filter_by(reel_id=reel.id).order_by(ReelComment.created_at.asc()).limit(100).all()
    return jsonify({"comments": [{"id": c.id, "body": c.body, "created_at": iso(c.created_at), "user": user_brief(c.user)} for c in rows]})


@bp.post("/<int:reel_id>/comments")
@login_required
def add_reel_comment(reel_id):
    reel = db.session.get(Reel, reel_id)
    if not reel or not can_view_content(g.me, reel.user):
        return error("Reel not found.", 404)
    body = (request.get_json(silent=True) or {}).get("body", "").strip()
    if not body or len(body) > 1000:
        return error("Comment must contain 1–1,000 characters.")
    comment = ReelComment(reel_id=reel.id, user_id=g.me.id, body=body)
    db.session.add(comment)
    db.session.commit()
    return jsonify({"comment": {"id": comment.id, "body": comment.body, "created_at": iso(comment.created_at), "user": user_brief(g.me)}}), 201


@bp.delete("/<int:reel_id>")
@login_required
def delete_reel(reel_id):
    reel = db.session.get(Reel, reel_id)
    if not reel:
        return error("Reel not found.", 404)
    if reel.user_id != g.me.id:
        return error("You can only delete your own Reels.", 403)
    delete_video(reel.video_public_id, reel.video_url)
    db.session.delete(reel)
    db.session.commit()
    return jsonify({"message": "Reel deleted."})


@bp.post("/<int:reel_id>/view")
@login_required
def record_reel_view(reel_id):
    reel = db.session.get(Reel, reel_id)
    if not reel or not can_view_content(g.me, reel.user):
        return error("Reel not found.", 404)
    # Count one view per account per Reel; refreshes do not inflate analytics.
    existing = ReelView.query.filter_by(reel_id=reel.id, viewer_id=g.me.id).first()
    if not existing:
        db.session.add(ReelView(reel_id=reel.id, viewer_id=g.me.id))
        db.session.commit()
    return jsonify({"views_count": ReelView.query.filter_by(reel_id=reel.id).count()})


@bp.post("/<int:reel_id>/report")
@login_required
def report_reel(reel_id):
    reel = db.session.get(Reel, reel_id)
    if not reel or not can_view_content(g.me, reel.user):
        return error("Reel not found.", 404)
    data = request.get_json(silent=True) or {}
    reason = str(data.get("reason", "other")).strip().lower()
    details = str(data.get("details", "")).strip()
    allowed = {"spam", "harassment", "hate", "nudity", "violence", "scam", "impersonation", "other"}
    if reason not in allowed or len(details) > 1000:
        return error("Choose a valid reason and keep details under 1,000 characters.", 400)
    existing = ContentReport.query.filter_by(reporter_id=g.me.id, content_type="reel", content_id=reel.id, status="open").first()
    if existing:
        return jsonify({"message": "Your report is already in the moderation queue.", "report_id": existing.id}), 200
    row = ContentReport(reporter_id=g.me.id, content_type="reel", content_id=reel.id, reason=reason, details=details)
    db.session.add(row)
    db.session.add(AuditLog(actor_id=g.me.id, action="reel.reported", target_type="reel", target_id=reel.id, details=reason))
    db.session.commit()
    return jsonify({"message": "Reel reported for review.", "report_id": row.id}), 201
