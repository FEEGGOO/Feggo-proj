import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { errMsg } from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import Avatar from "./Avatar.jsx";
import Icon from "./Icons.jsx";
import { useToast } from "./Toast.jsx";
import { fullDate, postLink, timeAgo } from "./util.js";

export function ImageCarousel({ images }) {
  const [i, setI] = useState(0);
  if (!images?.length) return null;
  return (
    <div className="carousel">
      <img src={images[i].url} alt="" loading="lazy" />
      {images.length > 1 && (
        <>
          {i > 0 && (
            <button className="car-btn left" onClick={() => setI(i - 1)} aria-label="Previous photo">
              <Icon name="left" size={18} />
            </button>
          )}
          {i < images.length - 1 && (
            <button className="car-btn right" onClick={() => setI(i + 1)} aria-label="Next photo">
              <Icon name="right" size={18} />
            </button>
          )}
          <div className="dots">
            {images.map((_, n) => (
              <span key={n} className={n === i ? "on" : ""} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** like / share / repost / save buttons + counts. Shared by the feed card and the detail view. */
export function PostActions({ post, update }) {
  const { user } = useAuth();
  const toast = useToast();
  const mine = post.user.id === user.id;

  const call = async (fn) => {
    try {
      await fn();
    } catch (e) {
      toast(errMsg(e));
    }
  };

  const toggleLike = () =>
    call(async () => {
      const liked = !post.liked_by_me;
      update({ ...post, liked_by_me: liked, likes_count: post.likes_count + (liked ? 1 : -1) });
      const r = liked ? await api.post(`/posts/${post.id}/like`) : await api.delete(`/posts/${post.id}/like`);
      update({ ...post, liked_by_me: r.data.liked, likes_count: r.data.likes_count });
    });

  const toggleSave = () =>
    call(async () => {
      const saved = !post.saved_by_me;
      update({ ...post, saved_by_me: saved });
      saved ? await api.post(`/posts/${post.id}/save`) : await api.delete(`/posts/${post.id}/save`);
      toast(saved ? "Saved" : "Removed from saved");
    });

  const toggleRepost = () =>
    call(async () => {
      const r = post.reposted_by_me
        ? await api.delete(`/posts/${post.id}/repost`)
        : await api.post(`/posts/${post.id}/repost`);
      update({ ...post, reposted_by_me: r.data.reposted, reposts_count: r.data.reposts_count });
      toast(r.data.reposted ? "Reposted to your profile" : "Repost removed");
    });

  const share = async () => {
    const url = postLink(post.id);
    if (navigator.share) {
      try {
        await navigator.share({ title: `Post by ${post.user.username}`, url });
        return;
      } catch {
        /* cancelled - fall through to copy */
      }
    }
    await navigator.clipboard?.writeText(url);
    toast("Link copied");
  };

  return (
    <div className="actions">
      <button className={`icon-btn ${post.liked_by_me ? "liked" : ""}`} onClick={toggleLike} aria-label="Appreciate">
        <Icon name="heart" fill={post.liked_by_me} />
      </button>
      <button className="icon-btn" onClick={share} aria-label="Share">
        <Icon name="send" />
      </button>
      {!mine && (
        <button
          className={`icon-btn ${post.reposted_by_me ? "on" : ""}`}
          onClick={toggleRepost}
          aria-label="Repost"
          title={post.reposted_by_me ? "Remove repost" : "Repost"}
        >
          <Icon name="repost" />
        </button>
      )}
      <span className="spacer" />
      <button className={`icon-btn ${post.saved_by_me ? "on" : ""}`} onClick={toggleSave} aria-label="Save">
        <Icon name="bookmark" fill={post.saved_by_me} />
      </button>
    </div>
  );
}

export function PostMenu({ post, onDelete, onEdit }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  const toast = useToast();
  const mine = post.user.id === user.id;

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const remove = async () => {
    setOpen(false);
    if (!window.confirm("Delete this post permanently?")) return;
    try {
      await api.delete(`/posts/${post.id}`);
      toast("Post deleted");
      onDelete?.(post.id);
    } catch (e) {
      toast(errMsg(e));
    }
  };

  return (
    <div className="menu-wrap" ref={ref}>
      <button className="icon-btn" onClick={() => setOpen(!open)} aria-label="More options">
        <Icon name={open ? "x" : "plus"} size={20} />
      </button>
      {open && (
        <div className="menu">
          <button
            onClick={async () => {
              setOpen(false);
              await navigator.clipboard?.writeText(postLink(post.id));
              toast("Link copied");
            }}
          >
            <Icon name="link" size={16} /> Copy link
          </button>
          <button
            onClick={() => {
              setOpen(false);
              navigate(`/u/${post.user.username}`);
            }}
          >
            <Icon name="user" size={16} /> View profile
          </button>
          {mine && (
            <button
              onClick={() => {
                setOpen(false);
                onEdit?.();
              }}
            >
              <Icon name="edit" size={16} /> Edit caption
            </button>
          )}
          {mine && (
            <button className="danger" onClick={remove}>
              <Icon name="trash" size={16} /> Delete post
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function PostCard({ post, onChange, onDelete, onOpen }) {
  const toast = useToast();
  const [comment, setComment] = useState("");
  const [editing, setEditing] = useState(false);
  const [caption, setCaption] = useState(post.caption);

  const addComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    try {
      await api.post(`/posts/${post.id}/comments`, { body: comment });
      setComment("");
      onChange({ ...post, comments_count: post.comments_count + 1 });
      toast("Comment added");
    } catch (err) {
      toast(errMsg(err));
    }
  };

  const saveCaption = async () => {
    try {
      const { data } = await api.put(`/posts/${post.id}`, { caption });
      onChange(data.post);
      setEditing(false);
    } catch (err) {
      toast(errMsg(err));
    }
  };

  return (
    <article className="post-card">
      {post.reposted_by && (
        <div className="reposted-by">
          <Icon name="repost" size={14} /> <Link to={`/u/${post.reposted_by.username}`}>{post.reposted_by.username}</Link>{" "}
          reposted
        </div>
      )}
      <header className="post-head">
        <Link to={`/u/${post.user.username}`} className="who">
          <Avatar user={post.user} size={40} />
          <span>
            <b>{post.user.full_name || post.user.username}</b>
            <small>
              @{post.user.username} · <span title={fullDate(post.created_at)}>{timeAgo(post.created_at)}</span>
            </small>
          </span>
        </Link>
        <PostMenu post={post} onDelete={onDelete} onEdit={() => setEditing(true)} />
      </header>

      <div className="photo">
        <ImageCarousel images={post.images} />
      </div>

      <div className="post-body">
        <PostActions post={post} update={onChange} />
        <p className="likes">
          {post.likes_count} {post.likes_count === 1 ? "appreciation" : "appreciations"}
        </p>

        {editing ? (
          <div className="edit-caption">
            <textarea value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={2200} rows={3} />
            <div className="row">
              <button className="btn primary small" onClick={saveCaption}>
                Save
              </button>
              <button className="btn ghost small" onClick={() => setEditing(false)}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          post.caption && (
            <p className="caption">
              <Link to={`/u/${post.user.username}`}>{post.user.username}</Link> {post.caption}
            </p>
          )
        )}

        <button className="view-comments" onClick={() => onOpen?.(post)}>
          {post.comments_count > 0 ? `View all ${post.comments_count} comments` : "Be the first to comment"}
        </button>

        <form className="quick-comment" onSubmit={addComment}>
          <input
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Add a comment…"
            maxLength={1000}
          />
          {comment.trim() && <button type="submit">Post</button>}
        </form>
      </div>
    </article>
  );
}
