import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Image, Pressable, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import api, { errMsg } from "../api";
import { colors } from "../theme";
import { Avatar, Empty, ErrorText, styles } from "../components/ui";
import FollowButton from "../components/FollowButton";

/** 3-column photo grid used by Explore, Saved and profiles */
export function PhotoGrid({ posts, header, onEnd, refreshing, onRefresh, empty }) {
  const nav = useNavigation();
  const { width } = useWindowDimensions();
  const size = (width - 4) / 3;
  return (
    <FlatList
      data={posts}
      numColumns={3}
      keyExtractor={(p) => `${p.id}-${p.reposted_by?.id || 0}`}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      onEndReached={onEnd}
      onEndReachedThreshold={0.5}
      refreshing={refreshing}
      onRefresh={onRefresh}
      columnWrapperStyle={{ gap: 2 }}
      contentContainerStyle={{ gap: 2, paddingBottom: 30 }}
      renderItem={({ item }) => (
        <Pressable onPress={() => nav.navigate("PostDetail", { id: item.id })}>
          <Image source={{ uri: item.images[0]?.url }} style={{ width: size, height: size, backgroundColor: "#efeee8" }} />
          {item.images.length > 1 && <Ionicons name="copy" size={16} color="#fff" style={{ position: "absolute", top: 6, right: 6 }} />}
        </Pressable>
      )}
    />
  );
}

export function ExploreScreen() {
  const nav = useNavigation();
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (p = 1) => {
    try {
      setError("");
      const { data } = await api.get("/posts/explore", { params: { page: p, per_page: 24 } });
      setPosts((prev) => (p === 1 ? data.posts : [...prev, ...data.posts]));
      setHasMore(data.has_more);
      setPage(p);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load(1);
  }, [load]);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <Pressable
        onPress={() => nav.navigate("Search")}
        style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#efeee8", borderRadius: 12, margin: 12, paddingHorizontal: 14, height: 42 }}
      >
        <Ionicons name="search" size={18} color={colors.muted} />
        <Text style={{ color: colors.muted }}>Find your people, find inspiration</Text>
      </Pressable>
      <ErrorText>{error}</ErrorText>
      <PhotoGrid
        posts={posts}
        onEnd={() => hasMore && load(page + 1)}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          load(1);
        }}
        empty={loading ? <ActivityIndicator color={colors.green} style={{ margin: 30 }} /> : <Empty title="Nothing new to discover" text="Check back soon." />}
      />
    </SafeAreaView>
  );
}

export function SavedScreen() {
  const [posts, setPosts] = useState(null);
  useEffect(() => {
    api.get("/posts/saved", { params: { per_page: 30 } }).then((r) => setPosts(r.data.posts)).catch(() => setPosts([]));
  }, []);
  return (
    <View style={styles.screen}>
      <PhotoGrid posts={posts || []} empty={posts ? <Empty title="No saved posts" text="Tap the bookmark on a post to keep it here." /> : <ActivityIndicator color={colors.green} style={{ margin: 30 }} />} />
    </View>
  );
}

export function SearchScreen() {
  const nav = useNavigation();
  const [q, setQ] = useState("");
  const [res, setRes] = useState({ users: [], posts: [] });

  useEffect(() => {
    if (!q.trim()) return setRes({ users: [], posts: [] });
    const t = setTimeout(() => {
      api.get("/search", { params: { q } }).then((r) => setRes(r.data)).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <View style={styles.screen}>
      <TextInput
        autoFocus
        value={q}
        onChangeText={setQ}
        autoCapitalize="none"
        placeholder="Search people and posts"
        placeholderTextColor={colors.muted}
        style={{ backgroundColor: "#efeee8", borderRadius: 12, margin: 12, paddingHorizontal: 14, height: 44, fontSize: 16, color: colors.ink }}
      />
      <FlatList
        data={[...res.users.map((u) => ({ kind: "user", u })), ...res.posts.map((p) => ({ kind: "post", p }))]}
        keyExtractor={(i) => (i.kind === "user" ? `u${i.u.id}` : `p${i.p.id}`)}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={q.trim() ? <Empty title={`No results for “${q}”`} /> : null}
        renderItem={({ item }) =>
          item.kind === "user" ? (
            <Pressable onPress={() => nav.navigate("Profile", { username: item.u.username })} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 8 }}>
              <Avatar user={item.u} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "600", color: colors.ink }}>{item.u.username}</Text>
                <Text style={styles.muted}>{item.u.full_name}</Text>
              </View>
              {!item.u.is_me && <FollowButton user={item.u} />}
            </Pressable>
          ) : (
            <Pressable onPress={() => nav.navigate("PostDetail", { id: item.p.id })} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 8 }}>
              <Image source={{ uri: item.p.images[0]?.url }} style={{ width: 44, height: 44, borderRadius: 8 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "600", color: colors.ink }}>{item.p.user.username}</Text>
                <Text numberOfLines={1} style={styles.muted}>{item.p.caption}</Text>
              </View>
            </Pressable>
          )
        }
      />
    </View>
  );
}
