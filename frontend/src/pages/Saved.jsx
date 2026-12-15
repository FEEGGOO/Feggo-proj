import { useEffect, useState } from "react";
import api, { errMsg } from "../services/api.js";
import PostGrid from "../components/PostGrid.jsx";

export default function Saved() {
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/posts/saved", { params: { per_page: 30 } })
      .then((r) => setPosts(r.data.posts))
      .catch((e) => setError(errMsg(e)));
  }, []);

  return (
    <div className="page wide-page">
      <h1 className="page-title">Saved posts</h1>
      <p className="muted sub">Only you can see what you save.</p>
      {error && <p className="error">{error}</p>}
      {posts && posts.length === 0 && <p className="muted center pad">Tap the bookmark on a post to keep it here.</p>}
      {posts && <PostGrid posts={posts} setPosts={setPosts} />}
    </div>
  );
}
