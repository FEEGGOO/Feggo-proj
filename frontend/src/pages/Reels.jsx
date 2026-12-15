import { useCallback, useEffect, useRef, useState } from "react";
import api, { errMsg } from "../services/api.js";
import Avatar from "../components/Avatar.jsx";

export default function Reels() {
  const [reels, setReels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [video, setVideo] = useState(null);
  const [caption, setCaption] = useState("");
  const [commentsFor, setCommentsFor] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [busyComment, setBusyComment] = useState(false);
  const [muted, setMuted] = useState(true);
  const [activeId, setActiveId] = useState(null);
  const fileRef = useRef(null);
  const cardRefs = useRef(new Map());

  const load = useCallback(async (nextPage = 1) => {
    if (nextPage === 1) setLoading(true); else setLoadingMore(true);
    setError("");
    try {
      const { data } = await api.get("/reels", { params: { page: nextPage, per_page: 10 } });
      setReels((old) => nextPage === 1 ? (data.reels || []) : [...old, ...(data.reels || [])]);
      setHasMore(Boolean(data.has_more));
      setPage(nextPage);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); setLoadingMore(false); }
  }, []);

  useEffect(() => { load(1); }, [load]);

  // Play only the Reel that is predominantly visible. All other videos pause.
  useEffect(() => {
    if (!reels.length || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const id = Number(entry.target.dataset.reelId);
        const player = entry.target.querySelector("video");
        if (!player) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
          setActiveId(id);
          player.play().catch(() => {});
          api.post(`/reels/${id}/view`).then(({ data }) => setReels((old) => old.map((r) => r.id === id ? { ...r, views_count: data.views_count } : r))).catch(() => {});
        } else {
          player.pause();
        }
      });
    }, { threshold: [0, 0.35, 0.65, 0.9] });
    cardRefs.current.forEach((node) => node && observer.observe(node));
    return () => observer.disconnect();
  }, [reels]);

  useEffect(() => {
    cardRefs.current.forEach((node) => {
      const player = node?.querySelector("video");
      if (player) player.muted = muted;
    });
  }, [muted]);

  const publish = async (e) => {
    e.preventDefault();
    if (!video) return setError("Choose an MP4 or WebM video first.");
    const body = new FormData(); body.append("video", video); body.append("caption", caption);
    setUploading(true); setError("");
    try {
      const { data } = await api.post("/reels", body, { headers: { "Content-Type": "multipart/form-data" } });
      setReels((old) => [data.reel, ...old]); setVideo(null); setCaption("");
      if (fileRef.current) fileRef.current.value = "";
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) { setError(errMsg(e)); }
    finally { setUploading(false); }
  };

  const toggleLike = async (reel) => {
    try {
      const { data } = await api.post(`/reels/${reel.id}/like`);
      setReels((old) => old.map((r) => r.id === reel.id ? { ...r, liked_by_me: data.liked, likes_count: data.likes_count } : r));
    } catch (e) { setError(errMsg(e)); }
  };

  const openComments = async (reel) => {
    setCommentsFor(reel); setCommentText(""); setComments([]);
    try { const { data } = await api.get(`/reels/${reel.id}/comments`); setComments(data.comments || []); }
    catch (e) { setError(errMsg(e)); }
  };

  const sendComment = async (e) => {
    e.preventDefault(); if (!commentText.trim() || !commentsFor) return;
    setBusyComment(true);
    try {
      const { data } = await api.post(`/reels/${commentsFor.id}/comments`, { body: commentText.trim() });
      setComments((old) => [...old, data.comment]);
      setReels((old) => old.map((r) => r.id === commentsFor.id ? { ...r, comments_count: (r.comments_count || 0) + 1 } : r));
      setCommentText("");
    } catch (e) { setError(errMsg(e)); }
    finally { setBusyComment(false); }
  };

  const reportReel = async (reel) => {
    const reason = window.prompt("Why are you reporting this Reel? (spam, harassment, hate, nudity, violence, scam, impersonation, other)", "other");
    if (!reason) return;
    try { await api.post(`/reels/${reel.id}/report`, { reason }); window.alert("Thank you. The Reel has been sent to moderation."); }
    catch (e) { setError(errMsg(e)); }
  };

  const removeReel = async (reel) => {
    if (!window.confirm("Delete this Reel permanently?")) return;
    try { await api.delete(`/reels/${reel.id}`); setReels((old) => old.filter((r) => r.id !== reel.id)); }
    catch (e) { setError(errMsg(e)); }
  };

  const togglePlayback = (event) => {
    const player = event.currentTarget;
    if (player.paused) player.play().catch(() => {}); else player.pause();
  };

  return <div className="page reels-page reels-experience">
    <header className="reels-heading"><div><span className="eyebrow">FEGGO VIDEO</span><h1 className="page-title">Reels</h1><p className="muted">Short videos, stories in motion, and moments worth sharing.</p></div><button className="btn primary" onClick={() => fileRef.current?.click()}>＋ Create Reel</button></header>
    <form className="reel-create" onSubmit={publish}>
      <input ref={fileRef} type="file" accept="video/mp4,video/webm,.mp4,.webm" onChange={(e) => setVideo(e.target.files?.[0] || null)} />
      <div className="reel-create-row"><div><strong>{video ? video.name : "Add a short video"}</strong><small>MP4 or WebM · maximum 50 MB</small></div><button type="button" className="btn ghost" onClick={() => fileRef.current?.click()}>Choose video</button></div>
      <textarea value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={2200} placeholder="Write a caption…" rows={2} />
      <div className="reel-create-footer"><small>{caption.length}/2200</small><button className="btn primary" disabled={!video || uploading}>{uploading ? "Publishing…" : "Publish Reel"}</button></div>
    </form>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="reels-toolbar"><span>{reels.length ? `${reels.length} videos loaded` : "Your video feed"}</span><button className="btn ghost reel-sound-toggle" type="button" onClick={() => setMuted((value) => !value)} aria-pressed={!muted}>{muted ? "🔇 Sound off" : "🔊 Sound on"}</button></div>
    <div className="reels-list">
      {reels.map((reel) => <article className={`reel-card ${activeId === reel.id ? "is-active" : ""}`} key={reel.id} data-reel-id={reel.id} ref={(node) => { if (node) cardRefs.current.set(reel.id, node); else cardRefs.current.delete(reel.id); }}>
        <div className="reel-author"><Avatar user={reel.user} size={42}/><div><strong>{reel.user.full_name || reel.user.username}</strong><small>@{reel.user.username} · {new Date(reel.created_at).toLocaleDateString()}</small></div>{reel.is_mine ? <button className="text-action" onClick={() => removeReel(reel)}>Delete</button> : <button className="text-action" onClick={() => reportReel(reel)}>Report</button>}</div>
        <div className="reel-player-wrap"><video className="reel-video" src={reel.video_url} muted={muted} loop playsInline preload="metadata" onClick={togglePlayback} aria-label={`Reel by ${reel.user.username}`} /><span className="reel-play-hint">Tap video to play or pause</span></div>
        {reel.caption && <p className="reel-caption">{reel.caption}</p>}
        <div className="reel-actions"><span className="muted">{reel.views_count || 0} views</span><button className={reel.liked_by_me ? "liked" : ""} onClick={() => toggleLike(reel)} aria-label="Like Reel">{reel.liked_by_me ? "♥" : "♡"} <span>{reel.likes_count || 0}</span></button><button onClick={() => openComments(reel)}>◯ <span>{reel.comments_count || 0} comments</span></button></div>
      </article>)}
    </div>
    {!loading && reels.length === 0 && <div className="empty-state"><div className="empty-icon">▶</div><h2>Your Reels space starts here</h2><p>Share your first short video with the FEGGO community.</p><button className="btn primary" onClick={() => fileRef.current?.click()}>Create your first Reel</button></div>}
    {loading && <p className="muted center pad">Loading Reels…</p>}
    {!loading && hasMore && <div className="reels-load-more"><button className="btn ghost" disabled={loadingMore} onClick={() => load(page + 1)}>{loadingMore ? "Loading videos…" : "Load more Reels"}</button></div>}
    {commentsFor && <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setCommentsFor(null); }}><section className="reel-comments modal" role="dialog" aria-modal="true" aria-label="Reel comments"><header><h2>Comments</h2><button onClick={() => setCommentsFor(null)} aria-label="Close">×</button></header><div className="reel-comment-list">{comments.map((c) => <p key={c.id}><strong>@{c.user.username}</strong> {c.body}</p>)}{comments.length === 0 && <p className="muted">No comments yet. Start the conversation.</p>}</div><form onSubmit={sendComment}><input value={commentText} onChange={(e) => setCommentText(e.target.value)} maxLength={1000} placeholder="Add a comment…"/><button className="btn primary" disabled={!commentText.trim() || busyComment}>{busyComment ? "Sending…" : "Post"}</button></form></section></div>}
  </div>;
}
