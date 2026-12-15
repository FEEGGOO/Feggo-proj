import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import api, { errMsg } from "../api";
import { useAuth } from "../AuthContext";
import { APP_NAME } from "../config";
import { colors } from "../theme";
import { Button, ErrorText, Field } from "../components/ui";

function Shell({ title, subtitle, children, footer }) {
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: "center", justifyContent: "center", marginBottom: 18 }}>
          <Image source={require("../../assets/feggo-logo.png")} style={{ width: 104, height: 104, borderRadius: 18, marginBottom: 10 }} resizeMode="cover" accessibilityLabel="FEGGO Global Services emblem" />
          <Text style={{ fontSize: 27, fontWeight: "800", letterSpacing: 1, color: colors.ink }}>{APP_NAME}</Text>
          <Text style={{ fontSize: 10, fontWeight: "700", letterSpacing: 3, color: colors.green, marginTop: 4 }}>GLOBAL SERVICES</Text>
        </View>
        <View style={{ backgroundColor: colors.card, borderRadius: 22, borderWidth: 1, borderColor: colors.line, padding: 24 }}>
          <Text style={{ fontSize: 24, fontWeight: "600", textAlign: "center", color: colors.ink }}>{title}</Text>
          {subtitle ? <Text style={{ textAlign: "center", color: colors.muted, marginTop: 6, marginBottom: 6 }}>{subtitle}</Text> : null}
          <View style={{ marginTop: 16 }}>{children}</View>
        </View>
        <View style={{ alignItems: "center", marginTop: 18 }}>{footer}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const Link = ({ children, onPress }) => (
  <Pressable onPress={onPress}>
    <Text style={{ color: colors.green, fontWeight: "600" }}>{children}</Text>
  </Pressable>
);

export function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await login(identifier.trim(), password);
    } catch (e) {
      setError(errMsg(e));
      setBusy(false);
    }
  };

  return (
    <Shell
      title="Welcome back"
      subtitle="Log in to see what your people are sharing."
      footer={
        <Text style={{ color: colors.muted }}>
          New here? <Link onPress={() => navigation.navigate("Register")}>Create an account</Link>
        </Text>
      }
    >
      <Field label="Username or email" value={identifier} onChangeText={setIdentifier} autoCorrect={false} />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry />
      <ErrorText>{error}</ErrorText>
      <Button title="Log in" onPress={submit} loading={busy} disabled={!identifier || !password} />
      <View style={{ alignItems: "center", marginTop: 14 }}>
        <Link onPress={() => navigation.navigate("Forgot")}>Forgot your password?</Link>
      </View>
    </Shell>
  );
}

export function RegisterScreen({ navigation }) {
  const { register } = useAuth();
  const [f, setF] = useState({ full_name: "", username: "", email: "", password: "", confirm: "", invite_code: "" });
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF({ ...f, [k]: v });

  const submit = async () => {
    setError("");
    if (f.password !== f.confirm) return setError("Passwords do not match.");
    setBusy(true);
    try {
      const msg = await register({ full_name: f.full_name, username: f.username, email: f.email, password: f.password, invite_code: f.invite_code });
      if (msg) setInfo(msg);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  if (info)
    return (
      <Shell title="Check your inbox">
        <Text style={{ textAlign: "center", marginBottom: 16, color: colors.ink }}>{info}</Text>
        <Button title="Go to log in" onPress={() => navigation.navigate("Login")} />
      </Shell>
    );

  return (
    <Shell
      title="Create your account"
      subtitle="You need an account to see and share anything here."
      footer={
        <Text style={{ color: colors.muted }}>
          Already have an account? <Link onPress={() => navigation.navigate("Login")}>Log in</Link>
        </Text>
      }
    >
      <Field label="Full name" value={f.full_name} onChangeText={set("full_name")} autoCapitalize="words" />
      <Field label="Username" value={f.username} onChangeText={set("username")} autoCorrect={false} />
      <Field label="Email" value={f.email} onChangeText={set("email")} keyboardType="email-address" autoCorrect={false} />
      <Field label="Family invitation code (optional)" value={f.invite_code} onChangeText={set("invite_code")} autoCorrect={false} />
      <Field label="Password (min. 8 characters)" value={f.password} onChangeText={set("password")} secureTextEntry />
      <Field label="Confirm password" value={f.confirm} onChangeText={set("confirm")} secureTextEntry />
      <ErrorText>{error}</ErrorText>
      <Button title="Sign up" onPress={submit} loading={busy} />
    </Shell>
  );
}

export function ForgotScreen({ navigation }) {
  const [step, setStep] = useState("ask");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const ask = async () => {
    setError("");
    try {
      const { data } = await api.post("/auth/forgot-password", { email });
      setMsg(data.message);
      setStep("reset");
    } catch (e) {
      setError(errMsg(e));
    }
  };
  const reset = async () => {
    setError("");
    try {
      await api.post("/auth/reset-password", { token: token.trim(), password });
      setDone(true);
    } catch (e) {
      setError(errMsg(e));
    }
  };

  if (done)
    return (
      <Shell title="Password updated">
        <Text style={{ textAlign: "center", marginBottom: 16 }}>You can log in with your new password now.</Text>
        <Button title="Log in" onPress={() => navigation.navigate("Login")} />
      </Shell>
    );

  return (
    <Shell title="Reset your password" footer={<Link onPress={() => navigation.navigate("Login")}>Back to log in</Link>}>
      {step === "ask" ? (
        <>
          <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
          <ErrorText>{error}</ErrorText>
          <Button title="Send reset code" onPress={ask} disabled={!email} />
          <View style={{ alignItems: "center", marginTop: 14 }}>
            <Link onPress={() => setStep("reset")}>I already have a code</Link>
          </View>
        </>
      ) : (
        <>
          {!!msg && <Text style={{ marginBottom: 12, color: colors.muted }}>{msg} Paste the code from the email below.</Text>}
          <Field label="Reset code" value={token} onChangeText={setToken} autoCorrect={false} />
          <Field label="New password (min. 8 characters)" value={password} onChangeText={setPassword} secureTextEntry />
          <ErrorText>{error}</ErrorText>
          <Button title="Set new password" onPress={reset} disabled={!token || password.length < 8} />
        </>
      )}
    </Shell>
  );
}
