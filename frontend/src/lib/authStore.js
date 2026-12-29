import { create } from "zustand";
import api from "./api";

export const useAuthStore = create((set) => ({
  user: null,
  initialized: false,

  setAuth: (user, token = null) => {
    if (token) {
      localStorage.setItem("growthos_token", token);
      localStorage.setItem("token", token);
    }
    if (user) {
      localStorage.setItem("user", JSON.stringify(user));
    }
    set({ user, initialized: true });
  },

  hydrate: async () => {
    try {
      const { data } = await api.get("/auth/me");
      const user = data?.data?.user || null;
      if (user) localStorage.setItem("user", JSON.stringify(user));
      set({ user, initialized: true });
      return user;
    } catch {
      localStorage.removeItem("growthos_token");
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      set({ user: null, initialized: true });
      return null;
    }
  },

  logout: async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // ignore network errors during logout
    }
    localStorage.removeItem("growthos_token");
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    set({ user: null, initialized: true });
  },
}));
