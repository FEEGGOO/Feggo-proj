import React, { useState } from "react";
import { Alert } from "react-native";
import api, { errMsg } from "../api";
import { Button } from "./ui";

export default function FollowButton({ user, onChange, small = true }) {
  const [status, setStatus] = useState(user.follow_status);
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    setBusy(true);
    try {
      const res = status === "none" ? await api.post(`/users/${user.username}/follow`) : await api.delete(`/users/${user.username}/follow`);
      setStatus(res.data.follow_status);
      onChange?.(res.data.follow_status);
    } catch (e) {
      Alert.alert("Oops", errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const title = status === "following" ? "Following" : status === "requested" ? "Requested" : "Follow";
  return <Button title={title} small={small} variant={status === "none" ? "primary" : "ghost"} onPress={toggle} loading={busy} />;
}
