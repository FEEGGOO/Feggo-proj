import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api, { errMsg } from "../services/api.js";
import Avatar from "../components/Avatar.jsx";

export default function Messages() {
  const [params, setParams] = useSearchParams();
  const [mode, setMode] = useState("direct");
  const [conversations, setConversations] = useState([]);
  const [groups, setGroups] = useState([]);
  const [username, setUsername] = useState(params.get("to") || "");
  const [active, setActive] = useState(params.get("to") || "");
  const [activeGroup, setActiveGroup] = useState(null);
  const [messages, setMessages] = useState([]);
  const [person, setPerson] = useState(null);
  const [presence, setPresence] = useState(null);
  const [body, setBody] = useState("");
  const [image, setImage] = useState(null);
  const [voiceNote, setVoiceNote] = useState(null);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [creating, setCreating] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupUsers, setGroupUsers] = useState("");
  const [groupSettingsOpen, setGroupSettingsOpen] = useState(false);
  const [memberUsernames, setMemberUsernames] = useState("");
  const [renamedGroup, setRenamedGroup] = useState("");

  const loadConversations = useCallback(() => api.get("/messages/conversations").then((r) => setConversations(r.data.conversations || [])).catch((e) => setError(errMsg(e))), []);
  const loadGroups = useCallback(() => api.get("/groups").then((r) => setGroups(r.data.groups || [])).catch((e) => setError(errMsg(e))), []);
  const loadThread = useCallback(async (name) => {
    if (!name) return;
    try { const { data } = await api.get(`/messages/${encodeURIComponent(name)}`); setPerson(data.user); setMessages(data.messages || []); setError(""); }
    catch (e) { setError(errMsg(e)); setMessages([]); }
  }, []);
  const loadGroup = useCallback(async (id) => {
    if (!id) return;
    try { const { data } = await api.get(`/groups/${id}`); setActiveGroup(data.group); setMessages(data.messages || []); setPerson(null); setError(""); }
    catch (e) { setError(errMsg(e)); setMessages([]); }
  }, []);

  useEffect(() => { loadConversations(); loadGroups(); }, [loadConversations, loadGroups]);
  useEffect(() => {
    if (mode !== "direct" || !active) { setPresence(null); return; }
    let live = true;
    const refresh = () => api.get(`/users/${encodeURIComponent(active)}/presence`).then(({ data }) => { if (live) setPresence(data); }).catch(() => { if (live) setPresence(null); });
    refresh(); const id = window.setInterval(refresh, 15000);
    return () => { live = false; window.clearInterval(id); };
  }, [mode, active]);
  useEffect(() => {
    if (mode !== "direct" || !active) return;
    setParams({ to: active }); loadThread(active);
    const timer = setInterval(() => { loadThread(active); loadConversations(); }, 5000);
    return () => clearInterval(timer);
  }, [mode, active, loadThread, loadConversations, setParams]);
  useEffect(() => {
    if (mode !== "group" || !activeGroup?.id) return;
    loadGroup(activeGroup.id);
    const timer = setInterval(() => { loadGroup(activeGroup.id); loadGroups(); }, 5000);
    return () => clearInterval(timer);
  }, [mode, activeGroup?.id, loadGroup, loadGroups]);

  const send = async (e) => {
    e.preventDefault(); if ((!body.trim() && !image && !voiceNote) || sending) return;
    setSending(true); setError("");
    try {
      const endpoint = mode === "group" ? `/groups/${activeGroup.id}/messages` : `/messages/${encodeURIComponent(active)}`;
      let payload = { body: body.trim() };
      if (image || voiceNote) { payload = new FormData(); payload.append("body", body.trim()); if (image) payload.append("image", image); if (voiceNote) payload.append("audio", voiceNote); }
      const { data } = await api.post(endpoint, payload);
      setMessages((current) => [...current, data.message]); setBody(""); setImage(null); setVoiceNote(null);
      if (mode === "direct") loadConversations(); else loadGroups();
    } catch (e2) { setError(errMsg(e2)); }
    finally { setSending(false); }
  };

  const mediaSrc = (url) => url || "";

  const startVoiceRecording = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError("Voice recording is not supported in this browser. Try a recent Chrome, Edge or Firefox browser."); return; }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks = [];
      recorder.ondataavailable = (event) => { if (event.data?.size) chunks.push(event.data); };
      recorder.onstop = () => {
        const type = recorder.mimeType || "audio/webm";
        const ext = type.includes("mp4") ? "m4a" : "webm";
        const blob = new Blob(chunks, { type });
        if (blob.size > 15 * 1024 * 1024) setError("Voice notes must be smaller than 15 MB.");
        else if (blob.size) setVoiceNote(new File([blob], `gather-voice-note.${ext}`, { type }));
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      };
      recorderRef.current = recorder; recorder.start(); setRecordSeconds(0); setRecording(true);
      timerRef.current = window.setInterval(() => setRecordSeconds((n) => n + 1), 1000);
    } catch { setError("Microphone access was denied or unavailable. Allow microphone access and try again."); }
  };
  const stopVoiceRecording = () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    setRecording(false); window.clearInterval(timerRef.current);
  };
  useEffect(() => () => {
    window.clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);

  const addGroupMembers = async (e) => {
    e.preventDefault(); if (!activeGroup?.id) return;
    try {
      const usernames = memberUsernames.split(",").map((v) => v.trim()).filter(Boolean);
      const { data } = await api.post(`/groups/${activeGroup.id}/members`, { usernames });
      setActiveGroup(data.group); setMemberUsernames(""); await loadGroups(); setError("");
    } catch (e) { setError(errMsg(e)); }
  };
  const renameCurrentGroup = async (e) => {
    e.preventDefault(); if (!activeGroup?.id || !renamedGroup.trim()) return;
    try { const { data } = await api.patch(`/groups/${activeGroup.id}`, { name: renamedGroup.trim() }); setActiveGroup(data.group); setRenamedGroup(""); await loadGroups(); setError(""); }
    catch (e) { setError(errMsg(e)); }
  };
  const removeGroupMember = async (userId) => {
    if (!activeGroup?.id || !window.confirm("Remove this member from the family group?")) return;
    try { await api.delete(`/groups/${activeGroup.id}/members/${userId}`); await loadGroup(activeGroup.id); await loadGroups(); setError(""); }
    catch (e) { setError(errMsg(e)); }
  };
  const transferGroupOwner = async (userId) => {
    if (!activeGroup?.id || !window.confirm("Transfer group ownership to this member? You will no longer be the owner.")) return;
    try { const { data } = await api.post(`/groups/${activeGroup.id}/transfer-owner`, { user_id: userId }); setActiveGroup(data.group); await loadGroups(); setError(""); }
    catch (e) { setError(errMsg(e)); }
  };
  const createGroup = async (e) => {
    e.preventDefault(); setError("");
    try {
      const usernames = groupUsers.split(",").map((v) => v.trim()).filter(Boolean);
      const { data } = await api.post("/groups", { name: groupName.trim(), usernames });
      await loadGroups(); setMode("group"); setActiveGroup(data.group); setMessages([]); setCreating(false); setGroupName(""); setGroupUsers("");
    } catch (e) { setError(errMsg(e)); }
  };

  const reactToMessage = async (message, reaction) => {
    try {
      const endpoint = mode === "group"
        ? `/groups/${activeGroup.id}/messages/${message.id}/reaction`
        : `/messages/message/${message.id}/reaction`;
      await api.post(endpoint, { reaction });
      if (mode === "group") await loadGroup(activeGroup.id); else await loadThread(active);
    } catch (e) { setError(errMsg(e)); }
  };
  const deleteMessage = async (message) => {
    if (!message.is_mine || !window.confirm("Delete this message for everyone?")) return;
    try {
      const endpoint = mode === "group"
        ? `/groups/${activeGroup.id}/messages/${message.id}`
        : `/messages/message/${message.id}`;
      await api.delete(endpoint);
      if (mode === "group") await loadGroup(activeGroup.id); else await loadThread(active);
    } catch (e) { setError(errMsg(e)); }
  };

  const selected = mode === "group" ? activeGroup : person;
  return <div className="page messages-page">
    <h1 className="page-title">Messages</h1><p className="muted sub">Private conversations with your family circle.</p>
    <div className="tabs message-tabs">
      <button className={mode === "direct" ? "on" : ""} onClick={() => { setMode("direct"); setActiveGroup(null); }}>Direct</button>
      <button className={mode === "group" ? "on" : ""} onClick={() => { setMode("group"); setActive(""); setPerson(null); }}>Family groups</button>
      <span className="spacer" />
      {mode === "group" && <button className="btn primary small" onClick={() => setCreating((v) => !v)}>＋ New group</button>}
    </div>
    {creating && <form className="group-create form" onSubmit={createGroup}>
      <h3>Create a family group</h3>
      <label>Group name<input value={groupName} onChange={(e) => setGroupName(e.target.value)} maxLength={80} placeholder="e.g. The Family" required /></label>
      <label>Family usernames<input value={groupUsers} onChange={(e) => setGroupUsers(e.target.value)} placeholder="alice, david (comma separated)" /></label>
      <small className="muted">You can add up to 30 people you follow or who follow you.</small>
      <div className="row"><button className="btn primary" disabled={!groupName.trim()}>Create group</button><button type="button" className="btn ghost" onClick={() => setCreating(false)}>Cancel</button></div>
    </form>}
    <div className="messages-layout">
      <aside className="conversation-list">
        {mode === "direct" ? <>
          <form className="new-conversation" onSubmit={(e) => { e.preventDefault(); if (username.trim()) { setActive(username.trim()); setUsername(""); } }}>
            <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Enter @username (not full name)" aria-label="Username" />
            <button className="btn primary small">Open chat</button>
          </form>
          {conversations.map((c) => <button className={`conversation-item ${active === c.user.username ? "selected" : ""}`} key={c.user.id} onClick={() => setActive(c.user.username)}>
            <Avatar user={c.user} size={42} /><span><b>{c.user.full_name || c.user.username}</b><small>{c.last_message.body || (c.last_message.attachment_type === "image" ? "Photo" : c.last_message.attachment_type === "audio" ? "Voice note" : "")}</small></span>{c.unread_count > 0 && <i>{c.unread_count}</i>}
          </button>)}
          {!conversations.length && <p className="muted pad">No conversations yet. Enter someone’s exact username above, or open their profile and choose Message.</p>}
        </> : <>
          {groups.map((g) => <button className={`conversation-item ${activeGroup?.id === g.id ? "selected" : ""}`} key={g.id} onClick={() => { setActiveGroup(g); loadGroup(g.id); }}>
            <span className="group-avatar">{g.name.slice(0, 1).toUpperCase()}</span><span><b>{g.name}</b><small>{g.last_message?.body || (g.last_message?.attachment_type === "image" ? "Photo" : g.last_message?.attachment_type === "audio" ? "Voice note" : `${g.members.length} members`)}</small></span>
          </button>)}
          {!groups.length && <p className="muted pad">No family groups yet. Create one to bring everyone together.</p>}
        </>}
      </aside>
      <section className="message-thread">
        {selected ? <><header>{mode === "direct" ? <><Avatar user={person} size={38} /><span className="message-contact"><b>{person.full_name || person.username}</b><small className={presence?.is_online ? "presence-online" : "muted"}>{presence?.is_online ? "● Active now" : presence?.last_seen_at ? `Last active ${new Date(presence.last_seen_at).toLocaleString()}` : "Offline"}</small></span></> : <><span className="group-avatar">{activeGroup.name.slice(0, 1).toUpperCase()}</span><span><b>{activeGroup.name}</b><small className="muted">{activeGroup.members.map((m) => m.username).join(", ")}</small></span>{activeGroup.is_admin && <button className="btn ghost small" onClick={() => { setGroupSettingsOpen((v) => !v); setRenamedGroup(activeGroup.name); }}>Group settings</button>}</>}</header>
          {mode === "group" && groupSettingsOpen && activeGroup.is_admin && <div className="group-create form"><h3>Manage {activeGroup.name}</h3><form onSubmit={renameCurrentGroup} className="row"><input value={renamedGroup} onChange={(e) => setRenamedGroup(e.target.value)} maxLength={80} aria-label="Group name"/><button className="btn primary small">Rename</button></form><form onSubmit={addGroupMembers}><label>Add family members<input value={memberUsernames} onChange={(e) => setMemberUsernames(e.target.value)} placeholder="username1, username2"/></label><button className="btn primary small" disabled={!memberUsernames.trim()}>Add members</button></form><div className="group-member-admin">{activeGroup.members.map((m) => <div className="row" key={m.id}><span>@{m.username}{m.id === activeGroup.created_by ? " · Owner" : ""}</span>{m.id !== activeGroup.created_by && <span className="row"><button className="btn ghost small" onClick={() => transferGroupOwner(m.id)}>Make owner</button><button className="btn ghost small" onClick={() => removeGroupMember(m.id)}>Remove</button></span>}</div>)}</div><button className="btn ghost small" onClick={() => setGroupSettingsOpen(false)}>Close settings</button></div>}
          <div className="message-list">{messages.map((m) => <div key={m.id} className={`message-bubble ${m.is_mine ? "mine" : "theirs"}`}>{mode === "group" && !m.is_mine && <b className="message-sender">{m.sender.username}</b>}{m.attachment_url && m.attachment_type === "image" && <img className="message-attachment" src={mediaSrc(m.attachment_url)} alt="Shared in conversation" loading="lazy" />}{m.attachment_url && m.attachment_type === "audio" && <audio className="message-audio" controls preload="metadata" src={mediaSrc(m.attachment_url)}>Your browser does not support audio playback.</audio>}{m.body && <div>{m.body}</div>}{!m.deleted && <div className="message-tools"><span className="message-reactions">{(m.reactions || []).map((r, idx) => <span key={`${r.reaction}-${idx}`} title={`${r.count} reaction(s)`}>{r.reaction}</span>)}</span><span className="message-quick-reactions">{["❤️", "😂", "👍"].map((emoji) => <button type="button" key={emoji} title={`React ${emoji}`} onClick={() => reactToMessage(m, emoji)}>{emoji}</button>)}</span>{m.is_mine && <button type="button" className="message-delete" onClick={() => deleteMessage(m)}>Delete</button>}</div>}<small>{new Date(m.created_at).toLocaleString()}{mode === "direct" && m.is_mine && m.read_at ? " · Read" : ""}</small></div>)}</div>
          {(image || voiceNote) && <div className="message-image-preview"><span>{image?.name || `Voice note${recordSeconds ? ` · ${recordSeconds}s` : ""}`}</span><button type="button" className="btn ghost small" onClick={() => { setImage(null); setVoiceNote(null); }}>Remove</button></div>}
          <form className="message-compose" onSubmit={send}><label className="btn ghost attach-image">Photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { setImage(e.target.files?.[0] || null); setVoiceNote(null); }} /></label><button type="button" className="btn ghost small" disabled={sending || !!image || !!voiceNote} onClick={recording ? stopVoiceRecording : startVoiceRecording}>{recording ? `Stop ${recordSeconds}s` : "Record voice"}</button><input value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} placeholder="Write a message…" /><button className="btn primary" disabled={(!body.trim() && !image && !voiceNote) || sending || recording}>Send</button></form>
        </> : <div className="empty"><h3>Your conversations</h3><p className="muted">Choose a conversation or create a family group.</p></div>}
      </section>
    </div>
    {error && <p className="error">{error}</p>}
  </div>;
}
