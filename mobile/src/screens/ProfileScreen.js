import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Image, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import api, { errMsg } from "../api";
import { useAuth } from "../AuthContext";
import { colors } from "../theme";
import { Avatar, Button, Empty, ErrorText, styles } from "../components/ui";
import FollowButton from "../components/FollowButton";
import { PhotoGrid } from "./GridScreens";

/** Used for BOTH "my profile" (tab) and other people's profiles (route.params.username) */
export default function ProfileScreen({ route, navigation }) {
  const { user: me } = useAuth();
  const username = route?.params?.username || me.username;
  const isTab = !route?.params?.username;
  const [profile, setProfile] = useState(null);
  const [tab, setTab] = useState("posts");
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [priv, setPriv] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const blockProfile = () => {
    Alert.alert("Block account?", `@${profile.username} will no longer be able to find your profile or contact you directly.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Block", style: "destructive", onPress: async () => {
        try {
          await api.post(`/users/${profile.username}/block`);
          navigation.navigate("Tabs", { screen: "Home" });
        } catch (e) { Alert.alert("Couldn't block account", errMsg(e)); }
      } },
    ]);
  };

  const reportProfile = () => {
    const submit = async (reason) => {
      try {
        await api.post(`/users/${profile.username}/report`, { reason });
        Alert.alert("Report submitted", "Thank you for helping keep FEGGO PROJ safe.");
      } catch (e) { Alert.alert("Couldn't submit report", errMsg(e)); }
    };
    // Keep to three native alert actions for Android compatibility.
    Alert.alert("Report account", "Choose the closest reason. Select Other for any issue not listed.", [
      { text: "Spam", onPress: () => submit("spam") },
      { text: "Harassment", onPress: () => submit("harassment") },
      { text: "Other", onPress: () => submit("other") },
    ]);
  };

  const loadProfile = useCallback(() => {
    api.get(`/users/${username}`).then((r) => setProfile(r.data.user)).catch((e) => setError(errMsg(e)));
  }, [username]);

  const loadPosts = useCallback(
    async (p = 1) => {
      try {
        const { data } = await api.get(`/users/${username}/${tab}`, { params: { page: p, per_page: 18 } });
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

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile])
  );
  useEffect(() => {
    setLoading(true);
    loadPosts(1);
  }, [loadPosts]);

  if (error) return <Text style={{ color: colors.danger, padding: 20 }}>{error}</Text>;
  if (!profile) return <ActivityIndicator color={colors.green} style={{ margin: 40 }} />;

  const header = (
    <View style={{ padding: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 20 }}>
        <Avatar user={profile} size={88} ring />
        <View style={{ flex: 1, flexDirection: "row", justifyContent: "space-around" }}>
          {[
            ["Posts", profile.posts_count, null],
            ["Followers", profile.followers_count, "followers"],
            ["Following", profile.following_count, "following"],
          ].map(([label, n, list]) => (
            <Pressable key={label} disabled={!list} onPress={() => navigation.push("UserList", { username: profile.username, list })} style={{ alignItems: "center" }}>
              <Text style={{ fontWeight: "700", fontSize: 18, color: colors.ink }}>{n}</Text>
              <Text style={styles.muted}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12 }}>
        <Text style={{ fontWeight: "700", fontSize: 16, color: colors.ink }}>{profile.full_name || profile.username}</Text>
        {profile.is_private && <Ionicons name="lock-closed" size={14} color={colors.muted} />}
      </View>
      <Text style={styles.muted}>@{profile.username}{profile.follows_you ? " · Follows you" : ""}</Text>
      {!!profile.bio && <Text style={{ marginTop: 6, color: colors.ink }}>{profile.bio}</Text>}
      <View style={{ marginTop: 14, flexDirection: "row", gap: 10 }}>
        {profile.is_me ? (
          <Button title="Edit profile" variant="ghost" small style={{ flex: 1 }} onPress={() => navigation.navigate("Settings")} />
        ) : (
          <>
            <View style={{ flex: 1 }}><FollowButton user={profile} onChange={loadProfile} small={false} /></View>
            <Button title="Message" variant="ghost" small onPress={() => navigation.navigate("Messages", { username: profile.username })} style={{ flex: 1 }} />
            <Button title="Report" variant="ghost" small onPress={reportProfile} />
            <Button title="Block" variant="ghost" small onPress={blockProfile} />
          </>
        )}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 30, marginTop: 18, borderTopWidth: 1, borderColor: colors.line, paddingTop: 10 }}>
        {[
          ["posts", "grid-outline"],
          ["reposts", "repeat"],
        ].map(([key, icon]) => (
          <Pressable key={key} onPress={() => setTab(key)} style={{ paddingBottom: 4, borderBottomWidth: 2, borderColor: tab === key ? colors.green : "transparent" }}>
            <Ionicons name={icon} size={22} color={tab === key ? colors.green : colors.muted} />
          </Pressable>
        ))}
      </View>
      <ErrorText>{""}</ErrorText>
    </View>
  );

  const body = (
    <PhotoGrid
      posts={priv ? [] : posts}
      header={header}
      onEnd={() => hasMore && loadPosts(page + 1)}
      empty={
        loading ? (
          <ActivityIndicator color={colors.green} style={{ margin: 30 }} />
        ) : priv ? (
          <Empty title="This account is private" text={`Follow ${profile.username} to see their photos.`} />
        ) : (
          <Empty title={tab === "posts" ? "No posts yet" : "No reposts yet"} />
        )
      }
    />
  );

  return isTab ? (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      {body}
    </SafeAreaView>
  ) : (
    <View style={styles.screen}>{body}</View>
  );
}
