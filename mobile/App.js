import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { SafeAreaProvider } from "react-native-safe-area-context";

import api from "./src/api";
import { AuthProvider, useAuth } from "./src/AuthContext";
import { on } from "./src/events";
import { colors } from "./src/theme";
import { ForgotScreen, LoginScreen, RegisterScreen } from "./src/screens/AuthScreens";
import HomeScreen from "./src/screens/HomeScreen";
import { ExploreScreen, SavedScreen, SearchScreen } from "./src/screens/GridScreens";
import NotificationsScreen from "./src/screens/NotificationsScreen";
import ProfileScreen from "./src/screens/ProfileScreen";
import CreatePostScreen from "./src/screens/CreatePostScreen";
import PostDetailScreen from "./src/screens/PostDetailScreen";
import UserListScreen from "./src/screens/UserListScreen";
import SettingsScreen from "./src/screens/SettingsScreen";
import MessagesScreen from "./src/screens/MessagesScreen";
import StoriesScreen from "./src/screens/StoriesScreen";

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

const navTheme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.bg, card: colors.bg, text: colors.ink, primary: colors.green, border: colors.line } };

function MainTabs() {
  const [unread, setUnread] = useState(0);
  const loadUnread = useCallback(() => {
    api.get("/notifications/unread-count").then((r) => setUnread(r.data.unread_count)).catch(() => {});
  }, []);
  useEffect(() => {
    loadUnread();
    const t = setInterval(loadUnread, 30000);
    const off = on("notifications-changed", loadUnread);
    return () => {
      clearInterval(t);
      off();
    };
  }, [loadUnread]);

  const icon = (name, activeName) => ({ focused, color }) => <Ionicons name={focused ? activeName : name} size={24} color={color} />;

  return (
    <Tabs.Navigator screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.green, tabBarInactiveTintColor: colors.muted, tabBarShowLabel: false, tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line } }}>
      <Tabs.Screen name="Home" component={HomeScreen} options={{ tabBarIcon: icon("home-outline", "home") }} />
      <Tabs.Screen name="Explore" component={ExploreScreen} options={{ tabBarIcon: icon("compass-outline", "compass") }} />
      <Tabs.Screen
        name="CreateTab"
        component={View}
        options={{
          tabBarIcon: () => (
            <View style={{ backgroundColor: colors.green, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 6 }}>
              <Ionicons name="add" size={24} color="#fff" />
            </View>
          ),
        }}
        listeners={({ navigation }) => ({
          tabPress: (e) => {
            e.preventDefault();
            navigation.navigate("CreatePost");
          },
        })}
      />
      <Tabs.Screen name="Notifications" component={NotificationsScreen} options={{ tabBarIcon: icon("notifications-outline", "notifications"), tabBarBadge: unread > 0 ? unread : undefined }} />
      <Tabs.Screen name="MyProfile" component={ProfileScreen} options={{ tabBarIcon: icon("person-outline", "person") }} />
    </Tabs.Navigator>
  );
}

function Root() {
  const { user, loading } = useAuth();

  if (loading)
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.green} />
      </View>
    );

  // No account / not logged in => the login screens are the ONLY thing that exists.
  if (!user)
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen name="Forgot" component={ForgotScreen} />
      </Stack.Navigator>
    );

  return (
    <Stack.Navigator screenOptions={{ headerBackTitle: "Back", headerTintColor: colors.ink, headerShadowVisible: false }}>
      <Stack.Screen name="Tabs" component={MainTabs} options={{ headerShown: false }} />
      <Stack.Screen name="Search" component={SearchScreen} options={{ title: "Search" }} />
      <Stack.Screen name="Saved" component={SavedScreen} options={{ title: "Saved posts" }} />
      <Stack.Screen name="PostDetail" component={PostDetailScreen} options={{ title: "Post" }} />
      <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: "" }} />
      <Stack.Screen name="UserList" component={UserListScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: "Settings" }} />
      <Stack.Screen name="Messages" component={MessagesScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Stories" component={StoriesScreen} options={{ headerShown: false }} />
      <Stack.Screen name="CreatePost" component={CreatePostScreen} options={{ title: "Create post", presentation: "modal" }} />
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NavigationContainer theme={navTheme}>
          <StatusBar style="dark" />
          <Root />
        </NavigationContainer>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
