import { useState } from "react";
import api, { errMsg } from "../services/api.js";
import { useToast } from "./Toast.jsx";

/** Follow / Following / Requested button. `user.follow_status` is none | following | requested */
export default function FollowButton({ user, onChange, variant = "solid" }) {
  const [status, setStatus] = useState(user.follow_status);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res =
        status === "none"
          ? await api.post(`/users/${user.username}/follow`)
          : await api.delete(`/users/${user.username}/follow`);
      setStatus(res.data.follow_status);
      onChange?.(res.data.follow_status);
    } catch (e) {
      toast(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const label = status === "following" ? "Following" : status === "requested" ? "Requested" : "Follow";
  const cls = status === "none" ? (variant === "text" ? "follow-text" : "btn primary small") : "btn ghost small";
  return (
    <button className={cls} onClick={toggle} disabled={busy}>
      {label}
    </button>
  );
}
