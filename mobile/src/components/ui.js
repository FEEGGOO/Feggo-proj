import React from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { colors } from "../theme";

export function Avatar({ user, size = 40, ring = false }) {
  const initial = (user?.full_name || user?.username || "?").trim().slice(0, 1).toUpperCase();
  return (
    <View
      style={[
        { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.sage, alignItems: "center", justifyContent: "center", overflow: "hidden" },
        ring && { borderWidth: 2, borderColor: "#c9cfc4" },
      ]}
    >
      {user?.profile_picture ? (
        <Image source={{ uri: user.profile_picture }} style={{ width: size, height: size }} />
      ) : (
        <Text style={{ color: colors.green, fontWeight: "700", fontSize: size * 0.4 }}>{initial}</Text>
      )}
    </View>
  );
}

export function Button({ title, onPress, variant = "primary", small = false, disabled, loading, style }) {
  const bg = variant === "primary" ? colors.green : variant === "danger" ? colors.danger : colors.card;
  const fg = variant === "ghost" ? colors.ink : "#fff";
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          paddingVertical: small ? 7 : 13,
          paddingHorizontal: small ? 14 : 18,
          borderRadius: 12,
          alignItems: "center",
          justifyContent: "center",
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
        variant === "ghost" && { borderWidth: 1, borderColor: colors.line },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={{ color: fg, fontWeight: "600", fontSize: small ? 14 : 16 }}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, style, ...props }) {
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        {...props}
        style={[styles.input, props.multiline && { height: 90, textAlignVertical: "top" }, style]}
      />
    </View>
  );
}

export const ErrorText = ({ children }) => (children ? <Text style={styles.error}>{children}</Text> : null);

export const Empty = ({ title, text }) => (
  <View style={{ alignItems: "center", padding: 40 }}>
    <Text style={{ fontSize: 17, fontWeight: "600", color: colors.ink }}>{title}</Text>
    {text ? <Text style={{ color: colors.muted, marginTop: 4, textAlign: "center" }}>{text}</Text> : null}
  </View>
);

export const Loading = () => (
  <View style={{ padding: 30 }}>
    <ActivityIndicator color={colors.green} />
  </View>
);

export const styles = StyleSheet.create({
  label: { fontWeight: "600", color: colors.ink, marginBottom: 6, fontSize: 14 },
  input: { borderWidth: 1, borderColor: colors.line, backgroundColor: "#fff", borderRadius: 12, paddingHorizontal: 13, paddingVertical: 11, fontSize: 16, color: colors.ink },
  error: { color: colors.danger, marginBottom: 10, fontSize: 14 },
  screen: { flex: 1, backgroundColor: colors.bg },
  title: { fontSize: 28, fontWeight: "600", color: colors.ink },
  muted: { color: colors.muted },
});
