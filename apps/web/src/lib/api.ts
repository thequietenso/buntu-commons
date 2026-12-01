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
export function useData<T>(
  path: string,
  {
    retainOnRefresh = false,
    refreshKey = 0,
  }: { retainOnRefresh?: boolean; refreshKey?: number } = {},
) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(""),
    [tick, setTick] = useState(0);
  const seq = useRef(0);
  const previousPath = useRef(path);
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    const n = ++seq.current;
    const changed = previousPath.current !== path;
    previousPath.current = path;
    if (!retainOnRefresh || changed) setError("");
    if (!path) {
      setData(null);
      return;
    }
    if (!retainOnRefresh || changed) setData(null);
    request<T>(path)
      .then((d) => {
        if (n === seq.current) {
          setData(d);
          setError("");
        }
      })
      .catch((e) => {
        if (n === seq.current) setError(e.message);
      });
    return () => {
      seq.current++;
    };
  }, [path, tick, refreshKey, retainOnRefresh]);
  return { data, error, refresh };
}
export function post<T>(path: string, body: unknown = {}) {
  return request<T>(path, { method: "POST", body: JSON.stringify(body) });
}

export function useLocations() {
  const [data, setData] = useState<
      import("@buntu-commons/contracts").LocationDto[] | null
    >(null),
    [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const rows: import("@buntu-commons/contracts").LocationDto[] = [];
        let page = 1;
        while (true) {
          const response = await request<
            import("@buntu-commons/contracts").Page<
              import("@buntu-commons/contracts").LocationDto
            >
          >("/locations?page=" + page + "&pageSize=100");
          rows.push(...response.items);
          if (!response.items.length || rows.length >= response.total) break;
          page++;
        }
        if (!cancelled) setData(rows);
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return { data, error };
}
