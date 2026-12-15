import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api.js";
import Avatar from "./Avatar.jsx";
import Icon from "./Icons.jsx";

export default function SearchBox() {
  const [q, setQ] = useState("");
  const [res, setRes] = useState(null);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!q.trim()) return setRes(null);
    const t = setTimeout(() => {
      api
        .get("/search", { params: { q } })
        .then((r) => setRes(r.data))
        .catch(() => setRes(null));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const go = (path) => {
    setOpen(false);
    setQ("");
    navigate(path);
  };

  return (
    <div className="search" ref={ref}>
      <Icon name="search" size={18} />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="Find your people, find inspiration"
      />
      {open && q.trim() && res && (
        <div className="search-drop">
          {res.users.length === 0 && res.posts.length === 0 && <p className="muted pad">No results for “{q}”.</p>}
          {res.users.length > 0 && <h4>People</h4>}
          {res.users.map((u) => (
            <button key={u.id} onClick={() => go(`/u/${u.username}`)}>
              <Avatar user={u} size={34} />
              <span>
                <b>{u.username}</b>
                <small>{u.full_name}</small>
              </span>
            </button>
          ))}
          {res.posts.length > 0 && <h4>Posts</h4>}
          {res.posts.map((p) => (
            <button key={p.id} onClick={() => go(`/p/${p.id}`)}>
              <img className="mini" src={p.images[0]?.url} alt="" />
              <span>
                <b>{p.user.username}</b>
                <small>{p.caption.slice(0, 60)}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
