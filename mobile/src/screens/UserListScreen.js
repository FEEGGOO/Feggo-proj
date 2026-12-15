import React, { useEffect, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import api from "../api";
import { colors } from "../theme";
import { Avatar, Empty, Loading, styles } from "../components/ui";
import FollowButton from "../components/FollowButton";

export default function UserListScreen({ route, navigation }) {
  const { username, list } = route.params; // list = "followers" | "following"
  const [users, setUsers] = useState(null);
  const [priv, setPriv] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: list === "followers" ? "Followers" : "Following" });
    api
      .get(`/users/${username}/${list}`, { params: { per_page: 50 } })
      .then((r) => {
        setUsers(r.data.users);
        setPriv(!!r.data.private);
      })
      .catch(() => setUsers([]));
  }, [username, list, navigation]);

  if (!users) return <Loading />;
  return (
    <FlatList
      style={styles.screen}
      data={users}
      keyExtractor={(u) => String(u.id)}
      ListEmptyComponent={<Empty title={priv ? "This account is private" : "Nobody here yet"} />}
      renderItem={({ item }) => (
        <Pressable onPress={() => navigation.push("Profile", { username: item.username })} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 8 }}>
          <Avatar user={item} size={46} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "600", color: colors.ink }}>{item.username}</Text>
            <Text style={styles.muted}>{item.full_name}</Text>
          </View>
          {!item.is_me && <FollowButton user={item} />}
        </Pressable>
      )}
    />
  );
}
