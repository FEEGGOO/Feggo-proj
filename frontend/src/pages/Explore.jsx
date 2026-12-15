import { useEffect, useState } from "react";
import api, { errMsg } from "../services/api.js";
import PostGrid from "../components/PostGrid.jsx";

export default function Explore() {
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async (p = 1) => {
    setLoading(true);
    try {
      const { data } = await api.get("/posts/explore", { params: { page: p, per_page: 18 } });
      setPosts((prev) => (p === 1 ? data.posts : [...prev, ...data.posts]));
      setHasMore(data.has_more);
      setPage(p);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(1);
  }, []);

  return (
    <div className="page wide-page">
      <h1 className="page-title">Explore</h1>
      <p className="muted sub">Discover photos from people you don't follow yet.</p>
      {error && <p className="error">{error}</p>}
      <PostGrid posts={posts} setPosts={setPosts} />
      {!loading && posts.length === 0 && <p className="muted center pad">Nothing new to discover right now.</p>}
      {loading && <p className="muted center pad">Loading…</p>}
      {hasMore && !loading && (
        <button className="btn ghost block" onClick={() => load(page + 1)}>
          Load more
        </button>
      )}
    </div>
  );
}
