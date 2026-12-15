from flask import Blueprint, current_app, g, jsonify, request
from sqlalchemy.exc import IntegrityError

from ..extensions import db
from ..helpers import (
    accepted_following_ids,
    can_view_content,
    delete_post_data,
    error,
    get_data,
    login_required,
    notify,
    page_args,
    remove_notification,
    visible_post_query,
)
from ..models import Comment, Like, Post, PostImage, Repost, SavedPost
from ..serializers import comment_to_dict, post_to_dict
from ..utils import media

bp = Blueprint("posts", __name__, url_prefix="/api")

MAX_CAPTION = 2200


def _visible_post_or_404(post_id):
    post = db.session.get(Post, post_id)
    if not post or not can_view_content(g.me, post.user):
        return None
    return post


def _posts_response(posts, page, has_more):
    return jsonify({"posts": [post_to_dict(p, g.me) for p in posts], "page": page, "has_more": has_more})


# ---------- create / read ----------
@bp.post("/posts")
@login_required
def create_post():
    files = [f for f in request.files.getlist("images") if f and f.filename]
    caption = (request.form.get("caption") or "").strip()
    cfg_max = int(current_app.config["MAX_IMAGES_PER_POST"])

    if not files:
        return error("Please add at least one photo.")
    if len(files) > cfg_max:
        return error(f"You can upload up to {cfg_max} photos per post.")
    if len(caption) > MAX_CAPTION:
        return error(f"Caption must be {MAX_CAPTION} characters or fewer.")

    stored = []
    try:
        prepared = [media.validate_image(f) for f in files]  # validate ALL before uploading any
        for raw, ext in prepared:
            stored.append(media.store_image(raw, ext, "posts"))
    except media.ImageError as exc:
        return error(str(exc))
    except Exception:
        for s in stored:
            media.delete_image(s["public_id"], s["url"])
        return error("Could not upload your photos. Please try again.", 502)

    post = Post(user_id=g.me.id, caption=caption)
    for i, s in enumerate(stored):
        post.images.append(
            PostImage(url=s["url"], public_id=s["public_id"], position=i, width=s["width"], height=s["height"])
        )
    db.session.add(post)
    db.session.commit()
    return jsonify({"post": post_to_dict(post, g.me)}), 201


@bp.get("/posts")
@login_required
def list_posts():
    """scope=for_you (default): everything visible to me.  scope=following: me + people I follow, incl. their reposts."""
    me = g.me
    scope = request.args.get("scope", "for_you")
    page, per_page = page_args(10, 30)

    if scope != "following":
        rows = (
            visible_post_query(me)
            .order_by(Post.created_at.desc())
            .offset((page - 1) * per_page)
            .limit(per_page + 1)
            .all()
        )
        return _posts_response(rows[:per_page], page, len(rows) > per_page)

    # following feed = own + followed posts, merged with reposts made by followed people
    wanted = page * per_page
    posts = (
        visible_post_query(me)
        .filter((Post.user_id == me.id) | Post.user_id.in_(accepted_following_ids(me.id)))
        .order_by(Post.created_at.desc())
        .limit(wanted + 1)
        .all()
    )
    reposts = (
        Repost.query.filter(Repost.user_id.in_(accepted_following_ids(me.id)))
        .order_by(Repost.created_at.desc())
        .limit(wanted + 1)
        .all()
    )
    items = [(p.created_at, p, None) for p in posts]
    items += [
        (r.created_at, r.post, r.user)
        for r in reposts
        if r.post and r.post.user.is_active and can_view_content(me, r.post.user)
    ]
    items.sort(key=lambda x: x[0], reverse=True)
    chunk = items[(page - 1) * per_page : page * per_page]
    return jsonify(
        {
            "posts": [post_to_dict(p, me, reposted_by=by) for _, p, by in chunk],
            "page": page,
            "has_more": len(items) > wanted,
        }
    )


@bp.get("/posts/explore")
@login_required
def explore():
    me = g.me
    page, per_page = page_args(18, 36)
    rows = (
        visible_post_query(me)
        .filter(Post.user_id != me.id)
        .filter(Post.user_id.notin_(accepted_following_ids(me.id)))
        .order_by(Post.created_at.desc())
        .offset((page - 1) * per_page)
        .limit(per_page + 1)
        .all()
    )
    return _posts_response(rows[:per_page], page, len(rows) > per_page)


@bp.get("/posts/saved")
@login_required
def saved_posts():
    page, per_page = page_args(12, 30)
    rows = (
        SavedPost.query.filter_by(user_id=g.me.id)
        .order_by(SavedPost.created_at.desc())
        .offset((page - 1) * per_page)
        .limit(per_page + 1)
        .all()
    )
    posts = [r.post for r in rows[:per_page] if r.post and can_view_content(g.me, r.post.user)]
    return _posts_response(posts, page, len(rows) > per_page)


@bp.get("/posts/<int:post_id>")
@login_required
def get_post(post_id):
    post = _visible_post_or_404(post_id)
    if not post:
        return error("Post not found.", 404)
    return jsonify({"post": post_to_dict(post, g.me)})


@bp.put("/posts/<int:post_id>")
@login_required
def edit_post(post_id):
    post = db.session.get(Post, post_id)
    if not post:
        return error("Post not found.", 404)
    if post.user_id != g.me.id:
        return error("You can only edit your own posts.", 403)
    caption = (get_data().get("caption") or "").strip()
    if len(caption) > MAX_CAPTION:
        return error(f"Caption must be {MAX_CAPTION} characters or fewer.")
    post.caption = caption
    db.session.commit()
    return jsonify({"post": post_to_dict(post, g.me)})


@bp.delete("/posts/<int:post_id>")
@login_required
def delete_post(post_id):
    post = db.session.get(Post, post_id)
    if not post:
        return error("Post not found.", 404)
    if post.user_id != g.me.id:
        return error("You can only delete your own posts.", 403)
    delete_post_data(post)
    db.session.commit()
    return jsonify({"message": "Post deleted."})


# ---------- likes ----------
@bp.post("/posts/<int:post_id>/like")
@login_required
def like(post_id):
    post = _visible_post_or_404(post_id)
    if not post:
        return error("Post not found.", 404)
    if not Like.query.filter_by(user_id=g.me.id, post_id=post.id).first():
        db.session.add(Like(user_id=g.me.id, post_id=post.id))
        notify(post.user_id, g.me.id, "like", post.id)
        try:
            db.session.commit()
        except IntegrityError:  # double tap race: unique constraint stopped the duplicate
            db.session.rollback()
    return jsonify({"liked": True, "likes_count": Like.query.filter_by(post_id=post.id).count()})


@bp.delete("/posts/<int:post_id>/like")
@login_required
def unlike(post_id):
    post = db.session.get(Post, post_id)
    if not post:
        return error("Post not found.", 404)
    Like.query.filter_by(user_id=g.me.id, post_id=post.id).delete()
    remove_notification(post.user_id, g.me.id, "like", post.id)
    db.session.commit()
    return jsonify({"liked": False, "likes_count": Like.query.filter_by(post_id=post.id).count()})


# ---------- comments ----------
@bp.get("/posts/<int:post_id>/comments")
@login_required
def list_comments(post_id):
    post = _visible_post_or_404(post_id)
    if not post:
        return error("Post not found.", 404)
    page, per_page = page_args(30, 100)
    rows = (
        Comment.query.filter_by(post_id=post.id)
        .order_by(Comment.created_at.asc(), Comment.id.asc())
        .offset((page - 1) * per_page)
        .limit(per_page + 1)
        .all()
    )
    return jsonify(
        {
            "comments": [comment_to_dict(c, post) for c in rows[:per_page]],
            "page": page,
            "has_more": len(rows) > per_page,
        }
    )


@bp.post("/posts/<int:post_id>/comments")
@login_required
def add_comment(post_id):
    post = _visible_post_or_404(post_id)
    if not post:
        return error("Post not found.", 404)
    body = (get_data().get("body") or "").strip()
    if not body:
        return error("Comment cannot be empty.")
    if len(body) > 1000:
        return error("Comment must be 1000 characters or fewer.")
    comment = Comment(user_id=g.me.id, post_id=post.id, body=body)
    db.session.add(comment)
    notify(post.user_id, g.me.id, "comment", post.id, preview=body)
    db.session.commit()
    return jsonify({"comment": comment_to_dict(comment, post)}), 201


@bp.delete("/comments/<int:comment_id>")
@login_required
def delete_comment(comment_id):
    """The comment's author OR the post owner (moderation) may delete it."""
    comment = db.session.get(Comment, comment_id)
    if not comment:
        return error("Comment not found.", 404)
    post = db.session.get(Post, comment.post_id)
    if g.me.id not in (comment.user_id, post.user_id):
        return error("You cannot delete this comment.", 403)
    db.session.delete(comment)
    db.session.commit()
    return jsonify({"message": "Comment deleted."})


# ---------- reposts ----------
@bp.post("/posts/<int:post_id>/repost")
@login_required
def repost(post_id):
    post = _visible_post_or_404(post_id)
    if not post:
        return error("Post not found.", 404)
    if post.user_id == g.me.id:
        return error("You cannot repost your own post.")
    if not Repost.query.filter_by(user_id=g.me.id, post_id=post.id).first():
        db.session.add(Repost(user_id=g.me.id, post_id=post.id))
        notify(post.user_id, g.me.id, "repost", post.id)
        try:
            db.session.commit()
        except IntegrityError:
            db.session.rollback()
    return jsonify({"reposted": True, "reposts_count": Repost.query.filter_by(post_id=post.id).count()})


@bp.delete("/posts/<int:post_id>/repost")
@login_required
def unrepost(post_id):
    post = db.session.get(Post, post_id)
    if not post:
        return error("Post not found.", 404)
    Repost.query.filter_by(user_id=g.me.id, post_id=post.id).delete()
    remove_notification(post.user_id, g.me.id, "repost", post.id)
    db.session.commit()
    return jsonify({"reposted": False, "reposts_count": Repost.query.filter_by(post_id=post.id).count()})


# ---------- saved / bookmarks ----------
@bp.post("/posts/<int:post_id>/save")
@login_required
def save_post(post_id):
    post = _visible_post_or_404(post_id)
    if not post:
        return error("Post not found.", 404)
    if not SavedPost.query.filter_by(user_id=g.me.id, post_id=post.id).first():
        db.session.add(SavedPost(user_id=g.me.id, post_id=post.id))
        try:
            db.session.commit()
        except IntegrityError:
            db.session.rollback()
    return jsonify({"saved": True})


@bp.delete("/posts/<int:post_id>/save")
@login_required
def unsave_post(post_id):
    SavedPost.query.filter_by(user_id=g.me.id, post_id=post_id).delete()
    db.session.commit()
    return jsonify({"saved": False})
