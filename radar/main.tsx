import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  BrowserRouter,
  Route,
  Routes,
  NavLink,
  Link,
  useNavigate,
  useLocation,
} from "react-router-dom";
import { MotionConfig, motion, AnimatePresence } from "motion/react";
import {
  LayoutGrid,
  CodeXml,
  ChartNoAxesColumnIncreasing,
  Bell,
  Network,
  Box,
  Database,
  Workflow,
  Search,
  Play,
  Pause,
  History,
  Star,
  TrendingUp,
  BookOpen,
  Terminal,
  BrainCircuit,
  Shield,
  Blocks,
  Plug,
  Users,
  ChevronRight,
  Activity,
  Radio,
  Menu,
  X,
} from "lucide-react";
import {
  client,
  useStream,
  useData,
  useAlerts,
  Stats,
  Point,
  Alert,
  fmt,
  date,
  time,
  compact,
  repoPath,
  pretty,
} from "./data";
import { Spark, Bars, Empty, Loading, More, Panel, RepoLink } from "./shared";
import { Alerts, Repos, Profile, MapView } from "./explore";
import { Insights, Accuracy, Collections, Pipeline } from "./analysis";
import "@fontsource-variable/plus-jakarta-sans";
import "./style.css";
const menu = [
  ["", "Dashboard", LayoutGrid],
  ["repositories", "Repositories", CodeXml],
  ["insights", "Insights", ChartNoAxesColumnIncreasing],
  ["alerts", "Alerts", Bell],
  ["map", "Similarity map", Network],
  ["collections", "Collections", Box],
  ["accuracy", "Accuracy lab", Activity],
  ["pipeline", "Pipeline", Workflow],
] as const;
function App() {
  const { online, notice } = useStream(),
    navigate = useNavigate(),
    location = useLocation();
  const stats = useData<Stats>("pipeline"),
    windows = useData<{ items: Point[] }>("timeline"),
    alerts = useAlerts();
  const [expanded, expand] = useState(false),
    search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    expand(false);
    window.scrollTo(0, 0);
    document.title =
      (menu.find(([p]) => p === location.pathname.split("/")[1])?.[1] ||
        "StarStorm") + " · StarStorm";
  }, [location.pathname]);
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        search.current?.focus();
      }
      if (e.key === "Escape") expand(false);
    }
    addEventListener("keydown", keyboard);
    return () => removeEventListener("keydown", keyboard);
  }, []);
  return (
    <div className="shell">
      <a className="skip" href="#content">
        Skip navigation
      </a>
      <aside className={expanded ? "open" : ""}>
        <Link className="brand" aria-label="StarStorm home" to="/">
          <svg width="36" height="36" viewBox="0 0 40 40">
            <path
              d="M5 32Q9 11 29 11M12 34Q14 21 27 16"
              fill="none"
              stroke="white"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <Star x="19" y="3" width="17" height="17" fill="white" />
          </svg>
        </Link>
        <nav>
          {menu.map(([url, name, Icon]) => (
            <NavLink
              to={"/" + url}
              key={url}
              aria-label={name}
              onClick={() => expand(false)}
            >
              <Icon />
              <span>{name}</span>
            </NavLink>
          ))}
        </nav>
        <button
          className="toggle"
          aria-label="Toggle navigation"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          {expanded ? <X /> : <Menu />}
        </button>
      </aside>
      <header>
        <Link to="/" className="wordmark">
          StarStorm<small>GitHub Trend Radar</small>
        </Link>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate(
              "/repositories?q=" +
                encodeURIComponent(search.current!.value.trim()),
            );
            search.current!.value = "";
          }}
        >
          <Search size={20} />
          <input
            type="search"
            ref={search}
            aria-label="Search repositories"
            placeholder="Search repositories"
            maxLength={100}
          />
          <kbd>Ctrl K</kbd>
        </form>
        <Link className="bell" to="/alerts" aria-label="View alerts">
          <Bell />
          {!!stats.data?.alerts.active && <i />}
        </Link>
        <div className="person">
          <b>OM</b>
          <span>
            Omar<small>Workspace</small>
          </span>
        </div>
      </header>
      <main id="content">
        {notice && (
          <Link to="/alerts" className="toast" role="status">
            {notice}
          </Link>
        )}
        {!online && (
          <div role="status" className="offline">
            Connecting to updates · Results refresh every minute
          </div>
        )}
        <Routes>
          <Route
            path="/"
            element={
              stats.data && windows.data && alerts.data ? (
                <Dashboard
                  stats={stats.data}
                  windows={windows.data.items}
                  alerts={alerts.data}
                  online={online && !stats.error && !alerts.error}
                />
              ) : (
                <Loading error={stats.error || windows.error || alerts.error} />
              )
            }
          />
          <Route path="/alerts" element={<Alerts />} />
          <Route path="/repositories" element={<Repos />} />
          <Route path="/repositories/:owner/:name" element={<Profile />} />
          <Route path="/map" element={<MapView />} />
          <Route path="/insights" element={<Insights />} />
          <Route path="/accuracy" element={<Accuracy />} />
          <Route path="/collections" element={<Collections />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="*" element={<Link to="/">Back to dashboard</Link>} />
        </Routes>
      </main>
    </div>
  );
}
const icons: Record<string, typeof Star> = {
  learning_resource: BookOpen,
  dev_tool: Terminal,
  ai_agent: BrainCircuit,
  security: Shield,
  mcp_server_or_claude_skill: Plug,
  other: Blocks,
};
const names: Record<string, string> = {
  learning_resource: "Learning",
  dev_tool: "Dev tools",
  ai_agent: "AI agents",
  mcp_server_or_claude_skill: "MCP tools",
};
function Dashboard({
  stats: s,
  windows,
  alerts,
  online,
}: {
  stats: Stats;
  windows: Point[];
  alerts: Alert[];
  online: boolean;
}) {
  const [index, setIndex] = useState<number | null>(null),
    [playing, play] = useState(false),
    [speed, setSpeed] = useState(100),
    [period, setPeriod] = useState("Hourly"),
    [sort, setSort] = useState("Active first");
  const playback = index != null;
  const data = playback ? windows.slice(0, index + 1) : windows;
  const stamp = data.at(-1)?.windowStart;
  const end = Date.parse(stamp || "") + 300000;
  useEffect(() => {
    if (!playing || index == null) return;
    if (index >= windows.length - 1) {
      play(false);
      return;
    }
    const id = setTimeout(() => setIndex(index + 1), 300000 / speed);
    return () => clearTimeout(id);
  }, [playing, index, speed, windows.length]);
  const list = playback
    ? alerts
        .filter((a) => Date.parse(a.start) < end)
        .map((a) => ({
          ...a,
          status: a.end && Date.parse(a.end) <= end ? "closed" : "active",
        }))
    : alerts;
  const active = list.filter((a) => a.status === "active").length;
  const cats: Record<string, number> = {};
  for (const a of list)
    if (a.category) cats[a.category] = (cats[a.category] || 0) + 1;
  const explained = Object.values(cats).reduce((a, b) => a + b, 0),
    pct = list.length ? (explained / list.length) * 100 : 0;
  const chart: Record<string, number> = {};
  for (const w of period === "Hourly" ? data : data.slice(-12)) {
    const h = period === "Hourly" ? w.windowStart.slice(0, 13) : w.windowStart;
    chart[h] = (chart[h] || 0) + (w.totalEvents || 0);
  }
  const ranked = [...list].sort(
    (a, b) =>
      (sort === "Active first"
        ? Number(b.status === "active") - Number(a.status === "active")
        : 0) ||
      (sort === "Newest"
        ? b.start.localeCompare(a.start)
        : b.peakScore - a.peakScore) ||
      b.start.localeCompare(a.start),
  );
  const top = ranked
    .filter((a, i) => ranked.findIndex((b) => b.repo === a.repo) === i)
    .slice(0, 5);
  const best = top[0];
  const history =
    useData<(Point & { top10Exact?: { repo: string; attention: number }[] })[]>(
      "playback",
    );
  const trace = (repo: string) =>
    (history.data || [])
      .filter((w) => !playback || Date.parse(w.windowStart) < end)
      .slice(-24)
      .map((w) => w.top10Exact?.find((r) => r.repo === repo)?.attention || 0);
  const events = playback
    ? data.reduce((n, p) => n + (p.totalEvents || 0), 0)
    : s.events;
  const kpis = [
    {
      title: "Events processed",
      num: compact(events),
      sub: playback
        ? "Historical playback"
        : s.source === "replay"
          ? "Replay · " + s.speed + "×"
          : "GitHub archive",
      I: Database,
      url: "/pipeline",
    },
    {
      title: playback ? "Windows" : "Repositories",
      num: fmt(playback ? data.length : s.repos.total),
      sub: playback
        ? "Five minutes each"
        : compact(s.repos.embedded) + " searchable",
      I: CodeXml,
      url: playback ? "/pipeline" : "/repositories",
    },
    {
      title: "Trend alerts",
      num: fmt(list.length),
      sub: fmt(new Set(list.map((a) => a.repo)).size) + " repositories",
      I: TrendingUp,
      url: "/alerts",
    },
    {
      title: "Active alerts",
      num: fmt(active),
      sub:
        "At " +
        time(playback ? new Date(end).toISOString() : s.latestWindowEnd) +
        " UTC",
      I: Bell,
      url: "/alerts?filter=active",
    },
  ];
  return (
    <>
      {playback && (
        <div className="player card">
          <button
            aria-label={playing ? "Pause" : "Play"}
            onClick={() => {
              if (index === windows.length - 1) setIndex(0);
              play(!playing);
            }}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <b>History · {time(stamp)} UTC</b>
          <input
            aria-label="Replay position"
            type="range"
            min={0}
            max={windows.length - 1}
            value={index}
            onChange={(e) => setIndex(+e.target.value)}
          />
          <select
            aria-label="Speed"
            value={speed}
            onChange={(e) => setSpeed(+e.target.value)}
          >
            {[1, 10, 25, 50, 100, 300, 600].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              play(false);
              setIndex(null);
            }}
          >
            Exit playback
          </button>
          <small>
            Recorded windows · scores and categories are final values
          </small>
        </div>
      )}
      <div className="dash">
        <div className="left">
          <div className="kpis">
            {kpis.map(({ title, num, sub, I, url }) => (
              <Link to={url} key={title} className="card kpi">
                <span>
                  <I size={19} />
                  {title}
                </span>
                <motion.b
                  key={num}
                  initial={{ opacity: 0.55 }}
                  animate={{ opacity: 1 }}
                >
                  {num}
                </motion.b>
                <small>{sub}</small>
              </Link>
            ))}
          </div>
          <div className="center">
            <Panel
              cls="activity"
              title="GitHub activity"
              action={
                <select
                  aria-label="Time grouping"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                >
                  <option>Hourly</option>
                  <option>5 minutes</option>
                </select>
              }
            >
              <div className="line">
                <span>{date(stamp)} · UTC</span>
                {!playback && windows.length > 0 && (
                  <button
                    className="link"
                    onClick={() => {
                      setIndex(0);
                      play(true);
                    }}
                  >
                    <History size={15} />
                    Playback
                  </button>
                )}
              </div>
              <Bars
                bars={Object.entries(chart).map(([k, value]) => ({
                  name: k.slice(11, 16) + (period === "Hourly" ? ":00" : ""),
                  value,
                }))}
              />
            </Panel>
            <div className="side">
              <Panel
                title="Alert status"
                action={<More to="/alerts" label="All alerts" />}
              >
                <div className="line">
                  <div>
                    <p>
                      <i className="dot green" />
                      {list.length - active} closed
                    </p>
                    <p>
                      <i className="dot" />
                      {active} active
                    </p>
                  </div>
                  <div
                    className="arc"
                    style={
                      {
                        "--ratio":
                          (list.length ? (active / list.length) * 180 : 0) +
                          "deg",
                      } as React.CSSProperties
                    }
                  />
                </div>
              </Panel>
              <Panel
                title="Top categories"
                action={<More to="/insights" label="Insights" />}
              >
                <div className="cats">
                  {Object.entries(cats)
                    .filter(([c]) => c !== "other")
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 3)
                    .map(([c, n]) => {
                      const Icon = icons[c] || Blocks;
                      return (
                        <Link to={"/alerts?category=" + c} key={c}>
                          <span>
                            <Icon />
                          </span>
                          {names[c] || pretty(c)}
                          <b>{n}</b>
                        </Link>
                      );
                    })}
                  {!explained && <Empty>No classifications yet</Empty>}
                </div>
              </Panel>
            </div>
          </div>
          <Panel
            title="Spiking repositories"
            cls="spikes"
            action={
              <select
                aria-label="Rank by"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option>Active first</option>
                <option>Peak score</option>
                <option>Newest</option>
              </select>
            }
          >
            <div className="spike head">
              <span>Repository</span>
              <span>Peak score</span>
              <span title="Score in the window’s top 10. Unranked windows are shown at zero.">
                Top 10 trend
              </span>
              <span>Status</span>
            </div>
            <AnimatePresence initial={false}>
              {top.map((a) => (
                <motion.div
                  className="spike"
                  layout="position"
                  initial={{ y: 70, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.45 }}
                  key={a.repo}
                >
                  <RepoLink repo={a.repo} />
                  <b>{fmt(a.peakScore)}</b>
                  <span>
                    <Spark values={trace(a.repo)} />
                  </span>
                  <span className={"pill " + a.status}>{a.status}</span>
                </motion.div>
              ))}
            </AnimatePresence>
            {!top.length && <Empty>No spikes in this interval</Empty>}
          </Panel>
        </div>
        <div className="right">
          <Panel
            title="Alert overview"
            action={
              <small>
                <i className={"dot " + (online ? "green" : "")} />
                {online ? "Connected" : "Offline"}
              </small>
            }
          >
            <h3>{fmt(list.length)} alerts</h3>
            <small>
              Across {new Set(list.map((a) => a.repo)).size} repositories
            </small>
            <div
              className="donut"
              style={{
                background:
                  "conic-gradient(#00b76c " + pct + "%,var(--purple) 0)",
              }}
            >
              <div>
                <b>{pct.toFixed(1)}%</b>Explained
              </div>
            </div>
            <div className="line">
              <span>
                <i className="dot green" />
                {explained} explained
              </span>
              <span>
                <i className="dot" />
                {list.length - explained} unexplained
              </span>
            </div>
            <Link className="primary" to="/alerts">
              View alerts
            </Link>
          </Panel>
          <Panel
            title={
              sort === "Newest"
                ? "Latest spike"
                : best?.status === "active" && sort === "Active first"
                  ? "Top active spike"
                  : "Top spike"
            }
          >
            {best ? (
              <Link to={repoPath(best.repo)}>
                <div className="wave">
                  <svg viewBox="0 0 300 120" preserveAspectRatio="none">
                    {Array.from({ length: 27 }, (_, i) => (
                      <path
                        key={i}
                        d={`M-5 ${38 + i} C72 ${i * 5 - 10} 92 ${125 - i * 3} 150 60 S245 ${10 + i * 4} 310 ${82 - i}`}
                        stroke="#cd9fff"
                        strokeWidth=".9"
                        opacity=".54"
                        fill="none"
                      />
                    ))}
                    {[16, 32, 52, 26, 66, 86, 45, 27, 42, 17].map((h, i) => (
                      <rect
                        key={i}
                        x={105 + i * 9}
                        y={60 - h / 2}
                        width="5"
                        height={h}
                        rx="3"
                        fill="white"
                      />
                    ))}
                  </svg>
                </div>
                <strong className="featured">{best.repo}</strong>
                <div className="line">
                  <b>
                    <TrendingUp size={18} />
                    {best.baseline
                      ? fmt(best.peakScore / best.baseline) + "× baseline"
                      : fmt(best.peakScore) + " peak points"}
                  </b>
                  {time(best.start)} UTC
                </div>
              </Link>
            ) : (
              <Empty />
            )}
          </Panel>
          <Panel
            title="Recent alerts"
            action={
              <Link to="/alerts">
                <ChevronRight />
              </Link>
            }
          >
            {[...list]
              .sort((a, b) => b.start.localeCompare(a.start))
              .slice(0, 3)
              .map((a) => (
                <Link
                  className="row"
                  key={a._id}
                  to={"/alerts?id=" + encodeURIComponent(a._id)}
                >
                  {a.repo}
                  <small>{time(a.start)}</small>
                </Link>
              ))}
          </Panel>
        </div>
      </div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </MotionConfig>
  </QueryClientProvider>,
);
