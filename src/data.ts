import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
export type Score = { repo: string; attention: number };
export type WindowRow = {
  windowStart: string;
  totalEvents: number;
  eventsByType: Record<string, number>;
  top10Exact?: Score[];
};
export type Alert = {
  _id: string;
  repo: string;
  start: string;
  end?: string;
  durationMinutes?: number;
  status: string;
  peakScore: number;
  latestScore: number;
  baseline?: number;
  category?: string;
  reason?: string;
  suspicious?: boolean;
  rule?: string;
  starFarmShare?: number;
};
export type Leader = Score & {
  description?: string;
  peakAttention?: number;
  totalStars: number;
  totalForks: number;
  history: [string, number][];
};
export type Result = { repo: string; label: string; score: number };
export type Pipeline = {
  repos: Record<string, number>;
  alerts: Record<string, number>;
  events: number;
  windows: number;
  repoWindows: number;
  baselines: number;
  latestWindowEnd: string;
  eventsPerSecond: number;
  watermarkLagSeconds: number;
  evalRuns: number;
  insights: number;
};
export type Status = {
  source: string;
  speed?: number;
  githubTime?: string;
  updatedAt?: string;
  delayed?: boolean;
  lastFile?: string;
};
export async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch("/api/" + path, { signal });
  if (!r.ok)
    throw Error(
      r.status === 404
        ? "No record available."
        : "Unable to load " + path.split("?")[0] + " (" + r.status + ").",
    );
  return r.json();
}
export function useApi<T>(path: string, interval = 60000) {
  return useQuery({
    queryKey: [path],
    queryFn: ({ signal }) => get<T>(path, signal),
    enabled: !!path,
    refetchInterval: interval || false,
  });
}
export function useAlerts() {
  return useQuery({
    queryKey: ["alerts"],
    queryFn: async ({ signal }) => {
      const items: Alert[] = [];
      while (true) {
        const page = await get<{ items: Alert[]; total: number }>(
          "alerts?limit=500&offset=" + items.length,
          signal,
        );
        items.push(...page.items);
        if (items.length >= page.total || !page.items.length) break;
      }
      return [...new Map(items.map((a) => [a._id, a])).values()];
    },
    refetchInterval: 60000,
  });
}
export function useSocket() {
  const qc = useQueryClient(),
    [connected, set] = useState(false),
    [notice, notify] = useState<Alert>();
  useEffect(() => {
    let stop = false,
      retry = 0,
      ws: WebSocket,
      timer = 0,
      flush = 0;
    const dirty = new Set<string>();
    function connect() {
      ws = new WebSocket(
        (location.protocol === "https:" ? "wss://" : "ws://") +
          location.host +
          "/api/ws",
      );
      ws.onmessage = (e) => {
        const { type, data } = JSON.parse(e.data);
        if (type === "ready") {
          set(true);
          retry = 0;
          qc.invalidateQueries();
          return;
        }
        if (type === "status") {
          qc.setQueryData(["status"], data);
          return;
        }
        if (type === "alert") {
          const current = qc.getQueryData<Alert[]>(["alerts"]);
          if (!current && data.status === "active") notify(data);
          if (current) {
            if (
              !current.some((x) => x._id === data._id) &&
              data.status === "active"
            )
              notify(data);
            qc.setQueryData(
              ["alerts"],
              [data, ...current.filter((x) => x._id !== data._id)],
            );
          }
          dirty.add("alerts");
        }
        for (const k of [
          "playback",
          "pipeline",
          "leaderboard",
          "repos",
          "collections",
          "timeline",
        ])
          dirty.add(k);
        if (!flush)
          flush = window.setTimeout(() => {
            flush = 0;
            const keys = [...dirty];
            dirty.clear();
            qc.invalidateQueries(
              {
                predicate: (q) =>
                  keys.some((k) => String(q.queryKey[0]).startsWith(k)),
                refetchType: "active",
              },
              { cancelRefetch: false },
            );
          }, 450);
      };
      ws.onclose = () => {
        set(false);
        if (!stop)
          timer = window.setTimeout(
            connect,
            Math.min(15000, 1000 * 2 ** retry++),
          );
      };
    }
    connect();
    return () => {
      stop = true;
      clearTimeout(timer);
      clearTimeout(flush);
      ws.close();
    };
  }, [qc]);
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => notify(undefined), 6500);
      return () => clearTimeout(id);
    }
  }, [notice]);
  return { connected, notice };
}
export const fmt = (n?: number) =>
  n == null ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: 2 });
export const time = (s?: string) =>
  s ? new Date(s).toISOString().slice(11, 16) : "—";
export const day = (s?: string) =>
  s
    ? new Date(s).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—";
export const link = (repo: string) =>
  "/repos/" + repo.split("/").map(encodeURIComponent).join("/");
export const categories: Record<string, string> = {
  learning_resource: "Learning",
  dev_tool: "Dev tools",
  ai_agent: "AI agents",
  mcp_server_or_claude_skill: "MCP & skills",
  security: "Security",
  other: "Other",
  unexplained: "Unexplained",
};
