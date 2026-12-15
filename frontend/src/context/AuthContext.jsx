import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "../services/api.js";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem("token"));

  const refreshUser = useCallback(async () => {
    const { data } = await api.get("/auth/me");
    setUser(data.user);
    return data.user;
  }, []);

  useEffect(() => {
    if (!localStorage.getItem("token")) return;
    refreshUser()
      .catch(() => localStorage.removeItem("token"))
      .finally(() => setLoading(false));
  }, [refreshUser]);

  const login = async (identifier, password) => {
    const { data } = await api.post("/auth/login", { identifier, password });
    localStorage.setItem("token", data.access_token);
    setUser(data.user);
  };

  const register = async (form) => {
    const { data } = await api.post("/auth/register", form);
    if (data.access_token) {
      localStorage.setItem("token", data.access_token);
      setUser(data.user);
      return null;
    }
    return data.message; // e-mail verification is required before login
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      /* token already invalid - fine */
    }
    localStorage.removeItem("token");
    setUser(null);
  };

  const forgetSession = () => {
    localStorage.removeItem("token");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, register, logout, refreshUser, forgetSession }}>
      {children}
    </AuthContext.Provider>
  );
}
