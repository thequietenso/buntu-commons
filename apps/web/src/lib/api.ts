import { useCallback, useEffect, useRef, useState } from "react";
let accessToken = "";
export function setAccessToken(token: string) {
  accessToken = token;
}
export async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const r = await fetch("/api/v1" + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: "Bearer " + accessToken } : {}),
      ...options.headers,
    },
  });
  const data = await r.json();
  if (!r.ok) {
    if (r.status === 401) window.dispatchEvent(new Event("auth-expired"));
    throw new Error(data.message ?? "Request failed");
  }
  return data;
}
export function useData<T>(path: string) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(""),
    [tick, setTick] = useState(0);
  const seq = useRef(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    const n = ++seq.current;
    setError("");
    if (!path) {
      setData(null);
      return;
    }
    setData(null);
    request<T>(path)
      .then((d) => {
        if (n === seq.current) setData(d);
      })
      .catch((e) => {
        if (n === seq.current) setError(e.message);
      });
    return () => {
      seq.current++;
    };
  }, [path, tick]);
  return { data, error, refresh };
}
export function post<T>(path: string, body: unknown = {}) {
  return request<T>(path, { method: "POST", body: JSON.stringify(body) });
}
