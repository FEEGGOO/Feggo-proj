import { useState } from "react";
import Icon from "./Icons.jsx";
import PostModal from "./PostDetail.jsx";

/** Square thumbnails. Clicking one opens the full post in a modal. */
export default function PostGrid({ posts, setPosts }) {
  const [open, setOpen] = useState(null);
  const replace = (p) => setPosts?.((prev) => prev.map((x) => (x.id === p.id ? { ...x, ...p } : x)));
  const remove = (id) => setPosts?.((prev) => prev.filter((x) => x.id !== id));

  return (
    <>
      <div className="grid">
        {posts.map((p) => (
          <button key={`${p.id}-${p.reposted_by?.id || 0}`} className="cell" onClick={() => setOpen(p)}>
            <img src={p.images[0]?.url} alt="" loading="lazy" />
            {p.images.length > 1 && <span className="multi">▣</span>}
            <span className="hover">
              <Icon name="heart" fill size={18} /> {p.likes_count} &nbsp; ● {p.comments_count}
            </span>
          </button>
        ))}
      </div>
      {open && <PostModal post={open} onClose={() => setOpen(null)} onUpdate={replace} onDelete={remove} />}
    </>
  );
}
