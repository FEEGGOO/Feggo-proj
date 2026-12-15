import React, { useCallback, useState } from "react";
import { Alert, FlatList, Image, Pressable, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import api, { errMsg } from "../api";
import { emit } from "../events";
import { colors } from "../theme";
import { timeAgo } from "../util";
import { Avatar, Button, Empty, styles } from "../components/ui";

export default function NotificationsScreen({ navigation }) {
  const [items, setItems] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/notifications");
      setItems(data.notifications);
      if (data.unread_count > 0) {
        await api.post("/notifications/read-all"); // viewing the screen marks everything as read
        emit("notifications-changed");
      }
    } catch (e) {
      Alert.alert("Oops", errMsg(e));
      setItems((prev) => prev || []);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const answer = async (n, accept) => {
    try {
      if (accept) await api.post(`/users/requests/${n.sender.username}/accept`);
      else await api.delete(`/users/requests/${n.sender.username}`);
      setItems((prev) => prev.filter((x) => x.id !== n.id));
    } catch (e) {
      Alert.alert("Oops", errMsg(e));
    }
  };

  const open = (n) => (n.post_id ? navigation.navigate("PostDetail", { id: n.post_id }) : navigation.navigate("Profile", { username: n.sender.username }));

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <Text style={[styles.title, { paddingHorizontal: 16, paddingVertical: 10 }]}>Notifications</Text>
      <FlatList
        data={items || []}
        keyExtractor={(n) => String(n.id)}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          load();
        }}
        ListEmptyComponent={items ? <Empty title="You're all caught up" /> : null}
        renderItem={({ item: n }) => (
          <Pressable
            onPress={() => open(n)}
            style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: n.is_read ? "transparent" : "#f1f5ee" }}
          >
            <Avatar user={n.sender} size={46} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.ink }}>
                <Text style={{ fontWeight: "600" }}>{n.sender.username} </Text>
                {n.message}
              </Text>
              {!!n.comment_preview && <Text style={styles.muted} numberOfLines={1}>“{n.comment_preview}”</Text>}
              <Text style={{ color: colors.muted, fontSize: 12 }}>{timeAgo(n.created_at)}</Text>
            </View>
            {n.type === "follow_request" ? (
              <View style={{ gap: 6 }}>
                <Button small title="Accept" onPress={() => answer(n, true)} />
                <Button small variant="ghost" title="Decline" onPress={() => answer(n, false)} />
              </View>
            ) : (
              !!n.post_thumbnail && <Image source={{ uri: n.post_thumbnail }} style={{ width: 44, height: 44, borderRadius: 8 }} />
            )}
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
