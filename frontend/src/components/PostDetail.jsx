import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { errMsg } from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import Avatar from "./Avatar.jsx";
import Icon from "./Icons.jsx";
import Modal from "./Modal.jsx";
import { ImageCarousel, PostActions, PostMenu } from "./PostCard.jsx";
import { useToast } from "./Toast.jsx";
import { fullDate, timeAgo } from "./util.js";

/** Full post view: big photo, caption, all comments, comment box. Used in a modal and on /p/:id */
export function PostDetail({ initial, postId, onDelete, onUpdate }) {
  const { user } = useAuth();
  const toast = useToast();
  const [post, setPost] = useState(initial || null);
  const [comments, setComments] = useState([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const id = postId || initial?.id;

  useEffect(() => {
    api
      .get(`/posts/${id}`)
      .then((r) => setPost(r.data.post))
      .catch((e) => setError(errMsg(e)));
    api
      .get(`/posts/${id}/comments?per_page=100`)
      .then((r) => setComments(r.data.comments))
      .catch(() => {});
  }, [id]);

  if (error) return <p className="error pad">{error}</p>;
  if (!post) return <p className="muted center pad">Loading…</p>;

  const update = (p) => {
    setPost(p);
    onUpdate?.(p);
  };

  const send = async (e) => {
    e.preventDefault();
    if (!body.trim()) return;
    try {
      const { data } = await api.post(`/posts/${id}/comments`, { body });
      setComments([...comments, data.comment]);
      setBody("");
      update({ ...post, comments_count: post.comments_count + 1 });
    } catch (err) {
      toast(errMsg(err));
    }
  };

  const removeComment = async (c) => {
    try {
      await api.delete(`/comments/${c.id}`);
      setComments(comments.filter((x) => x.id !== c.id));
      update({ ...post, comments_count: Math.max(0, post.comments_count - 1) });
    } catch (err) {
      toast(errMsg(err));
    }
  };

  return (
    <div className="detail">
      <div className="detail-photo">
        <ImageCarousel images={post.images} />
      </div>
      <div className="detail-side">
        <header className="post-head">
          <Link to={`/u/${post.user.username}`} className="who">
            <Avatar user={post.user} size={40} />
            <span>
              <b>{post.user.full_name || post.user.username}</b>
              <small>@{post.user.username}</small>
            </span>
          </Link>
          <PostMenu post={post} onDelete={onDelete} />
        </header>

        <div className="comments">
          {post.caption && (
            <div className="comment">
              <Avatar user={post.user} size={32} />
              <p>
                <Link to={`/u/${post.user.username}`}>{post.user.username}</Link> {post.caption}
              </p>
            </div>
          )}
          {comments.map((c) => (
            <div className="comment" key={c.id}>
              <Avatar user={c.user} size={32} />
              <p>
                <Link to={`/u/${c.user.username}`}>{c.user.username}</Link> {c.body}
                <small>{timeAgo(c.created_at)}</small>
              </p>
              {(c.user.id === user.id || post.user.id === user.id) && (
                <button className="icon-btn tiny" onClick={() => removeComment(c)} title="Delete comment">
                  <Icon name="trash" size={15} />
                </button>
              )}
            </div>
          ))}
          {comments.length === 0 && <p className="muted pad">No comments yet. Start the conversation.</p>}
        </div>

        <div className="detail-foot">
          <PostActions post={post} update={update} />
          <p className="likes">
            {post.likes_count} {post.likes_count === 1 ? "appreciation" : "appreciations"}
          </p>
          <small className="muted" title={fullDate(post.created_at)}>
            {fullDate(post.created_at)}
          </small>
          <form className="quick-comment" onSubmit={send}>
            <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Add a comment…" maxLength={1000} />
            <button type="submit" disabled={!body.trim()}>
              Post
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function PostModal({ post, onClose, onDelete, onUpdate }) {
  return (
    <Modal title="Post" onClose={onClose} wide>
      <PostDetail
        initial={post}
        onUpdate={onUpdate}
        onDelete={(id) => {
          onDelete?.(id);
          onClose();
        }}
      />
    </Modal>
  );
}
