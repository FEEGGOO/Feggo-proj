import React, { createContext, useContext, useEffect, useState } from "react";
import api, { clearToken, loadToken, saveToken, setUnauthorizedHandler } from "./api";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setUnauthorizedHandler(async () => {
      await clearToken();
      setUser(null);
    });
    (async () => {
      try {
        if (await loadToken()) {
          const { data } = await api.get("/auth/me");
          setUser(data.user);
        }
      } catch {
        await clearToken();
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = async (identifier, password) => {
    const { data } = await api.post("/auth/login", { identifier, password });
    await saveToken(data.access_token);
    setUser(data.user);
  };

  const register = async (form) => {
    const { data } = await api.post("/auth/register", form);
    if (data.access_token) {
      await saveToken(data.access_token);
      setUser(data.user);
      return null;
    }
    return data.message;
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {}
    await clearToken();
    setUser(null);
  };

  const forgetSession = async () => {
    await clearToken();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, register, logout, forgetSession }}>
      {children}
    </AuthContext.Provider>
  );
}
