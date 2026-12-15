import React, { useRef, useState } from "react";
import { Alert, FlatList, Image, Pressable, Share, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import api, { errMsg } from "../api";
import { WEB_URL } from "../config";
import { useAuth } from "../AuthContext";
import { colors } from "../theme";
import { timeAgo } from "../util";
import { Avatar } from "./ui";

export function Photos({ images, width }) {
  const [i, setI] = useState(0);
  if (!images?.length) return null;
  const height = Math.min(width * 1.15, 520);
  return (
    <View>
      <FlatList
        data={images}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(im) => String(im.id)}
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => <Image source={{ uri: item.url }} style={{ width, height, backgroundColor: "#efeee8" }} resizeMode="cover" />}
      />
      {images.length > 1 && (
        <View style={{ position: "absolute", bottom: 10, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 6 }}>
          {images.map((_, n) => (
            <View key={n} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: n === i ? "#fff" : "rgba(255,255,255,0.5)" }} />
          ))}
        </View>
      )}
    </View>
  );
}

export function PostActions({ post, update }) {
  const { user } = useAuth();
  const mine = post.user.id === user.id;

  const run = async (fn) => {
    try {
      await fn();
    } catch (e) {
      Alert.alert("Oops", errMsg(e));
    }
  };

  const like = () =>
    run(async () => {
      const liked = !post.liked_by_me;
      update({ ...post, liked_by_me: liked, likes_count: post.likes_count + (liked ? 1 : -1) });
      const r = liked ? await api.post(`/posts/${post.id}/like`) : await api.delete(`/posts/${post.id}/like`);
      update({ ...post, liked_by_me: r.data.liked, likes_count: r.data.likes_count });
    });

  const save = () =>
    run(async () => {
      const saved = !post.saved_by_me;
      update({ ...post, saved_by_me: saved });
      saved ? await api.post(`/posts/${post.id}/save`) : await api.delete(`/posts/${post.id}/save`);
    });

  const repost = () =>
    run(async () => {
      const r = post.reposted_by_me ? await api.delete(`/posts/${post.id}/repost`) : await api.post(`/posts/${post.id}/repost`);
      update({ ...post, reposted_by_me: r.data.reposted, reposts_count: r.data.reposts_count });
    });

  const share = () => Share.share({ message: `Post by @${post.user.username}: ${WEB_URL}/p/${post.id}` });

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
      <Pressable onPress={like} hitSlop={8}>
        <Ionicons name={post.liked_by_me ? "heart" : "heart-outline"} size={26} color={post.liked_by_me ? colors.heart : colors.ink} />
      </Pressable>
      <Pressable onPress={share} hitSlop={8}>
        <Ionicons name="paper-plane-outline" size={24} color={colors.ink} />
      </Pressable>
      {!mine && (
        <Pressable onPress={repost} hitSlop={8}>
          <Ionicons name="repeat" size={26} color={post.reposted_by_me ? colors.green : colors.ink} />
        </Pressable>
      )}
      <View style={{ flex: 1 }} />
      <Pressable onPress={save} hitSlop={8}>
        <Ionicons name={post.saved_by_me ? "bookmark" : "bookmark-outline"} size={24} color={post.saved_by_me ? colors.green : colors.ink} />
      </Pressable>
    </View>
  );
}

export default function PostCard({ post, onChange, onDelete }) {
  const nav = useNavigation();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const cardWidth = width - 24;
  const [comment, setComment] = useState("");
  const input = useRef(null);
  const mine = post.user.id === user.id;

  const sendComment = async () => {
    if (!comment.trim()) return;
    try {
      await api.post(`/posts/${post.id}/comments`, { body: comment });
      setComment("");
      input.current?.blur();
      onChange({ ...post, comments_count: post.comments_count + 1 });
    } catch (e) {
      Alert.alert("Oops", errMsg(e));
    }
  };

  const menu = () => {
    const buttons = [{ text: "View profile", onPress: () => nav.navigate("Profile", { username: post.user.username }) }];
    if (mine) {
      buttons.push({
        text: "Delete post",
        style: "destructive",
        onPress: () =>
          Alert.alert("Delete post?", "This cannot be undone.", [
            { text: "Cancel", style: "cancel" },
            {
              text: "Delete",
              style: "destructive",
              onPress: async () => {
                try {
                  await api.delete(`/posts/${post.id}`);
                  onDelete?.(post.id);
                } catch (e) {
                  Alert.alert("Oops", errMsg(e));
                }
              },
            },
          ]),
      });
    }
    buttons.push({ text: "Cancel", style: "cancel" });
    Alert.alert("Post", undefined, buttons);
  };

  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, marginHorizontal: 12, marginBottom: 20, overflow: "hidden" }}>
      {post.reposted_by && (
        <Text style={{ color: colors.muted, paddingHorizontal: 14, paddingTop: 10, fontSize: 13 }}>↻ {post.reposted_by.username} reposted</Text>
      )}
      <View style={{ flexDirection: "row", alignItems: "center", padding: 12, gap: 10 }}>
        <Pressable style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }} onPress={() => nav.navigate("Profile", { username: post.user.username })}>
          <Avatar user={post.user} size={40} />
          <View>
            <Text style={{ fontWeight: "600", color: colors.ink }}>{post.user.full_name || post.user.username}</Text>
            <Text style={{ color: colors.muted, fontSize: 12.5 }}>
              @{post.user.username} · {timeAgo(post.created_at)}
            </Text>
          </View>
        </Pressable>
        <Pressable onPress={menu} hitSlop={10}>
          <Ionicons name="ellipsis-horizontal" size={22} color={colors.ink} />
        </Pressable>
      </View>

      <Photos images={post.images} width={cardWidth - 2} />

      <View style={{ padding: 14, gap: 8 }}>
        <PostActions post={post} update={onChange} />
        <Text style={{ fontWeight: "600", color: colors.ink }}>
          {post.likes_count} {post.likes_count === 1 ? "appreciation" : "appreciations"}
        </Text>
        {!!post.caption && (
          <Text style={{ color: colors.ink }}>
            <Text style={{ fontWeight: "600" }}>{post.user.username} </Text>
            {post.caption}
          </Text>
        )}
        <Pressable onPress={() => nav.navigate("PostDetail", { id: post.id })}>
          <Text style={{ color: colors.muted }}>{post.comments_count > 0 ? `View all ${post.comments_count} comments` : "Be the first to comment"}</Text>
        </Pressable>
        <View style={{ flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderColor: colors.line, paddingTop: 8, gap: 10 }}>
          <TextInput
            ref={input}
            value={comment}
            onChangeText={setComment}
            placeholder="Add a comment…"
            placeholderTextColor={colors.muted}
            maxLength={1000}
            style={{ flex: 1, fontSize: 15, color: colors.ink, paddingVertical: 4 }}
          />
          {!!comment.trim() && (
            <Pressable onPress={sendComment}>
              <Text style={{ color: colors.green, fontWeight: "700" }}>Post</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}
