import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { errMsg } from "../services/api.js";
import Avatar from "../components/Avatar.jsx";
import { timeAgo } from "../components/util.js";

export default function Notifications() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get("/notifications")
      .then(async (r) => {
        setItems(r.data.notifications);
        if (r.data.unread_count > 0) {
          await api.post("/notifications/read-all"); // opening the page marks everything read
          window.dispatchEvent(new Event("notifications-changed"));
        }
      })
      .catch((e) => setError(errMsg(e)));
  }, []);

  const answer = async (n, accept) => {
    try {
      if (accept) await api.post(`/users/requests/${n.sender.username}/accept`);
      else await api.delete(`/users/requests/${n.sender.username}`);
      setItems((prev) => prev.filter((x) => x.id !== n.id));
    } catch (e) {
      setError(errMsg(e));
    }
  };

  const open = (n) => {
    if (n.post_id) navigate(`/p/${n.post_id}`);
    else navigate(`/u/${n.sender.username}`);
  };

  return (
    <div className="page">
      <h1 className="page-title">Notifications</h1>
      <p className="muted sub">Follows, appreciations, comments and reposts.</p>
      {error && <p className="error">{error}</p>}
      {items && items.length === 0 && <p className="muted center pad">You're all caught up.</p>}
      <ul className="notif-list">
        {items?.map((n) => (
          <li key={n.id} className={n.is_read ? "" : "unread"}>
            <button className="notif-main" onClick={() => open(n)}>
              <Avatar user={n.sender} size={44} />
              <span className="notif-text">
                <b>{n.sender.username}</b> {n.message}
                {n.comment_preview && <em>“{n.comment_preview}”</em>}
                <small>{timeAgo(n.created_at)}</small>
              </span>
            </button>
            {n.type === "follow_request" ? (
              <span className="row">
                <button className="btn primary small" onClick={() => answer(n, true)}>
                  Accept
                </button>
                <button className="btn ghost small" onClick={() => answer(n, false)}>
                  Decline
                </button>
              </span>
            ) : (
              n.post_thumbnail && (
                <Link to={`/p/${n.post_id}`}>
                  <img className="mini" src={n.post_thumbnail} alt="" />
                </Link>
              )
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
