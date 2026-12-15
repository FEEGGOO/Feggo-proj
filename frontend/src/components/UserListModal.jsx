import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { errMsg } from "../services/api.js";
import Avatar from "./Avatar.jsx";
import FollowButton from "./FollowButton.jsx";
import Modal from "./Modal.jsx";

export default function UserListModal({ title, url, onClose }) {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState("");
  const [priv, setPriv] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get(url)
      .then((r) => {
        setUsers(r.data.users);
        setPriv(!!r.data.private);
      })
      .catch((e) => setError(errMsg(e)));
  }, [url]);

  return (
    <Modal title={title} onClose={onClose}>
      {error && <p className="error">{error}</p>}
      {priv && <p className="muted center pad">This account is private.</p>}
      {users && !priv && users.length === 0 && <p className="muted center pad">Nobody here yet.</p>}
      {!users && !error && <p className="muted center pad">Loading…</p>}
      <ul className="user-list">
        {users?.map((u) => (
          <li key={u.id}>
            <button
              className="user-link"
              onClick={() => {
                onClose();
                navigate(`/u/${u.username}`);
              }}
            >
              <Avatar user={u} size={44} />
              <span>
                <b>{u.username}</b>
                <small>{u.full_name}</small>
              </span>
            </button>
            {!u.is_me && <FollowButton user={u} />}
          </li>
        ))}
      </ul>
    </Modal>
  );
}
