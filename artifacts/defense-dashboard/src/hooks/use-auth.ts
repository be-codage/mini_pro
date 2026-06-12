import { create } from "zustand";
import { setAuthTokenGetter } from "@workspace/api-client-react";

interface AuthState {
  token: string | null;
  setToken: (token: string | null) => void;
}

export const useAuthStore = create<AuthState>((set) => {
  const initialToken = localStorage.getItem("defense_token");
  
  // Initialize the auth token getter
  setAuthTokenGetter(() => localStorage.getItem("defense_token"));

  return {
    token: initialToken,
    setToken: (token) => {
      if (token) {
        localStorage.setItem("defense_token", token);
      } else {
        localStorage.removeItem("defense_token");
      }
      set({ token });
    },
  };
});