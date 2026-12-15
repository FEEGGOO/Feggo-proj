import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { APP_NAME } from "../brand.js";
import Avatar from "./Avatar.jsx";
import FollowButton from "./FollowButton.jsx";
import Icon from "./Icons.jsx";

export default function RightRail() {
  const { user } = useAuth();
  const [people, setPeople] = useState([]);

  useEffect(() => {
    api
      .get("/users/suggestions")
      .then((r) => setPeople(r.data.users))
      .catch(() => {});
  }, []);

  return (
    <aside className="rail">
      <Link to={`/u/${user.username}`} className="me-card">
        <Avatar user={user} size={46} />
        <span>
          <b>{user.full_name || user.username}</b>
          <small>@{user.username}</small>
        </span>
      </Link>

      <h4>A few kindred spirits</h4>
      {people.length === 0 && <p className="muted small-text">You're following everyone for now.</p>}
      <ul className="suggest">
        {people.map((p) => (
          <li key={p.id}>
            <Link to={`/u/${p.username}`} className="who">
              <Avatar user={p} size={40} />
              <span>
                <b>{p.full_name || p.username}</b>
                <small>{p.bio || `@${p.username}`}</small>
              </span>
            </Link>
            <FollowButton user={p} variant="text" />
          </li>
        ))}
      </ul>

      <div className="prompt-card">
        <Icon name="camera" size={20} />
        <small className="caps">The weekly prompt</small>
        <h3>The art of slowing down</h3>
        <p>Small moments. Softer light. Share what makes you pause.</p>
        <Link to="/explore">
          Explore the collection <Icon name="compass" size={20} />
        </Link>
      </div>

      <p className="rail-links">About · Guidelines · Privacy</p>
      <p className="rail-links">© {new Date().getFullYear()} {APP_NAME}. Made for connection.</p>
    </aside>
  );
}
