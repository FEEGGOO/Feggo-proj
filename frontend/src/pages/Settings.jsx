import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { errMsg } from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import Avatar from "../components/Avatar.jsx";
import { useToast } from "../components/Toast.jsx";

export default function Settings() {
  const { user, setUser, forgetSession } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const fileRef = useRef(null);

  const [form, setForm] = useState({
    full_name: user.full_name || "",
    username: user.username,
    bio: user.bio || "",
    is_private: !!user.is_private,
  });
  const [picture, setPicture] = useState(null);
  const [preview, setPreview] = useState(null);
  const [removePic, setRemovePic] = useState(false);
  const [profileError, setProfileError] = useState("");

  const [acct, setAcct] = useState({ email: user.email || "", current_password: "", new_password: "" });
  const [acctError, setAcctError] = useState("");
  const [dangerPassword, setDangerPassword] = useState("");
  const [dangerError, setDangerError] = useState("");

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileError("");
    const body = new FormData();
    Object.entries(form).forEach(([k, v]) => body.append(k, v));
    if (picture) body.append("profile_picture", picture);
    if (removePic) body.append("remove_picture", "true");
    try {
      const { data } = await api.put("/users/profile", body);
      setUser(data.user);
      setPicture(null);
      setPreview(null);
      setRemovePic(false);
      toast("Profile saved");
    } catch (err) {
      setProfileError(errMsg(err));
    }
  };

  const pickPicture = (file) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return setProfileError("Use a JPG, PNG or WebP image.");
    if (file.size > 8 * 1024 * 1024) return setProfileError("Image must be smaller than 8 MB.");
    setProfileError("");
    setPicture(file);
    setRemovePic(false);
    setPreview(URL.createObjectURL(file));
  };

  const saveAccount = async (e) => {
    e.preventDefault();
    setAcctError("");
    try {
      const { data } = await api.put("/auth/account", acct);
      setUser(data.user);
      setAcct({ ...acct, current_password: "", new_password: "", email: data.user.email });
      toast("Account updated");
    } catch (err) {
      setAcctError(errMsg(err));
    }
  };

  const resend = async () => {
    try {
      const { data } = await api.post("/auth/resend-verification");
      toast(data.message);
    } catch (err) {
      toast(errMsg(err));
    }
  };

  const danger = async (kind) => {
    setDangerError("");
    const text =
      kind === "delete"
        ? "This permanently deletes your account, photos, comments and followers. This cannot be undone. Continue?"
        : "Deactivate your account? You can bring it back any time by logging in again.";
    if (!window.confirm(text)) return;
    try {
      if (kind === "delete") await api.delete("/auth/account", { data: { password: dangerPassword } });
      else await api.post("/auth/deactivate", { password: dangerPassword });
      forgetSession();
      navigate("/login");
    } catch (err) {
      setDangerError(errMsg(err));
    }
  };

  const shownUser = removePic ? { ...user, profile_picture: null } : preview ? { ...user, profile_picture: preview } : user;

  return (
    <div className="page">
      <h1 className="page-title">Settings</h1>

      <form className="panel form" onSubmit={saveProfile}>
        <h3>Edit profile</h3>
        <div className="avatar-edit">
          <Avatar user={shownUser} size={84} />
          <div className="col">
            <button type="button" className="btn ghost small" onClick={() => fileRef.current.click()}>
              Change photo
            </button>
            {(user.profile_picture || preview) && (
              <button
                type="button"
                className="linklike"
                onClick={() => {
                  setRemovePic(true);
                  setPicture(null);
                  setPreview(null);
                }}
              >
                Remove photo
              </button>
            )}
            <input ref={fileRef} type="file" accept=".jpg,.jpeg,.png,.webp" hidden onChange={(e) => pickPicture(e.target.files[0])} />
          </div>
        </div>
        <label>
          Full name
          <input value={form.full_name} maxLength={80} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
        </label>
        <label>
          Username
          <input value={form.username} maxLength={30} onChange={(e) => setForm({ ...form, username: e.target.value })} />
        </label>
        <label>
          Bio
          <textarea rows={3} maxLength={300} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
        </label>
        <label className="check">
          <input type="checkbox" checked={form.is_private} onChange={(e) => setForm({ ...form, is_private: e.target.checked })} />
          <span>
            <b>Private account</b>
            <small>Only people you approve can see your posts and followers.</small>
          </span>
        </label>
        {profileError && <p className="error">{profileError}</p>}
        <button className="btn primary">Save profile</button>
      </form>

      <form className="panel form" onSubmit={saveAccount}>
        <h3>Account</h3>
        {!user.is_verified && (
          <p className="notice">
            Your email is not verified yet.{" "}
            <button type="button" className="linklike" onClick={resend}>
              Resend verification email
            </button>
          </p>
        )}
        <label>
          Email
          <input type="email" value={acct.email} onChange={(e) => setAcct({ ...acct, email: e.target.value })} />
        </label>
        <label>
          New password (leave empty to keep the current one)
          <input type="password" minLength={8} value={acct.new_password} onChange={(e) => setAcct({ ...acct, new_password: e.target.value })} />
        </label>
        <label>
          Current password (required to save)
          <input type="password" required value={acct.current_password} onChange={(e) => setAcct({ ...acct, current_password: e.target.value })} />
        </label>
        {acctError && <p className="error">{acctError}</p>}
        <button className="btn primary">Update account</button>
      </form>

      <div className="panel form danger-zone">
        <h3>Deactivate or delete</h3>
        <label>
          Enter your password to confirm
          <input type="password" value={dangerPassword} onChange={(e) => setDangerPassword(e.target.value)} />
        </label>
        {dangerError && <p className="error">{dangerError}</p>}
        <div className="row">
          <button className="btn ghost" onClick={() => danger("deactivate")} disabled={!dangerPassword}>
            Deactivate account
          </button>
          <button className="btn danger" onClick={() => danger("delete")} disabled={!dangerPassword}>
            Delete account forever
          </button>
        </div>
      </div>
    </div>
  );
}
