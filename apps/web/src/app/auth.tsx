import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { AuthResponse, UserDto } from "@buntu-commons/contracts";
import { post, setAccessToken } from "../lib/api";
const Auth = createContext<{
  user: UserDto | null;
  login: (email: string, password: string, name?: string) => Promise<void>;
  logout: () => void;
}>({ user: null, login: async () => {}, logout: () => {} });
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  function logout() {
    setAccessToken("");
    setUser(null);
  }
  useEffect(() => {
    window.addEventListener("auth-expired", logout);
    return () => window.removeEventListener("auth-expired", logout);
  }, []);
  async function login(email: string, password: string, name?: string) {
    const r = await post<AuthResponse>(
      name ? "/auth/register" : "/auth/login",
      { email, password, ...(name ? { name } : {}) },
    );
    setAccessToken(r.accessToken);
    setUser(r.user);
  }
  return (
    <Auth.Provider value={{ user, login, logout }}>{children}</Auth.Provider>
  );
}
export const useAuth = () => useContext(Auth);
