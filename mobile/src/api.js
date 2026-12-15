import axios from "axios";
import * as SecureStore from "expo-secure-store";
import { API_URL } from "./config";

let token = null;
let onUnauthorized = () => {};

export const setUnauthorizedHandler = (fn) => (onUnauthorized = fn);
export const getToken = () => token;

export async function loadToken() {
  token = await SecureStore.getItemAsync("token");
  return token;
}
export async function saveToken(t) {
  token = t;
  await SecureStore.setItemAsync("token", t);
}
export async function clearToken() {
  token = null;
  await SecureStore.deleteItemAsync("token");
}

const api = axios.create({ baseURL: API_URL, timeout: 20000 });

api.interceptors.request.use((config) => {
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// 401 on a protected call = not logged in any more -> the app drops back to the login screen
api.interceptors.response.use(
  (r) => r,
  (err) => {
    const isAuthCall = /\/auth\/(login|register|forgot-password|reset-password)/.test(err.config?.url || "");
    if (err.response?.status === 401 && !isAuthCall) onUnauthorized();
    return Promise.reject(err);
  }
);

export const errMsg = (e) =>
  e?.response?.data?.error ||
  (e?.code === "ERR_NETWORK" || e?.message === "Network Error"
    ? `Cannot reach the server at ${API_URL}. Is the backend running and is your phone on the same Wi-Fi?`
    : e?.message) ||
  "Something went wrong.";

/** Build a multipart body entry from an image-picker asset */
export function fileFromAsset(asset, index = 0) {
  const mime = asset.mimeType || "image/jpeg";
  let ext = (asset.uri.split("?")[0].split(".").pop() || "").toLowerCase();
  if (!["jpg", "jpeg", "png", "webp"].includes(ext)) ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
  return { uri: asset.uri, name: `photo-${Date.now()}-${index}.${ext}`, type: mime };
}

export const multipart = { headers: { "Content-Type": "multipart/form-data" }, transformRequest: (d) => d };

export default api;
