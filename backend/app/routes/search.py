from flask import Blueprint, g, jsonify, request
from ..extensions import db

from ..helpers import like_pattern, login_required, visible_post_query
from ..models import Post, Profile, User, UserBlock
from ..serializers import post_to_dict, user_row

bp = Blueprint("search", __name__, url_prefix="/api/search")


@bp.get("")
@login_required
def search():
    """?q=text&type=all|users|posts"""
    q = (request.args.get("q") or "").strip().lstrip("@")
    kind = request.args.get("type", "all")
    if len(q) < 1:
        return jsonify({"users": [], "posts": []})
    pattern = like_pattern(q.lower())

    users, posts = [], []
    if kind in ("all", "users"):
        found = (
            User.query.join(Profile, Profile.user_id == User.id)
            .filter(User.is_active.is_(True))
            .filter(~User.id.in_(db.select(UserBlock.blocked_id).where(UserBlock.blocker_id == g.me.id)))
            .filter(~User.id.in_(db.select(UserBlock.blocker_id).where(UserBlock.blocked_id == g.me.id)))
            .filter(
                User.username.ilike(pattern, escape="\\") | Profile.full_name.ilike(pattern, escape="\\")
            )
            .order_by(User.username.asc())
            .limit(15)
            .all()
        )
        users = [user_row(u, g.me) for u in found]
    if kind in ("all", "posts"):
        found = (
            visible_post_query(g.me)
            .filter(Post.caption.ilike(pattern, escape="\\"))
            .order_by(Post.created_at.desc())
            .limit(15)
            .all()
        )
        posts = [post_to_dict(p, g.me) for p in found]
    return jsonify({"users": users, "posts": posts})
