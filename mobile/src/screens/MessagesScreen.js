import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { SafeAreaView } from "react-native-safe-area-context";
import api, { errMsg, fileFromAsset, multipart } from "../api";
import { API_URL } from "../config";
import { colors } from "../theme";
import { Avatar, Button, Empty, ErrorText, styles } from "../components/ui";

export default function MessagesScreen({ route, navigation }) {
  const [tab, setTab] = useState("direct");
  const [conversations, setConversations] = useState([]);
  const [groups, setGroups] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState(null);
  const [username, setUsername] = useState(route?.params?.username || "");
  const [groupName, setGroupName] = useState("");
  const [groupMembers, setGroupMembers] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const loadLists = useCallback(async () => {
    try {
      const [direct, family] = await Promise.all([api.get("/messages/conversations"), api.get("/groups")]);
      setConversations(direct.data.conversations || []);
      setGroups(family.data.groups || []);
    } catch (e) { setError(errMsg(e)); }
  }, []);

  const loadThread = useCallback(async (target = selected, kind = tab) => {
    if (!target) return;
    try {
      const path = kind === "group" ? `/groups/${target.id}` : `/messages/${encodeURIComponent(target.username)}`;
      const { data } = await api.get(path);
      setMessages(data.messages || []);
      if (kind === "direct") setSelected(data.user);
      else setSelected(data.group);
      setError("");
    } catch (e) { setError(errMsg(e)); }
  }, [selected, tab]);

  useEffect(() => { loadLists(); const timer = setInterval(loadLists, 12000); return () => clearInterval(timer); }, [loadLists]);
  useEffect(() => {
    if (route?.params?.username) {
      setTab("direct");
      setSelected({ username: route.params.username });
      api.get(`/messages/${encodeURIComponent(route.params.username)}`).then(({ data }) => { setSelected(data.user); setMessages(data.messages || []); }).catch((e) => setError(errMsg(e)));
    }
  }, [route?.params?.username]);
  useEffect(() => {
    if (!selected) return undefined;
    loadThread(selected, tab);
    const timer = setInterval(() => { loadThread(selected, tab); loadLists(); }, 5000);
    return () => clearInterval(timer);
  }, [selected?.id, selected?.username, tab]);

  const openDirect = async (name) => {
    const clean = name.trim().replace(/^@/, "");
    if (!clean) return;
    setTab("direct"); setError("");
    try {
      const { data } = await api.get(`/messages/${encodeURIComponent(clean)}`);
      setSelected(data.user); setMessages(data.messages || []); setUsername("");
    } catch (e) { setError(errMsg(e)); }
  };

  const chooseAttachment = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { setError("Allow photo-library access to attach an image."); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, quality: 0.82 });
    if (!result.canceled && result.assets?.[0]) setAttachment(result.assets[0]);
  };

  const send = async () => {
    const body = draft.trim();
    if ((!body && !attachment) || !selected || busy) return;
    setBusy(true); setError("");
    try {
      const path = tab === "group" ? `/groups/${selected.id}/messages` : `/messages/${encodeURIComponent(selected.username)}`;
      let payload = { body };
      let config;
      if (attachment) {
        payload = new FormData();
        payload.append("body", body);
        payload.append("image", fileFromAsset(attachment));
        config = multipart;
      }
      const { data } = await api.post(path, payload, config);
      setMessages((current) => [...current, data.message]); setDraft(""); setAttachment(null); loadLists();
    } catch (e) { setError(errMsg(e)); }
    finally { setBusy(false); }
  };

  const createGroup = async () => {
    if (!groupName.trim()) return;
    setBusy(true); setError("");
    try {
      const usernames = groupMembers.split(",").map((v) => v.trim().replace(/^@/, "")).filter(Boolean);
      const { data } = await api.post("/groups", { name: groupName.trim(), usernames });
      setTab("group"); setSelected(data.group); setMessages([]); setShowNew(false); setGroupName(""); setGroupMembers(""); loadLists();
    } catch (e) { setError(errMsg(e)); }
    finally { setBusy(false); }
  };

  const selectGroup = async (group) => { setTab("group"); setSelected(group); await loadThread(group, "group"); };
  const selectConversation = async (person) => { setTab("direct"); setSelected(person); await loadThread(person, "direct"); };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, flexDirection: "row", alignItems: "center" }}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={{ paddingRight: 12 }}><Ionicons name="arrow-back" size={23} color={colors.ink} /></Pressable>
        <View style={{ flex: 1 }}><Text style={styles.title}>Messages</Text><Text style={styles.muted}>Your family conversations</Text></View>
        <Pressable onPress={() => setShowNew(true)} style={{ padding: 9, borderRadius: 12, backgroundColor: colors.sage }}><Ionicons name="people-outline" size={22} color={colors.green} /></Pressable>
      </View>
      <View style={{ flexDirection: "row", marginHorizontal: 16, marginBottom: 12, backgroundColor: colors.sage, borderRadius: 12, padding: 4 }}>
        {[ ["direct", "Direct"], ["group", "Family groups"] ].map(([key, label]) => <Pressable key={key} onPress={() => { setTab(key); setSelected(null); setMessages([]); }} style={{ flex: 1, padding: 10, borderRadius: 9, backgroundColor: tab === key ? colors.card : "transparent", alignItems: "center" }}><Text style={{ color: tab === key ? colors.ink : colors.muted, fontWeight: "600" }}>{label}</Text></Pressable>)}
      </View>
      <ErrorText>{error}</ErrorText>
      {!selected ? <View style={{ flex: 1 }}>
        {tab === "direct" && <View style={{ flexDirection: "row", paddingHorizontal: 16, gap: 8, marginBottom: 10 }}><TextInput value={username} onChangeText={setUsername} placeholder="Start a conversation by username" autoCapitalize="none" style={[styles.input, { flex: 1 }]} /><Button small title="Open" onPress={() => openDirect(username)} /></View>}
        <FlatList data={tab === "direct" ? conversations : groups} keyExtractor={(item) => String(tab === "direct" ? item.user.id : item.id)} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }} ListEmptyComponent={<Empty title="No conversations yet" text={tab === "direct" ? "Open a conversation with a family member." : "Create a family group to start chatting."} />} renderItem={({ item }) => {
          const person = tab === "direct" ? item.user : null;
          const title = tab === "direct" ? (person.full_name || person.username) : item.name;
          const preview = item.last_message?.body || (item.last_message?.attachment_type === "image" ? "Photo" : item.last_message?.attachment_type === "audio" ? "Voice note" : "");
          return <Pressable onPress={() => tab === "direct" ? selectConversation(person) : selectGroup(item)} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 13, borderBottomWidth: 1, borderColor: colors.line, gap: 12 }}>
            {person ? <Avatar user={person} size={50} /> : <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: colors.sage, alignItems: "center", justifyContent: "center" }}><Ionicons name="people" size={22} color={colors.green} /></View>}
            <View style={{ flex: 1 }}><Text style={{ color: colors.ink, fontWeight: "700" }}>{title}</Text><Text numberOfLines={1} style={styles.muted}>{preview || (tab === "group" ? `${item.members?.length || 0} members` : "Start a conversation")}</Text></View>
            {tab === "direct" && item.unread_count > 0 && <View style={{ backgroundColor: colors.green, borderRadius: 12, minWidth: 22, paddingHorizontal: 6, paddingVertical: 3, alignItems: "center" }}><Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>{item.unread_count}</Text></View>}
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>;
        }} />
      </View> : <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.line, gap: 10 }}>
          <Pressable onPress={() => { setSelected(null); setMessages([]); }}><Ionicons name="arrow-back" size={22} color={colors.ink} /></Pressable>
          {tab === "direct" ? <Avatar user={selected} size={38} /> : <Ionicons name="people-circle-outline" size={38} color={colors.green} />}
          <View style={{ flex: 1 }}><Text style={{ color: colors.ink, fontWeight: "700" }}>{selected.full_name || selected.name || selected.username}</Text><Text style={styles.muted}>{tab === "group" ? `${selected.members?.length || 0} family members` : `@${selected.username}`}</Text></View>
        </View>
        <FlatList data={messages} keyExtractor={(m) => String(m.id)} contentContainerStyle={{ padding: 16, gap: 9, flexGrow: 1, justifyContent: "flex-end" }} renderItem={({ item }) => <View style={{ alignSelf: item.is_mine ? "flex-end" : "flex-start", maxWidth: "84%", backgroundColor: item.is_mine ? colors.green : colors.card, borderWidth: item.is_mine ? 0 : 1, borderColor: colors.line, paddingHorizontal: 13, paddingVertical: 10, borderRadius: 16 }}>
          {tab === "group" && !item.is_mine && <Text style={{ color: colors.green, fontWeight: "700", fontSize: 11, marginBottom: 3 }}>{item.sender?.full_name || item.sender?.username}</Text>}
          {item.attachment_url && item.attachment_type === "image" && <Image source={{ uri: item.attachment_url.startsWith("http") ? item.attachment_url : `${API_URL.replace(/\/api\/?$/, "")}${item.attachment_url}` }} resizeMode="cover" style={{ width: 220, height: 180, borderRadius: 11, marginBottom: item.body ? 7 : 0 }} />}
          {item.attachment_url && item.attachment_type === "audio" && <Pressable onPress={() => Linking.openURL(item.attachment_url.startsWith("http") ? item.attachment_url : `${API_URL.replace(/\/api\/?$/, "")}${item.attachment_url}`).catch(() => {})} style={{ flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 7 }}><Ionicons name="play-circle" size={30} color={item.is_mine ? "#fff" : colors.green} /><Text style={{ color: item.is_mine ? "#fff" : colors.ink, fontWeight: "600" }}>Play voice note</Text></Pressable>}
          {!!item.body && <Text style={{ color: item.is_mine ? "#fff" : colors.ink, fontSize: 15 }}>{item.body}</Text>}
          <Text style={{ color: item.is_mine ? "#dbe9df" : colors.muted, fontSize: 10, marginTop: 5, textAlign: "right" }}>{item.created_at ? new Date(item.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : ""}</Text>
        </View>} ListEmptyComponent={<Empty title="Say hello" text="Your messages will appear here." />} />
        {attachment && <View style={{ paddingHorizontal: 12, paddingTop: 8, flexDirection: "row", alignItems: "center", gap: 10 }}><Image source={{ uri: attachment.uri }} style={{ width: 58, height: 58, borderRadius: 9 }} /><Text style={[styles.muted, { flex: 1 }]}>Image ready to send</Text><Pressable onPress={() => setAttachment(null)}><Ionicons name="close-circle" size={23} color={colors.muted} /></Pressable></View>}
        <View style={{ flexDirection: "row", gap: 8, padding: 12, borderTopWidth: 1, borderColor: colors.line, backgroundColor: colors.card, alignItems: "flex-end" }}>
          <Pressable onPress={chooseAttachment} disabled={busy} style={{ width: 44, height: 46, borderRadius: 14, backgroundColor: colors.sage, alignItems: "center", justifyContent: "center" }}><Ionicons name="image-outline" size={21} color={colors.green} /></Pressable>
          <TextInput value={draft} onChangeText={setDraft} placeholder="Write a message…" multiline maxLength={2000} style={[styles.input, { flex: 1, maxHeight: 110, paddingTop: 11 }]} />
          <Pressable disabled={(!draft.trim() && !attachment) || busy} onPress={send} style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: colors.green, alignItems: "center", justifyContent: "center", opacity: (!draft.trim() && !attachment) || busy ? 0.45 : 1 }}><Ionicons name="send" size={19} color="#fff" /></Pressable>
        </View>
      </KeyboardAvoidingView>}
      <Modal visible={showNew} transparent animationType="fade" onRequestClose={() => setShowNew(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "center", padding: 22 }}>
          <View style={{ backgroundColor: colors.card, borderRadius: 20, padding: 18 }}>
            <Text style={{ color: colors.ink, fontSize: 20, fontWeight: "700", marginBottom: 6 }}>Create a family group</Text>
            <Text style={[styles.muted, { marginBottom: 16 }]}>Add people you follow or who follow you.</Text>
            <TextInput value={groupName} onChangeText={setGroupName} placeholder="Group name" maxLength={80} style={[styles.input, { marginBottom: 10 }]} />
            <TextInput value={groupMembers} onChangeText={setGroupMembers} placeholder="Usernames, separated by commas" autoCapitalize="none" style={[styles.input, { marginBottom: 14 }]} />
            <View style={{ flexDirection: "row", gap: 8 }}><Button title="Create group" onPress={createGroup} loading={busy} disabled={!groupName.trim()} style={{ flex: 1 }} /><Button title="Cancel" variant="ghost" onPress={() => setShowNew(false)} style={{ flex: 1 }} /></View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
