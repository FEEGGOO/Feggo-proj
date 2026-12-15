import React, { useEffect, useState } from "react";
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import api, { errMsg } from "../api";
import { useAuth } from "../AuthContext";
import { colors } from "../theme";
import { fullDate, timeAgo } from "../util";
import { Avatar, Loading, styles } from "../components/ui";
import { Photos, PostActions } from "../components/PostCard";

export default function PostDetailScreen({ route, navigation }) {
  const { id } = route.params;
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.get(`/posts/${id}`).then((r) => setPost(r.data.post)).catch((e) => setError(errMsg(e)));
    api.get(`/posts/${id}/comments`, { params: { per_page: 100 } }).then((r) => setComments(r.data.comments)).catch(() => {});
  }, [id]);

  if (error) return <Text style={{ color: colors.danger, padding: 20 }}>{error}</Text>;
  if (!post) return <Loading />;

  const send = async () => {
    if (!body.trim()) return;
    try {
      const { data } = await api.post(`/posts/${id}/comments`, { body });
      setComments([...comments, data.comment]);
      setBody("");
      setPost({ ...post, comments_count: post.comments_count + 1 });
    } catch (e) {
      Alert.alert("Oops", errMsg(e));
    }
  };

  const removeComment = (c) =>
    Alert.alert("Delete comment?", undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await api.delete(`/comments/${c.id}`);
            setComments(comments.filter((x) => x.id !== c.id));
            setPost({ ...post, comments_count: Math.max(0, post.comments_count - 1) });
          } catch (e) {
            Alert.alert("Oops", errMsg(e));
          }
        },
      },
    ]);

  const header = (
    <View>
      <Pressable
        onPress={() => navigation.navigate("Profile", { username: post.user.username })}
        style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12 }}
      >
        <Avatar user={post.user} size={40} />
        <View>
          <Text style={{ fontWeight: "600", color: colors.ink }}>{post.user.full_name || post.user.username}</Text>
          <Text style={styles.muted}>@{post.user.username}</Text>
        </View>
      </Pressable>
      <Photos images={post.images} width={width} />
      <View style={{ padding: 14, gap: 8 }}>
        <PostActions post={post} update={setPost} />
        <Text style={{ fontWeight: "600", color: colors.ink }}>
          {post.likes_count} {post.likes_count === 1 ? "appreciation" : "appreciations"}
        </Text>
        {!!post.caption && (
          <Text style={{ color: colors.ink }}>
            <Text style={{ fontWeight: "600" }}>{post.user.username} </Text>
            {post.caption}
          </Text>
        )}
        <Text style={styles.muted}>{fullDate(post.created_at)}</Text>
      </View>
      <View style={{ height: 1, backgroundColor: colors.line }} />
    </View>
  );

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <FlatList
        data={comments}
        keyExtractor={(c) => String(c.id)}
        ListHeaderComponent={header}
        ListEmptyComponent={<Text style={[styles.muted, { padding: 16 }]}>No comments yet. Start the conversation.</Text>}
        renderItem={({ item }) => (
          <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 14, paddingVertical: 8 }}>
            <Avatar user={item.user} size={32} />
            <Text style={{ flex: 1, color: colors.ink }}>
              <Text style={{ fontWeight: "600" }}>{item.user.username} </Text>
              {item.body}
              <Text style={{ color: colors.muted, fontSize: 12 }}>{"  "}{timeAgo(item.created_at)}</Text>
            </Text>
            {(item.user.id === user.id || post.user.id === user.id) && (
              <Pressable onPress={() => removeComment(item)} hitSlop={8}>
                <Ionicons name="trash-outline" size={18} color={colors.muted} />
              </Pressable>
            )}
          </View>
        )}
      />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderTopWidth: 1, borderColor: colors.line, backgroundColor: colors.card }}>
        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder="Add a comment…"
          placeholderTextColor={colors.muted}
          maxLength={1000}
          style={{ flex: 1, fontSize: 16, paddingVertical: 6, color: colors.ink }}
        />
        <Pressable onPress={send} disabled={!body.trim()}>
          <Text style={{ color: colors.green, fontWeight: "700", opacity: body.trim() ? 1 : 0.4 }}>Post</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
