import React, { useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import api, { errMsg, fileFromAsset, multipart } from "../api";
import { emit } from "../events";
import { colors } from "../theme";
import { Button, ErrorText, Field, styles } from "../components/ui";

const MAX_FILES = 10;
const MAX_BYTES = 8 * 1024 * 1024;

export default function CreatePostScreen({ navigation }) {
  const [assets, setAssets] = useState([]);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pick = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert("Permission needed", "Allow photo access in your phone settings to share photos.");
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_FILES - assets.length,
      quality: 0.8,
    });
    if (res.canceled) return;
    const next = [...assets, ...res.assets].slice(0, MAX_FILES);
    if (next.some((a) => a.fileSize && a.fileSize > MAX_BYTES)) return setError("Each photo must be smaller than 8 MB.");
    setError("");
    setAssets(next);
  };

  const submit = async () => {
    if (!assets.length) return setError("Add at least one photo.");
    setBusy(true);
    setError("");
    const form = new FormData();
    assets.forEach((a, i) => form.append("images", fileFromAsset(a, i)));
    form.append("caption", caption);
    try {
      const { data } = await api.post("/posts", form, multipart);
      emit("post-created", data.post);
      navigation.goBack();
    } catch (e) {
      setError(errMsg(e));
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <Pressable
          onPress={pick}
          style={{ borderWidth: 2, borderStyle: "dashed", borderColor: "#cfd6cc", borderRadius: 16, padding: 28, alignItems: "center", gap: 6, marginBottom: 14 }}
        >
          <Ionicons name="camera-outline" size={32} color={colors.green} />
          <Text style={{ fontWeight: "600", color: colors.ink }}>Choose photos</Text>
          <Text style={styles.muted}>JPG, PNG or WebP · up to 8 MB · max {MAX_FILES}</Text>
        </Pressable>

        {assets.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
            {assets.map((a, i) => (
              <View key={a.uri + i} style={{ marginRight: 10 }}>
                <Image source={{ uri: a.uri }} style={{ width: 90, height: 90, borderRadius: 10 }} />
                <Pressable
                  onPress={() => setAssets(assets.filter((_, n) => n !== i))}
                  style={{ position: "absolute", top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center" }}
                >
                  <Ionicons name="close" size={14} color="#fff" />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        )}

        <Field label="Caption" value={caption} onChangeText={setCaption} multiline maxLength={2200} autoCapitalize="sentences" placeholder="Write a caption…" />
        <ErrorText>{error}</ErrorText>
        <Button title={busy ? "Sharing…" : "Share post"} onPress={submit} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
