import React, { useState } from "react";
import { Alert, ScrollView, Switch, Text, View, Pressable } from "react-native";
import * as ImagePicker from "expo-image-picker";
import api, { errMsg, fileFromAsset, multipart } from "../api";
import { useAuth } from "../AuthContext";
import { colors } from "../theme";
import { Avatar, Button, ErrorText, Field, styles } from "../components/ui";

const Panel = ({ title, children }) => (
  <View style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 16, marginBottom: 16 }}>
    <Text style={{ fontSize: 18, fontWeight: "600", color: colors.ink, marginBottom: 12 }}>{title}</Text>
    {children}
  </View>
);

export default function SettingsScreen({ navigation }) {
  const { user, setUser, logout, forgetSession } = useAuth();
  const [form, setForm] = useState({ full_name: user.full_name || "", username: user.username, bio: user.bio || "" });
  const [isPrivate, setIsPrivate] = useState(!!user.is_private);
  const [photo, setPhoto] = useState(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [pErr, setPErr] = useState("");
  const [acct, setAcct] = useState({ email: user.email || "", new_password: "", current_password: "" });
  const [aErr, setAErr] = useState("");
  const [dangerPw, setDangerPw] = useState("");
  const [dErr, setDErr] = useState("");

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert("Permission needed", "Allow photo access in your phone settings.");
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (!res.canceled) {
      setPhoto(res.assets[0]);
      setRemovePhoto(false);
    }
  };

  const saveProfile = async () => {
    setPErr("");
    const body = new FormData();
    body.append("full_name", form.full_name);
    body.append("username", form.username);
    body.append("bio", form.bio);
    body.append("is_private", String(isPrivate));
    if (photo) body.append("profile_picture", fileFromAsset(photo));
    if (removePhoto) body.append("remove_picture", "true");
    try {
      const { data } = await api.put("/users/profile", body, multipart);
      setUser(data.user);
      setPhoto(null);
      setRemovePhoto(false);
      Alert.alert("Saved", "Your profile was updated.");
    } catch (e) {
      setPErr(errMsg(e));
    }
  };

  const saveAccount = async () => {
    setAErr("");
    try {
      const { data } = await api.put("/auth/account", acct);
      setUser(data.user);
      setAcct({ ...acct, new_password: "", current_password: "" });
      Alert.alert("Saved", "Your account was updated.");
    } catch (e) {
      setAErr(errMsg(e));
    }
  };

  const danger = (kind) =>
    Alert.alert(kind === "delete" ? "Delete account forever?" : "Deactivate account?", kind === "delete" ? "All your photos, comments and followers will be erased. This cannot be undone." : "You can bring it back any time by logging in again.", [
      { text: "Cancel", style: "cancel" },
      {
        text: kind === "delete" ? "Delete" : "Deactivate",
        style: "destructive",
        onPress: async () => {
          try {
            if (kind === "delete") await api.delete("/auth/account", { data: { password: dangerPw } });
            else await api.post("/auth/deactivate", { password: dangerPw });
            await forgetSession();
          } catch (e) {
            setDErr(errMsg(e));
          }
        },
      },
    ]);

  const shown = removePhoto ? { ...user, profile_picture: null } : photo ? { ...user, profile_picture: photo.uri } : user;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Panel title="Edit profile">
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 14 }}>
          <Avatar user={shown} size={80} />
          <View style={{ gap: 8 }}>
            <Button small variant="ghost" title="Change photo" onPress={pickPhoto} />
            {(user.profile_picture || photo) && (
              <Pressable
                onPress={() => {
                  setRemovePhoto(true);
                  setPhoto(null);
                }}
              >
                <Text style={{ color: colors.green }}>Remove photo</Text>
              </Pressable>
            )}
          </View>
        </View>
        <Field label="Full name" value={form.full_name} onChangeText={(v) => setForm({ ...form, full_name: v })} autoCapitalize="words" />
        <Field label="Username" value={form.username} onChangeText={(v) => setForm({ ...form, username: v })} autoCorrect={false} />
        <Field label="Bio" value={form.bio} onChangeText={(v) => setForm({ ...form, bio: v })} multiline maxLength={300} autoCapitalize="sentences" />
        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 14, gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "600", color: colors.ink }}>Private account</Text>
            <Text style={styles.muted}>Only people you approve can see your posts.</Text>
          </View>
          <Switch value={isPrivate} onValueChange={setIsPrivate} trackColor={{ true: colors.green }} />
        </View>
        <ErrorText>{pErr}</ErrorText>
        <Button title="Save profile" onPress={saveProfile} />
      </Panel>

      <Panel title="Account">
        {!user.is_verified && (
          <Pressable
            onPress={async () => {
              try {
                const { data } = await api.post("/auth/resend-verification");
                Alert.alert("Sent", data.message);
              } catch (e) {
                Alert.alert("Oops", errMsg(e));
              }
            }}
          >
            <Text style={{ color: colors.green, marginBottom: 12 }}>Your email is not verified. Tap to resend the verification email.</Text>
          </Pressable>
        )}
        <Field label="Email" value={acct.email} onChangeText={(v) => setAcct({ ...acct, email: v })} keyboardType="email-address" />
        <Field label="New password (optional)" value={acct.new_password} onChangeText={(v) => setAcct({ ...acct, new_password: v })} secureTextEntry />
        <Field label="Current password (required)" value={acct.current_password} onChangeText={(v) => setAcct({ ...acct, current_password: v })} secureTextEntry />
        <ErrorText>{aErr}</ErrorText>
        <Button title="Update account" onPress={saveAccount} disabled={!acct.current_password} />
      </Panel>

      <Panel title="Deactivate or delete">
        <Field label="Enter your password to confirm" value={dangerPw} onChangeText={setDangerPw} secureTextEntry />
        <ErrorText>{dErr}</ErrorText>
        <View style={{ gap: 10 }}>
          <Button variant="ghost" title="Deactivate account" onPress={() => danger("deactivate")} disabled={!dangerPw} />
          <Button variant="danger" title="Delete account forever" onPress={() => danger("delete")} disabled={!dangerPw} />
        </View>
      </Panel>

      <Button variant="ghost" title="Log out" onPress={logout} style={{ marginBottom: 40 }} />
    </ScrollView>
  );
}
