import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Image, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { SafeAreaView } from "react-native-safe-area-context";
import api, { errMsg, fileFromAsset, multipart } from "../api";
import { useAuth } from "../AuthContext";
import { colors } from "../theme";
import { Avatar, Button, Empty, ErrorText, styles } from "../components/ui";

export default function StoriesScreen({ navigation }) {
  const { user } = useAuth();
  const [groups, setGroups] = useState([]);
  const [activeGroup, setActiveGroup] = useState(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [caption, setCaption] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [replyText, setReplyText] = useState("");
  const [replyBusy, setReplyBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/stories");
      setGroups(data.users || []);
      setError("");
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const stories = activeGroup?.stories || [];
  const current = stories[activeIndex];

  const chooseStory = async () => {
    setError("");
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { setError("Allow photo-library access to share a story."); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, quality: 0.85 });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    const body = new FormData();
    body.append("image", fileFromAsset(asset));
    body.append("caption", caption.trim());
    setBusy(true);
    try {
      await api.post("/stories", body, multipart);
      setCaption("");
      await load();
      Alert.alert("Story shared", "Your photo will be available to your family for 24 hours.");
    } catch (e) { setError(errMsg(e)); }
    finally { setBusy(false); }
  };

  const openGroup = async (group) => {
    setActiveGroup(group);
    setActiveIndex(0);
    const first = group.stories?.[0];
    if (first) api.post(`/stories/${first.id}/view`).catch(() => {});
  };

  const move = (direction) => {
    if (!activeGroup) return;
    const next = activeIndex + direction;
    if (next < 0) return;
    if (next >= stories.length) {
      const groupIndex = groups.findIndex((g) => String(g.user.id) === String(activeGroup.user.id));
      const nextGroup = groups[groupIndex + 1];
      if (nextGroup) { openGroup(nextGroup); return; }
      setActiveGroup(null);
      return;
    }
    setActiveIndex(next);
    const story = stories[next];
    api.post(`/stories/${story.id}/view`).catch(() => {});
  };

  const reactCurrent = async (reaction) => {
    if (!current) return;
    try {
      const { data } = await api.post(`/stories/${current.id}/reaction`, { reaction });
      setActiveGroup((group) => ({ ...group, stories: group.stories.map((story) => story.id === current.id ? { ...story, my_reaction: data.my_reaction, reactions_count: data.reactions_count } : story) }));
    } catch (e) { setError(errMsg(e)); }
  };

  const sendReply = async () => {
    if (!current || !replyText.trim()) return;
    setReplyBusy(true);
    try { await api.post(`/stories/${current.id}/replies`, { body: replyText.trim() }); setReplyText(""); Alert.alert("Reply sent", "Your reply was sent to the story owner."); }
    catch (e) { setError(errMsg(e)); }
    finally { setReplyBusy(false); }
  };

  const removeCurrent = () => {
    if (!current?.is_mine) return;
    Alert.alert("Delete story?", "This story will be removed for everyone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => {
        try {
          await api.delete(`/stories/${current.id}`);
          await load();
          setActiveGroup(null);
        } catch (e) { setError(errMsg(e)); }
      } },
    ]);
  };

  if (activeGroup && current) return (
    <View style={{ flex: 1, backgroundColor: "#101410" }}>
      <Image source={{ uri: current.media_url }} resizeMode="contain" style={{ width: "100%", height: "100%", position: "absolute" }} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", gap: 4, paddingHorizontal: 10, paddingTop: 8 }}>
          {stories.map((story, index) => <View key={story.id} style={{ height: 3, flex: 1, borderRadius: 3, backgroundColor: index <= activeIndex ? "#fff" : "rgba(255,255,255,0.35)" }} />)}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", padding: 14, gap: 9 }}>
          <Avatar user={activeGroup.user} size={36} />
          <View style={{ flex: 1 }}><Text style={{ color: "#fff", fontWeight: "700" }}>{activeGroup.user.full_name || activeGroup.user.username}</Text><Text style={{ color: "#e4e8e2", fontSize: 11 }}>{current.created_at ? new Date(current.created_at).toLocaleString() : ""}</Text></View>
          {current.is_mine && <Pressable onPress={removeCurrent} hitSlop={12}><Ionicons name="trash-outline" size={22} color="#fff" /></Pressable>}
          <Pressable onPress={() => setActiveGroup(null)} hitSlop={12}><Ionicons name="close" size={27} color="#fff" /></Pressable>
        </View>
        <View style={{ flex: 1, flexDirection: "row" }}>
          <Pressable style={{ flex: 1 }} onPress={() => move(-1)} />
          <Pressable style={{ flex: 1 }} onPress={() => move(1)} />
        </View>
        {!!current.caption && <Text style={{ color: "#fff", textAlign: "center", padding: 18, fontSize: 16, textShadowColor: "#000", textShadowRadius: 5 }}>{current.caption}</Text>}
        <View style={{ paddingHorizontal: 14, paddingBottom: 16, gap: 10 }}>
          {!current.is_mine && <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
            {["❤️", "😂", "😮", "😢", "👏", "🔥"].map((emoji) => <Pressable key={emoji} onPress={() => reactCurrent(emoji)} style={{ padding: 8, borderRadius: 18, backgroundColor: current.my_reaction === emoji ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.25)" }}><Text style={{ fontSize: 22 }}>{emoji}</Text></Pressable>)}
          </View>}
          {!current.is_mine && <View style={{ flexDirection: "row", gap: 8 }}><TextInput value={replyText} onChangeText={setReplyText} placeholder="Reply to story…" placeholderTextColor="#ddd" maxLength={500} style={{ flex: 1, color: "#fff", borderWidth: 1, borderColor: "rgba(255,255,255,0.5)", borderRadius: 22, paddingHorizontal: 14, paddingVertical: 9 }} /><Pressable disabled={!replyText.trim() || replyBusy} onPress={sendReply} style={{ paddingHorizontal: 14, justifyContent: "center", borderRadius: 22, backgroundColor: colors.green, opacity: !replyText.trim() || replyBusy ? 0.5 : 1 }}><Text style={{ color: "#fff", fontWeight: "700" }}>Send</Text></Pressable></View>}
        </View>
      </SafeAreaView>
    </View>
  );

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 14, flexDirection: "row", alignItems: "center" }}>
        <Pressable onPress={() => navigation.goBack()} style={{ paddingRight: 12 }}><Ionicons name="arrow-back" size={23} color={colors.ink} /></Pressable>
        <View style={{ flex: 1 }}><Text style={styles.title}>Stories</Text><Text style={styles.muted}>Moments from your family · 24 hours</Text></View>
        <Pressable onPress={load}><Ionicons name="refresh" size={22} color={colors.green} /></Pressable>
      </View>
      <View style={{ paddingHorizontal: 16, paddingBottom: 14 }}>
        <TextInput value={caption} onChangeText={setCaption} placeholder="Add a caption (optional)" maxLength={300} style={styles.input} />
        <Button title={busy ? "Sharing…" : "Share a photo story"} onPress={chooseStory} loading={busy} style={{ marginTop: 9 }} />
      </View>
      <ErrorText>{error}</ErrorText>
      {loading ? <ActivityIndicator color={colors.green} style={{ marginTop: 30 }} /> : <FlatList
        data={groups}
        keyExtractor={(item) => String(item.user.id)}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}
        ListEmptyComponent={<Empty title="No stories yet" text="Share a photo to start a 24-hour family story." />}
        renderItem={({ item }) => (
          <Pressable onPress={() => openGroup(item)} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.line, gap: 12 }}>
            <Avatar user={item.user} size={54} ring />
            <View style={{ flex: 1 }}><Text style={{ color: colors.ink, fontWeight: "700" }}>{String(item.user.id) === String(user.id) ? "Your story" : (item.user.full_name || item.user.username)}</Text><Text style={styles.muted}>{item.stories.length} {item.stories.length === 1 ? "story" : "stories"}</Text></View>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
        )}
      />}
    </SafeAreaView>
  );
}
