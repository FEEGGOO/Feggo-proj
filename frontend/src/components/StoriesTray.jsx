import { useEffect, useMemo, useRef, useState } from "react";
import api, { errMsg } from "../services/api.js";
import Avatar from "./Avatar.jsx";

export default function StoriesTray({ user }) {
  const [groups, setGroups] = useState([]);
  const [active, setActive] = useState(null);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [caption, setCaption] = useState("");
  const [reply, setReply] = useState("");
  const [replies, setReplies] = useState([]);
  const picker = useRef(null);
  const selectedPreview = useMemo(() => selectedFile ? URL.createObjectURL(selectedFile) : "", [selectedFile]);
  useEffect(() => () => { if (selectedPreview) URL.revokeObjectURL(selectedPreview); }, [selectedPreview]);

  const load = () => api.get("/stories").then((r) => setGroups(r.data.users || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const upload = async () => {
    if (!selectedFile || busy) return;
    const allowed = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"];
    if (!allowed.includes(selectedFile.type)) { setError("Choose a JPG, PNG, WebP, MP4 or WebM file."); return; }
    const isVideo = selectedFile.type.startsWith("video/");
    if (selectedFile.size > (isVideo ? 50 : 10) * 1024 * 1024) {
      setError(isVideo ? "Videos must be 50 MB or smaller." : "Photos must be 10 MB or smaller."); return;
    }
    const form = new FormData(); form.append("media", selectedFile); form.append("caption", caption.trim());
    setBusy(true); setError("");
    try {
      await api.post("/stories", form);
      setSelectedFile(null); setCaption("");
      await load();
    } catch (e) { setError(errMsg(e)); }
    finally { setBusy(false); }
  };

  const open = async (group) => { setActive(group); setIndex(0); setReply(""); setReplies([]); const story = group.stories[0]; if (story) { api.post(`/stories/${story.id}/view`).catch(() => {}); api.get(`/stories/${story.id}/replies`).then((r) => setReplies(r.data.replies || [])).catch(() => {}); } };
  const move = async (step) => {
    if (!active) return;
    const next = index + step;
    if (next < 0) return setIndex(0);
    if (next >= active.stories.length) { setActive(null); return; }
    setIndex(next); setReply(""); api.post(`/stories/${active.stories[next].id}/view`).catch(() => {}); api.get(`/stories/${active.stories[next].id}/replies`).then((r) => setReplies(r.data.replies || [])).catch(() => setReplies([]));
  };
  const current = active?.stories[index];
  const react = async (reaction) => { if (!current) return; try { await api.post(`/stories/${current.id}/reaction`, { reaction }); await load(); } catch (e) { setError(errMsg(e)); } };
  const sendReply = async (e) => { e.preventDefault(); if (!current || !reply.trim()) return; try { await api.post(`/stories/${current.id}/replies`, { body: reply.trim() }); setReply(""); const r = await api.get(`/stories/${current.id}/replies`); setReplies(r.data.replies || []); } catch (e) { setError(errMsg(e)); } };


  return <>
    <div className="stories">
      <button className="story" type="button" onClick={() => picker.current?.click()} disabled={busy}>
        <span className="story-add"><Avatar user={user} size={58} ring /></span>
        <small>{busy ? "Uploading…" : "Your story +"}</small>
      </button>
      <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" hidden onChange={(e) => { setError(""); setSelectedFile(e.target.files?.[0] || null); e.target.value = ""; }} />
      {selectedFile && <div className="story-upload-panel" role="region" aria-label="Story upload preview">
        <div className="story-upload-preview">{selectedFile.type.startsWith("video/") ? <video src={selectedPreview} controls playsInline /> : <img src={selectedPreview} alt="Selected story preview" />}</div>
        <div className="story-upload-details"><b>{selectedFile.name}</b><small>{(selectedFile.size / (1024 * 1024)).toFixed(1)} MB · {selectedFile.type.startsWith("video/") ? "Video" : "Photo"}</small>
          <input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={300} placeholder="Add a caption (optional)" aria-label="Story caption" />
          <div className="row"><button type="button" className="btn primary small" onClick={upload} disabled={busy}>{busy ? "Uploading…" : "Share story"}</button><button type="button" className="btn ghost small" onClick={() => { setSelectedFile(null); setCaption(""); }}>Cancel</button></div>
        </div>
      </div>}
      {groups.filter((g) => g.user.id !== user.id).map((g) => <button className="story" key={g.user.id} onClick={() => open(g)}>
        <Avatar user={g.user} size={58} ring /> <small>{g.user.username}</small>
      </button>)}
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    {current && <div className="story-viewer" role="dialog" aria-modal="true" onClick={() => setActive(null)}>
      <div className="story-frame" onClick={(e) => e.stopPropagation()}>
        <div className="story-progress"><span style={{ width: `${((index + 1) / active.stories.length) * 100}%` }} /></div>
        <div className="story-head"><Avatar user={active.user} size={34} /><b>{active.user.username}</b><button onClick={() => setActive(null)}>×</button></div>
        {current.media_type === "video" ? <video src={current.media_url} autoPlay playsInline controls loop className="story-media" aria-label="Family video story" /> : <img src={current.media_url} alt="Family story" className="story-media" />}
        {current.caption && <p>{current.caption}</p>}
        {!current.is_mine && <div className="story-interactions" onClick={(e) => e.stopPropagation()}><div className="story-reactions">{["❤️", "😂", "😮", "👏", "🔥"].map((emoji) => <button type="button" key={emoji} onClick={() => react(emoji)}>{emoji}</button>)}</div><form onSubmit={sendReply}><input value={reply} onChange={(e) => setReply(e.target.value)} maxLength={500} placeholder="Reply to story…"/><button disabled={!reply.trim()}>Send</button></form>{replies.slice(-3).map((r) => <small key={r.id}><b>@{r.user?.username || "family"}</b> {r.body}</small>)}</div>}
        <button className="story-prev" onClick={() => move(-1)} aria-label="Previous story">‹</button>
        <button className="story-next" onClick={() => move(1)} aria-label="Next story">›</button>
        {current.is_mine && <button className="story-delete" onClick={async () => { await api.delete(`/stories/${current.id}`); setActive(null); load(); }}>Delete story</button>}
      </div>
    </div>}
  </>;
}
