from flask import request

from .helpers import can_view_content, follow_status
from .models import Comment, Follow, Like, Post, Repost, SavedPost, utcnow


def iso(dt):
    return dt.isoformat() + "Z" if dt else None


def media_url(url):
    """Make stored URLs usable by the clients (absolute + Cloudinary auto-optimised)."""
    if not url:
        return None
    if url.startswith("/media/"):
        return url
    if "res.cloudinary.com" in url and "/upload/" in url and "q_auto" not in url:
        return url.replace("/upload/", "/upload/q_auto,f_auto,w_1600,c_limit/", 1)
    return url


def user_brief(user):
    p = user.profile
    return {
        "id": user.id,
        "username": user.username,
        "full_name": p.full_name if p else "",
        "profile_picture": media_url(p.profile_picture_url) if p else None,
        "is_private": bool(p and p.is_private),
        "is_online": bool(user.last_seen_at and (utcnow() - user.last_seen_at).total_seconds() <= 120),
        "last_seen_at": iso(user.last_seen_at),
    }


def user_full(user, viewer):
    data = user_brief(user)
    is_me = viewer is not None and viewer.id == user.id
    data.update(
        {
            "bio": user.profile.bio if user.profile else "",
            "posts_count": Post.query.filter_by(user_id=user.id).count(),
            "followers_count": Follow.query.filter_by(following_id=user.id, status="accepted").count(),
            "following_count": Follow.query.filter_by(follower_id=user.id, status="accepted").count(),
            "is_me": is_me,
            "follow_status": follow_status(viewer, user),
            "follows_you": bool(
                viewer
                and not is_me
                and Follow.query.filter_by(
                    follower_id=user.id, following_id=viewer.id, status="accepted"
                ).first()
            ),
            "can_view_content": can_view_content(viewer, user),
            "created_at": iso(user.created_at),
        }
    )
    if is_me:
        data["email"] = user.email
        data["is_verified"] = user.is_verified
    return data


def user_row(user, viewer):
    """Compact user for lists (followers, search, suggestions)."""
    data = user_brief(user)
    data["bio"] = user.profile.bio if user.profile else ""
    data["is_me"] = viewer.id == user.id
    data["follow_status"] = follow_status(viewer, user)
    return data


def post_to_dict(post, viewer, reposted_by=None):
    return {
        "id": post.id,
        "caption": post.caption,
        "created_at": iso(post.created_at),
        "user": user_brief(post.user),
        "images": [
            {"id": i.id, "url": media_url(i.url), "width": i.width, "height": i.height}
            for i in post.images
        ],
        "likes_count": Like.query.filter_by(post_id=post.id).count(),
        "comments_count": Comment.query.filter_by(post_id=post.id).count(),
        "reposts_count": Repost.query.filter_by(post_id=post.id).count(),
        "liked_by_me": bool(Like.query.filter_by(post_id=post.id, user_id=viewer.id).first()),
        "saved_by_me": bool(SavedPost.query.filter_by(post_id=post.id, user_id=viewer.id).first()),
        "reposted_by_me": bool(Repost.query.filter_by(post_id=post.id, user_id=viewer.id).first()),
        "reposted_by": user_brief(reposted_by) if reposted_by else None,
    }


def comment_to_dict(comment, post):
    return {
        "id": comment.id,
        "post_id": comment.post_id,
        "body": comment.body,
        "created_at": iso(comment.created_at),
        "user": user_brief(comment.user),
        "post_owner_id": post.user_id,
    }


NOTIFICATION_TEXT = {
    "follow": "started following you",
    "follow_request": "requested to follow you",
    "follow_accepted": "accepted your follow request",
    "like": "appreciated your post",
    "comment": "commented on your post",
    "repost": "reposted your post",
}


def notification_to_dict(n):
    thumb = None
    if n.post and n.post.images:
        thumb = media_url(n.post.images[0].url)
    return {
        "id": n.id,
        "type": n.type,
        "message": NOTIFICATION_TEXT.get(n.type, n.type),
        "comment_preview": n.comment_preview,
        "is_read": n.is_read,
        "created_at": iso(n.created_at),
        "sender": user_brief(n.sender),
        "post_id": n.post_id,
        "post_thumbnail": thumb,
    }
