import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "react-native";
import api, { errMsg } from "../api";
import { useAuth } from "../AuthContext";
import { APP_NAME } from "../config";
import { on } from "../events";
import { colors } from "../theme";
import PostCard from "../components/PostCard";
import { Avatar, Empty, ErrorText, styles } from "../components/ui";

export default function HomeScreen() {
  const nav = useNavigation();
  const { user } = useAuth();
  const [scope, setScope] = useState("for_you");
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [circle, setCircle] = useState([]);
  const [storyUsers, setStoryUsers] = useState([]);

  const load = useCallback(
    async (p = 1) => {
      try {
        setError("");
        const { data } = await api.get("/posts", { params: { scope, page: p, per_page: 8 } });
        setPosts((prev) => (p === 1 ? data.posts : [...prev, ...data.posts]));
        setHasMore(data.has_more);
        setPage(p);
      } catch (e) {
        setError(errMsg(e));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [scope]
  );

  useEffect(() => {
    setLoading(true);
    load(1);
  }, [load]);

  useEffect(() => {
    api.get(`/users/${user.username}/following`, { params: { per_page: 8 } }).then((r) => setCircle(r.data.users)).catch(() => {});
    api.get("/stories").then((r) => setStoryUsers(r.data.users || [])).catch(() => {});
  }, [user.username]);

  useEffect(() => on("post-created", (post) => setPosts((prev) => [post, ...prev])), []);

  const replace = (p) => setPosts((prev) => prev.map((x) => (x.id === p.id ? { ...x, ...p, reposted_by: x.reposted_by } : x)));
  const remove = (id) => setPosts((prev) => prev.filter((x) => x.id !== id));

  const header = (
    <View>
      <View style={{ paddingHorizontal: 16, paddingTop: 6 }}>
        <Text style={styles.title}>Your daily gathering</Text>
        <Text style={{ color: colors.muted, marginTop: 2, marginBottom: 14 }}>A fresh perspective from your corner of the world.</Text>
      </View>
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={[{ id: "me", me: true }, ...storyUsers]}
        keyExtractor={(i) => String(i.id)}
        style={{ marginHorizontal: 12, marginBottom: 14, backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line }}
        contentContainerStyle={{ padding: 14, gap: 18 }}
        renderItem={({ item }) => (
          <Pressable
            style={{ alignItems: "center", width: 64 }}
            onPress={() => nav.navigate("Stories")}
          >
            <Avatar user={item.me ? user : item.user} size={56} ring />
            <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>
              {item.me ? "Your story" : (item.user?.username || "Story")}
            </Text>
          </Pressable>
        )}
      />
      <View style={{ flexDirection: "row", gap: 22, paddingHorizontal: 18, marginBottom: 14 }}>
        {[
          ["for_you", "For you"],
          ["following", "Following"],
        ].map(([key, label]) => (
          <Pressable key={key} onPress={() => setScope(key)} style={{ borderBottomWidth: 2, borderColor: scope === key ? colors.green : "transparent", paddingBottom: 4 }}>
            <Text style={{ fontWeight: "600", color: scope === key ? colors.ink : colors.muted }}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <ErrorText>{error}</ErrorText>
    </View>
  );

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}>
        <Image source={require("../../assets/feggo-logo.png")} style={{ width: 38, height: 38, borderRadius: 9 }} resizeMode="cover" accessibilityLabel="FEGGO emblem" />
        <Text style={{ fontSize: 19, fontWeight: "800", letterSpacing: .5, color: colors.ink, flex: 1 }}>{APP_NAME}</Text>
        <Pressable onPress={() => nav.navigate("Search")} hitSlop={10}>
          <Ionicons name="search" size={24} color={colors.ink} />
        </Pressable>
        <Pressable onPress={() => nav.navigate("Messages")} hitSlop={10} style={{ marginLeft: 8 }}>
          <Ionicons name="chatbubble-ellipses-outline" size={24} color={colors.ink} />
        </Pressable>
        <Pressable onPress={() => nav.navigate("Saved")} hitSlop={10} style={{ marginLeft: 8 }}>
          <Ionicons name="bookmark-outline" size={24} color={colors.ink} />
        </Pressable>
      </View>
      <FlatList
        data={posts}
        keyExtractor={(p) => `${p.id}-${p.reposted_by?.id || 0}`}
        renderItem={({ item }) => <PostCard post={item} onChange={replace} onDelete={remove} />}
        ListHeaderComponent={header}
        ListEmptyComponent={loading ? <ActivityIndicator color={colors.green} style={{ margin: 30 }} /> : <Empty title="It's quiet here" text="Follow a few people, or share your first photo." />}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          load(1);
        }}
        onEndReached={() => hasMore && !loading && load(page + 1)}
        onEndReachedThreshold={0.5}
        contentContainerStyle={{ paddingBottom: 30 }}
      />
    </SafeAreaView>
  );
}
