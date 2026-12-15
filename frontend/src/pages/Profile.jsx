import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api, { errMsg } from "../services/api.js";
import Avatar from "../components/Avatar.jsx";
import FollowButton from "../components/FollowButton.jsx";
import Icon from "../components/Icons.jsx";
import PostGrid from "../components/PostGrid.jsx";
import UserListModal from "../components/UserListModal.jsx";

export default function Profile() {
  const { username } = useParams();
  const navigate = useNavigate();
  const [reportReason, setReportReason] = useState("harassment");
  const [reporting, setReporting] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [profile, setProfile] = useState(null);
  const [tab, setTab] = useState("posts");
  const [posts, setPosts] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [priv, setPriv] = useState(false);
  const [error, setError] = useState("");
  const [list, setList] = useState(null); // "followers" | "following"
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(() => {
    setError("");
    api
      .get(`/users/${username}`)
      .then((r) => setProfile(r.data.user))
      .catch((e) => {
        setProfile(null);
        setError(errMsg(e));
      });
  }, [username]);

  const blockProfile = async () => {
    if (!window.confirm(`Block @${profile.username}? They will no longer be able to find your profile or contact you directly.`)) return;
    try {
      await api.post(`/users/${profile.username}/block`);
      navigate("/", { replace: true });
    } catch (e) {
      setActionMessage(errMsg(e));
    }
  };

  const submitReport = async () => {
    try {
      await api.post(`/users/${profile.username}/report`, { reason: reportReason });
      setReporting(false);
      setActionMessage("Report submitted. Thank you for helping keep FEGGO PROJ safe.");
    } catch (e) {
      setActionMessage(errMsg(e));
    }
  };

  const loadPosts = useCallback(
    async (p = 1) => {
      setLoading(true);
      try {
        const { data } = await api.get(`/users/${username}/${tab}`, { params: { page: p, per_page: 12 } });
        setPosts((prev) => (p === 1 ? data.posts : [...prev, ...data.posts]));
        setHasMore(data.has_more);
        setPriv(!!data.private);
        setPage(p);
      } catch {
        setPosts([]);
      } finally {
        setLoading(false);
      }
    },
    [username, tab]
  );

  useEffect(() => {
    setTab("posts");
    loadProfile();
  }, [username, loadProfile]);

  useEffect(() => {
    loadPosts(1);
  }, [loadPosts]);

  if (error) return <div className="page"><p className="error">{error}</p></div>;
  if (!profile) return <div className="page"><p className="muted center pad">Loading…</p></div>;

  return (
    <div className="page wide-page">
      <header className="profile-head">
        <Avatar user={profile} size={120} ring />
        <div className="profile-info">
          <div className="profile-top">
            <h1>{profile.username}</h1>
            {profile.is_private && <Icon name="lock" size={18} />}
            {profile.is_me ? (
              <Link to="/settings" className="btn ghost small">
                Edit profile
              </Link>
            ) : (
              <>
                <FollowButton user={profile} onChange={() => loadProfile()} />
                <Link to={`/messages?to=${encodeURIComponent(profile.username)}`} className="btn ghost small" title={`Message @${profile.username}`}>Message</Link>
                <button className="btn ghost small" onClick={() => window.dispatchEvent(new CustomEvent("start-family-call", { detail: { userId: profile.id, mode: "audio" } }))} title="Start an audio call">
                  <Icon name="phone" size={16} /> Call
                </button>
                <button className="btn ghost small" onClick={() => window.dispatchEvent(new CustomEvent("start-family-call", { detail: { userId: profile.id, mode: "video" } }))} title="Start a video call">
                  <Icon name="video" size={16} /> Video
                </button>
                <button className="btn ghost small" onClick={() => setReporting((v) => !v)}>Report</button>
                <button className="btn ghost small" onClick={blockProfile}>Block</button>
              </>
            )}
          </div>
          <div className="stats">
            <span>
              <b>{profile.posts_count}</b> posts
            </span>
            <button onClick={() => setList("followers")}>
              <b>{profile.followers_count}</b> followers
            </button>
            <button onClick={() => setList("following")}>
              <b>{profile.following_count}</b> following
            </button>
          </div>
          {profile.full_name && <p className="full-name">{profile.full_name}</p>}
          {profile.bio && <p className="bio">{profile.bio}</p>}
          {profile.follows_you && <small className="muted">Follows you</small>}
        </div>
      </header>

      {actionMessage && <p className="muted" role="status">{actionMessage}</p>}
      {reporting && (
        <section className="card-flat" style={{ maxWidth: 520, margin: "12px auto", padding: 16 }}>
          <h3>Report @{profile.username}</h3>
          <p className="muted">Choose the reason that best describes the issue. Reports are sent for moderator review.</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} aria-label="Report reason">
              {[ ["spam", "Spam"], ["harassment", "Harassment"], ["hate", "Hate or bullying"], ["nudity", "Nudity"], ["violence", "Violence"], ["scam", "Scam"], ["impersonation", "Impersonation"], ["other", "Other"] ].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <button className="btn primary small" onClick={submitReport}>Submit report</button>
            <button className="btn ghost small" onClick={() => setReporting(false)}>Cancel</button>
          </div>
        </section>
      )}

      <div className="tabs center-tabs">
        <button className={tab === "posts" ? "on" : ""} onClick={() => setTab("posts")}>
          <Icon name="grid" size={16} /> Posts
        </button>
        <button className={tab === "reposts" ? "on" : ""} onClick={() => setTab("reposts")}>
          <Icon name="repost" size={16} /> Reposts
        </button>
      </div>

      {priv ? (
        <div className="empty">
          <Icon name="lock" size={34} />
          <h3>This account is private</h3>
          <p className="muted">Follow {profile.username} to see their photos.</p>
        </div>
      ) : (
        <>
          <PostGrid posts={posts} setPosts={setPosts} />
          {!loading && posts.length === 0 && (
            <p className="muted center pad">{tab === "posts" ? "No posts yet." : "No reposts yet."}</p>
          )}
          {hasMore && !loading && (
            <button className="btn ghost block" onClick={() => loadPosts(page + 1)}>
              Load more
            </button>
          )}
        </>
      )}

      {list && (
        <UserListModal
          title={list === "followers" ? "Followers" : "Following"}
          url={`/users/${profile.username}/${list}`}
          onClose={() => setList(null)}
        />
      )}
    </div>
  );
}
