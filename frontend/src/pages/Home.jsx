import { useCallback, useEffect, useState } from "react";
import api, { errMsg } from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import StoriesTray from "../components/StoriesTray.jsx";
import Icon from "../components/Icons.jsx";
import PostCard from "../components/PostCard.jsx";
import PostModal from "../components/PostDetail.jsx";

export default function Home() {
  const { user } = useAuth();
  const [scope, setScope] = useState("for_you");
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null);

  const load = useCallback(
    async (p = 1) => {
      setLoading(true);
      setError("");
      try {
        const { data } = await api.get("/posts", { params: { scope, page: p, per_page: 8 } });
        setPosts((prev) => (p === 1 ? data.posts : [...prev, ...data.posts]));
        setHasMore(data.has_more);
        setPage(p);
      } catch (e) {
        setError(errMsg(e));
      } finally {
        setLoading(false);
      }
    },
    [scope]
  );

  useEffect(() => {
    load(1);
  }, [load]);

  // a new post made from the "Create post" button appears at the top straight away
  useEffect(() => {
    const onCreated = (e) => setPosts((prev) => [e.detail, ...prev]);
    window.addEventListener("post-created", onCreated);
    return () => window.removeEventListener("post-created", onCreated);
  }, []);

  const replace = (p) => setPosts((prev) => prev.map((x) => (x.id === p.id ? { ...x, ...p, reposted_by: x.reposted_by } : x)));
  const remove = (id) => setPosts((prev) => prev.filter((x) => x.id !== id));

  return (
    <div className="page">
      <h1 className="page-title">Your daily gathering</h1>
      <p className="muted sub">A fresh perspective from your corner of the world.</p>

      <StoriesTray user={user} />

      <div className="tabs">
        <button className={scope === "for_you" ? "on" : ""} onClick={() => setScope("for_you")}>
          For you
        </button>
        <button className={scope === "following" ? "on" : ""} onClick={() => setScope("following")}>
          Following
        </button>
        <span className="spacer" />
        <button className="icon-btn" onClick={() => load(1)} title="Refresh feed" aria-label="Refresh feed">
          <Icon name="refresh" size={18} />
        </button>
      </div>

      {error && <p className="error">{error}</p>}
      {posts.map((p) => (
        <PostCard key={`${p.id}-${p.reposted_by?.id || 0}`} post={p} onChange={replace} onDelete={remove} onOpen={setOpen} />
      ))}

      {!loading && posts.length === 0 && !error && (
        <div className="empty">
          <Icon name="camera" size={34} />
          <h3>{scope === "following" ? "Nothing from your circle yet" : "It's quiet here"}</h3>
          <p className="muted">Follow a few people, or share your first photo.</p>
        </div>
      )}
      {loading && <p className="muted center pad">Loading…</p>}
      {hasMore && !loading && (
        <button className="btn ghost block" onClick={() => load(page + 1)}>
          Load more
        </button>
      )}

      {open && <PostModal post={open} onClose={() => setOpen(null)} onUpdate={replace} onDelete={remove} />}
    </div>
  );
}
