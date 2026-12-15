import { useEffect, useState } from "react";
import { QueryClient, useQuery } from "@tanstack/react-query";
export type Alert = {
  _id: string;
  repo: string;
  start: string;
  end?: string;
  status: string;
  reason?: string;
  category?: string;
  suspicious?: boolean;
  baseline?: number;
  latestScore?: number;
  peakScore: number;
  durationMinutes?: number;
  rule?: string;
};
export type Point = {
  windowStart: string;
  totalEvents?: number;
  eventsByType: Record<string, number>;
  topRepo?: string;
  topAttention?: number;
};
export type Repo = {
  repo: string;
  description?: string;
  totalStars?: number;
  totalForks?: number;
  peakAttention?: number;
  attention?: number;
  score?: number;
  history?: [string, number][];
};
export type Stats = {
  source?: string;
  speed?: number;
  githubTime?: string;
  latestWindowEnd?: string;
  events: number;
  windows: number;
  eventsPerSecond?: number;
  repoWindows: number;
  repos: { total: number; embedded: number; fetched: number };
  alerts: { total: number; explained: number; active: number };
  evalRuns: number;
  insights: number;
  baselines: number;
};
export const client = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 15000, refetchInterval: 60000 },
  },
});
export async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch("/api/" + path, { signal });
  if (!res.ok)
    throw Error(
      res.status === 404
        ? "No matching record"
        : "Could not load " + path.split("?")[0] + " (" + res.status + ")",
    );
  return res.json();
}
export function useData<T>(path: string, enabled = true) {
  return useQuery({
    queryKey: [path],
    queryFn: ({ signal }) => get<T>(path, signal),
    enabled,
  });
}
export function useAlerts() {
  return useQuery({
    queryKey: ["alerts"],
    queryFn: async ({ signal }) => {
      const rows: Alert[] = [];
      while (true) {
        const page = await get<{ total: number; items: Alert[] }>(
          "alerts?limit=500&offset=" + rows.length,
          signal,
        );
        rows.push(...page.items);
        if (!page.items.length || rows.length >= page.total) break;
      }
      return [...new Map(rows.map((a) => [a._id, a])).values()];
    },
  });
}
export function useStream() {
  const [online, setOnline] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let socket: WebSocket,
      done = false,
      retry: number,
      flush = 0,
      hide = 0;
    const refresh = () => {
      if (!flush)
        flush = window.setTimeout(() => {
          flush = 0;
          client.invalidateQueries(
            {
              predicate: (q) =>
                /^(playback|alerts|timeline|pipeline|leaderboard|repos|collections|status)/.test(
                  String(q.queryKey[0]),
                ),
            },
            { cancelRefetch: false },
          );
        }, 900);
    };
    function connect() {
      socket = new WebSocket(
        (location.protocol === "https:" ? "wss://" : "ws://") +
          location.host +
          "/api/ws",
      );
      socket.onopen = () => {
        setOnline(true);
        client.invalidateQueries();
      };
      socket.onmessage = (e) => {
        const { type, data } = JSON.parse(e.data);
        if (type === "alert") {
          const before = client.getQueryData<Alert[]>(["alerts"]);
          if (before) {
            const old = before.find((a) => a._id === data._id);
            client.setQueryData(
              ["alerts"],
              [data, ...before.filter((a) => a._id !== data._id)],
            );
            if (!old || old.status !== data.status) {
              setNotice(data.repo + " · " + data.status);
              clearTimeout(hide);
              hide = window.setTimeout(() => setNotice(""), 4500);
            }
          }
        }
        refresh();
      };
      socket.onclose = () => {
        setOnline(false);
        if (!done) retry = window.setTimeout(connect, 3000);
      };
    }
    connect();
    return () => {
      done = true;
      clearTimeout(retry);
      clearTimeout(flush);
      clearTimeout(hide);
      socket.close();
    };
  }, []);
  return { online, notice };
}
export const fmt = (v?: number | null) =>
  v == null ? "—" : v.toLocaleString("en-US", { maximumFractionDigits: 2 });
export const compact = (n: number) =>
  n.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 });
export const time = (v?: string) =>
  v ? new Date(v).toISOString().slice(11, 16) : "—";
export const date = (v?: string) =>
  v
    ? new Date(v).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—";
export const pretty = (v?: string) =>
  v
    ? v.replaceAll("_", " ").replace(/^./, (s) => s.toUpperCase())
    : "Unexplained";
export const repoPath = (repo: string) =>
  "/repositories/" + repo.split("/").map(encodeURIComponent).join("/");
