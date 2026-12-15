import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import api from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { APP_NAME, TAGLINE_1, TAGLINE_2, BRAND_LOGO } from "../brand.js";
import Avatar from "./Avatar.jsx";
import CreatePostModal from "./CreatePostModal.jsx";
import Icon from "./Icons.jsx";
import RightRail from "./RightRail.jsx";
import SearchBox from "./SearchBox.jsx";
import CallCenter from "./CallCenter.jsx";

export default function Layout() {
  const { user, logout } = useAuth();
  const [creating, setCreating] = useState(false);
  const [unread, setUnread] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();

  const loadUnread = useCallback(() => {
    api
      .get("/notifications/unread-count")
      .then((r) => setUnread(r.data.unread_count))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const pingPresence = () => api.post("/users/presence/ping").catch(() => {});
    pingPresence();
    const presenceTimer = window.setInterval(pingPresence, 45000);
    return () => window.clearInterval(presenceTimer);
  }, []);

  useEffect(() => {
    loadUnread();
    const t = setInterval(loadUnread, 30000);
    window.addEventListener("notifications-changed", loadUnread);
    return () => {
      clearInterval(t);
      window.removeEventListener("notifications-changed", loadUnread);
    };
  }, [loadUnread, location.pathname]);

  // lets any page open the composer, e.g. the "Your story" bubble
  useEffect(() => {
    const open = () => setCreating(true);
    window.addEventListener("open-create-post", open);
    return () => window.removeEventListener("open-create-post", open);
  }, []);

  const doLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">
          <img className="brand-logo" src={BRAND_LOGO} alt="FEGGO Global Services emblem" />
          <span className="brand-wordmark">{APP_NAME}<small>GLOBAL SERVICES</small></span>
        </Link>
        <SearchBox />
        <div className="top-actions">
          <Link to="/messages" className="icon-btn" aria-label="Messages"><Icon name="send" /></Link>
          <Link to="/notifications" className="icon-btn bell" aria-label="Notifications">
            <Icon name="bell" />
            {unread > 0 && <span className="badge">{unread > 99 ? "99+" : unread}</span>}
          </Link>
          <Link to={`/u/${user.username}`} aria-label="My profile">
            <Avatar user={user} size={40} />
          </Link>
        </div>
      </header>

      <div className="shell">
        <aside className="sidebar">
          <nav>
            <NavLink to="/" end>
              <Icon name="home" size={20} /> Home feed
            </NavLink>
            <NavLink to="/explore">
              <Icon name="compass" size={20} /> Explore
            </NavLink>
            <NavLink to="/reels">
              <Icon name="video" size={20} /> Reels
            </NavLink>
            <NavLink to="/notifications">
              <Icon name="bell" size={20} /> Notifications
              {unread > 0 && <span className="dot-count">{unread}</span>}
            </NavLink>
            <NavLink to="/messages"><Icon name="send" size={20} /> Messages</NavLink>
            <NavLink to="/saved">
              <Icon name="bookmark" size={20} /> Saved posts
            </NavLink>
            <NavLink to={`/u/${user.username}`}>
              <Icon name="user" size={20} /> My profile
            </NavLink>
            <button className="btn primary create-btn" onClick={() => setCreating(true)}>
              <Icon name="plus" size={20} /> Create post
            </button>
          </nav>
          <div className="tagline">
            <p>{TAGLINE_1}</p>
            <p>{TAGLINE_2}</p>
          </div>
          <div className="side-links">
            <NavLink to="/settings">
              <Icon name="settings" size={16} /> Settings
            </NavLink>
            <button onClick={doLogout}>
              <Icon name="logout" size={16} /> Log out
            </button>
          </div>
        </aside>

        <main className="content">
          <Outlet />
        </main>

        <RightRail />
      </div>

      {/* phone / small-screen bottom bar */}
      <nav className="tabbar">
        <NavLink to="/" end aria-label="Home">
          <Icon name="home" />
        </NavLink>
        <NavLink to="/explore" aria-label="Explore">
          <Icon name="compass" />
        </NavLink>
        <NavLink to="/reels" aria-label="Reels">
          <Icon name="video" />
        </NavLink>
        <button onClick={() => setCreating(true)} aria-label="Create post" className="tab-plus">
          <Icon name="plus" />
        </button>
        <NavLink to="/notifications" aria-label="Notifications">
          <Icon name="bell" />
          {unread > 0 && <span className="badge">{unread}</span>}
        </NavLink>
        <NavLink to={`/u/${user.username}`} aria-label="Profile">
          <Icon name="user" />
        </NavLink>
      </nav>

      <CallCenter />

      {creating && (
        <CreatePostModal
          onClose={() => setCreating(false)}
          onCreated={(post) => window.dispatchEvent(new CustomEvent("post-created", { detail: post }))}
        />
      )}
    </div>
  );
}
