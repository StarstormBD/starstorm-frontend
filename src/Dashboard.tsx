import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  Bell,
  ChevronRight,
  Clock3,
  Database,
  FolderGit2,
  Pause,
  Play,
  Zap,
} from "lucide-react";
import {
  categories,
  day,
  fmt,
  link,
  time,
  useAlerts,
  useApi,
  type Status,
  type WindowRow,
} from "./data";
import { Metric, Repo, State } from "./kit";

const MotionLink = motion.create(Link);
function Activity({ windows }: { windows: WindowRow[] }) {
  const [type, choose] = useState("Events"),
    [hover, focus] = useState(-1);
  const counts = new Map<string, number>();
  for (const w of windows) {
    const date = new Date(w.windowStart).toISOString().slice(0, 13);
    counts.set(
      date,
      (counts.get(date) || 0) +
        (type === "Events"
          ? w.totalEvents
          : w.eventsByType?.[type === "Stars" ? "WatchEvent" : "ForkEvent"] ||
            0),
    );
  }
  const bars = [...counts],
    peak = Math.max(...counts.values(), 1),
    active =
      hover >= 0 && hover < bars.length
        ? hover
        : bars.findIndex((b) => b[1] === peak);
  const max = Math.ceil(peak / 5000) * 5000;
  return (
    <section className="card activity">
      <div className="row">
        <h2>
          <label htmlFor="metric">GitHub activity</label>
        </h2>
        <select
          id="metric"
          aria-label="Hourly metric"
          value={type}
          onChange={(e) => choose(e.target.value)}
        >
          {["Events", "Stars", "Forks"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <small>{day(windows.at(-1)?.windowStart)} · Hourly, UTC</small>
      <div className="bars">
        <div className="axis">
          {[5, 4, 3, 2, 1, 0].map((i) => (
            <span key={i}>{i ? (max * i) / 5000 + "k" : 0}</span>
          ))}
        </div>
        {bars.map(([dt, n], i) => (
          <div
            key={dt}
            className="bar"
            role="img"
            tabIndex={0}
            aria-label={dt + " UTC " + n + " " + type}
            onMouseEnter={() => focus(i)}
            onMouseLeave={() => focus(-1)}
            onFocus={() => focus(i)}
            onBlur={() => focus(-1)}
          >
            <div
              className={active === i ? "selected" : ""}
              style={{ height: (100 * n) / max + "%" }}
            >
              {i === active && (
                <b
                  style={{
                    left: i < 3 ? "0" : i > bars.length - 4 ? "auto" : "50%",
                    right: i > bars.length - 4 ? 0 : "auto",
                    transform:
                      i < 3 || i > bars.length - 4
                        ? "none"
                        : "translateX(-50%)",
                  }}
                >
                  {dt.slice(-2)}h · {fmt(n)}
                </b>
              )}
            </div>
            <small>
              {i % Math.max(1, Math.ceil(bars.length / 8)) === 0
                ? dt.slice(-2)
                : ""}
            </small>
          </div>
        ))}
      </div>
    </section>
  );
}
function Wave() {
  return (
    <svg
      className="wave"
      viewBox="0 0 340 130"
      preserveAspectRatio="none"
      aria-hidden
    >
      {Array.from({ length: 30 }, (_, j) => (
        <path
          key={j}
          fill="none"
          stroke={j % 2 ? "#df94ff" : "#ab87ff"}
          opacity=".54"
          strokeWidth=".9"
          d={
            "M-5 " +
            (48 + j) +
            " Q45 " +
            (-20 + j * 3) +
            " 96 70 T190 " +
            (68 - j) +
            " T274 " +
            (40 + j) +
            " T352 64"
          }
        />
      ))}
      {[14, 24, 43, 31, 76, 57, 96, 67, 44, 62, 27, 16, 9].map((h, i) => (
        <rect
          key={i}
          x={106 + i * 10}
          y={65 - h / 2}
          height={h}
          width={5}
          rx={3}
          fill={i % 3 ? "#fff" : "#ffc9ff"}
          style={{ filter: "drop-shadow(0 0 5px #ffa2ff)" }}
        />
      ))}
    </svg>
  );
}
export default function Dashboard({ connected }: { connected: boolean }) {
  const windows = useApi<WindowRow[]>("playback"),
    alerts = useAlerts(),
    pipeline = useApi<Record<string, number>>("collections"),
    status = useApi<Status>("status", 15000);
  const [index, seek] = useState<number | null>(null),
    [running, play] = useState(false),
    [speed, rate] = useState(50);
  const [snapshot, freeze] = useState<WindowRow[] | null>(null);
  const history = snapshot ?? windows.data ?? [],
    last = history.length - 1;
  useEffect(() => {
    if (!running) return;
    if (index === null || index >= last) {
      play(false);
      return;
    }
    const timer = setTimeout(() => seek(index + 1), 300000 / speed);
    return () => clearTimeout(timer);
  }, [index, running, speed, last]);
  if (!history.length || !alerts.data)
    return (
      <section className="card">
        <State q={windows} empty={!history.length} />
        <State q={alerts} />
      </section>
    );
  const rows = index === null ? history : history.slice(0, index + 1),
    now = rows.at(-1)!,
    cutoff = Date.parse(now.windowStart) + 300000;
  const all = alerts.data.filter(
    (a) => index === null || Date.parse(a.start) < cutoff,
  );
  const active = all.filter(
    (a) => !a.end || (Date.parse(a.end) > cutoff && index !== null),
  );
  const explained = all.filter((a) => a.category).length,
    coverage = all.length ? (100 * explained) / all.length : 0;
  const cats = Object.keys(categories)
    .filter((k) => k !== "unexplained")
    .map((k, id) => ({ k, id, n: all.filter((a) => a.category === k).length }))
    .sort((a, b) => b.n - a.n)
    .filter((x) => x.n > 0)
    .slice(0, 3);
  const top = now.top10Exact || [],
    prev = rows.at(-2)?.top10Exact || [];
  const spike = top[0],
    selected = all.find((a) => a.repo === spike?.repo);
  const sum = rows.reduce((n, w) => n + w.totalEvents, 0),
    source = status.data;
  const rank = (repo: string) => prev.findIndex((r) => r.repo === repo);
  return (
    <>
      <div className="board">
        <div className="stack">
          <div className="metrics">
            <Metric
              name="Events counted"
              icon={<Database />}
              value={sum >= 1e6 ? (sum / 1e6).toFixed(2) + "M" : fmt(sum)}
              sub={
                <>
                  <Clock3 size={15} /> {rows.length} windows
                </>
              }
            />
            <Metric
              name="Repositories"
              icon={<FolderGit2 />}
              value={fmt(pipeline.data?.repos)}
              sub="Total in database"
            />
            <Metric
              name="Trend alerts"
              icon={<Zap />}
              value={fmt(all.length)}
              sub={
                all.filter((a) => a.suspicious).length + " flagged suspicious"
              }
            />
            <Metric
              name="Active alerts"
              icon={<Bell />}
              value={active.length}
              sub={
                <Link to="/alerts?filter=active">
                  View active <ArrowUpRight size={15} />
                </Link>
              }
            />
          </div>
          <div className="middle">
            <Activity windows={rows} />
            <div className="stack">
              <Link to="/alerts" className="card">
                <div className="row">
                  <h2>Alert status</h2>
                  <ChevronRight />
                </div>
                <div className="row status">
                  <div>
                    <p>
                      <i />
                      {all.length - active.length} closed
                    </p>
                    <p>
                      <i className="violet" />
                      {active.length} active
                    </p>
                  </div>
                  <div
                    className="gauge"
                    style={{
                      background:
                        "conic-gradient(from -90deg, #5935e8 " +
                        (180 * active.length) / (all.length || 1) +
                        "deg,#00b66b 0 180deg,transparent 0)",
                    }}
                  />
                </div>
              </Link>
              <section className="card">
                <Link className="row" to="/insights">
                  <h2>Top categories</h2>
                  <ChevronRight />
                </Link>
                <div className="cats">
                  {cats.map((c) => (
                    <Link key={c.k} to={"/alerts?category=" + c.k}>
                      <div
                        className="art"
                        style={{
                          backgroundPosition:
                            (c.id % 3) * 50 +
                            "% " +
                            (c.id >= 3 ? 100 : 0) +
                            "%",
                        }}
                      />
                      {categories[c.k]}
                      <b>{c.n}</b>
                    </Link>
                  ))}
                  {!cats.length && <small>Awaiting classifications</small>}
                </div>
              </section>
            </div>
          </div>
          <section className="card ranking">
            <div className="row">
              <div>
                <h2>Spiking repositories</h2>
                <small>Ranked by attention</small>
              </div>
              <Link to="/repos">
                Explore all <ChevronRight size={15} />
              </Link>
            </div>
            <section className="card player">
              <div className="row">
                <h2>
                  {index === null
                    ? source?.source === "live"
                      ? source.delayed
                        ? "Feed delayed"
                        : "Hourly feed"
                      : "Replay data"
                    : "Playback"}
                </h2>
                <label htmlFor="seek">{time(now.windowStart)} UTC</label>
              </div>
              <div className="controls">
                <button
                  className="purple"
                  aria-label={running ? "Pause" : "Play history"}
                  onClick={() => {
                    if (index === null) freeze(history);
                    if (index === null || index >= last) seek(0);
                    play(!running);
                  }}
                >
                  {running ? <Pause /> : <Play />}
                </button>
                <input
                  id="seek"
                  aria-label="Window"
                  aria-valuetext={time(now.windowStart) + " UTC"}
                  type="range"
                  min="0"
                  max={last}
                  value={index ?? last}
                  onChange={(e) => {
                    freeze(history);
                    seek(+e.target.value);
                    play(false);
                  }}
                />
                <label htmlFor="speed">Speed</label>
                <select
                  id="speed"
                  aria-label="Speed"
                  value={speed}
                  onChange={(e) => rate(+e.target.value)}
                >
                  {[1, 10, 25, 50, 100, 300, 600].map((s) => (
                    <option key={s} value={s}>
                      {s}×
                    </option>
                  ))}
                </select>
              </div>
              {index !== null ? (
                <>
                  <small>Local playback · final classifications</small>
                  <button
                    onClick={() => {
                      freeze(null);
                      seek(null);
                      play(false);
                    }}
                  >
                    Return to latest
                  </button>
                </>
              ) : (
                <small>
                  Play saved windows ·{" "}
                  {source?.speed
                    ? source.speed + "× source replay"
                    : "5 min each"}
                </small>
              )}
            </section>
            <div className="rank header">
              <span>Repository</span>
              <span>5m score</span>
              <span>Change</span>
              <span>Last 12 ranks</span>
              <span>Alert</span>
            </div>
            {top.slice(0, 5).map((r, i) => {
              const delta = rank(r.repo) - i,
                isActive = active.some((a) => a.repo === r.repo);
              return (
                <motion.div
                  layout="position"
                  key={r.repo}
                  className="rank"
                  initial={{ opacity: 0, y: (5 - i) * 44 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                >
                  <Repo name={r.repo} />
                  <b>{r.attention}</b>
                  <span className={delta > 0 ? "positive" : ""}>
                    {rank(r.repo) < 0
                      ? "New"
                      : delta > 0
                        ? "↑ " + delta
                        : delta < 0
                          ? "↓ " + -delta
                          : "—"}
                  </span>
                  <span title="Top ten placements in the last twelve windows">
                    <svg className="spark" viewBox="0 0 100 28" aria-hidden>
                      {rows.slice(-12).map((w, j) => {
                        const n =
                          w.top10Exact?.findIndex((s) => s.repo === r.repo) ??
                          -1;
                        return (
                          <rect
                            key={w.windowStart}
                            x={j * 8}
                            y={n < 0 ? 25 : n * 2.5}
                            width="5"
                            height={n < 0 ? 2 : 27 - n * 2.5}
                            rx="2"
                            fill={n < 0 ? "#d9dce6" : "#00ac6b"}
                          />
                        );
                      })}
                    </svg>
                  </span>
                  <span>
                    <em className={isActive ? "green" : ""}>
                      {isActive ? "Active" : "Quiet"}
                    </em>
                  </span>
                </motion.div>
              );
            })}
            {!top.length && <small>No stars or forks in this window.</small>}
          </section>
        </div>
        <div className="stack right">
          <section className="card overview">
            <div className="row">
              <h2>Alert overview</h2>
              <small>
                <i className={connected ? "" : "offline"} />
                {connected ? "Connected" : "Reconnecting"}
              </small>
            </div>
            <h1>{fmt(all.length)} alerts</h1>
            <small>
              Across {new Set(all.map((a) => a.repo)).size} repositories
            </small>
            <div
              className="ring"
              style={{
                background:
                  "conic-gradient(#00b56d " + coverage + "%, #5631df 0)",
              }}
            >
              <div>
                <strong>{coverage.toFixed(1)}%</strong>Explained
              </div>
            </div>
            <div className="row legend">
              <span>
                <i />
                {explained} explained
              </span>
              <span>
                <i className="violet" />
                {all.length - explained} unexplained
              </span>
            </div>
            <Link className="primary" to="/alerts">
              View alerts
            </Link>
          </section>
          <section className="card">
            <h2>Top attention</h2>
            {spike ? (
              <Link to={link(spike.repo)}>
                <Wave />
                <h2>{spike.repo}</h2>
                <p className="row">
                  <b className="positive">↗ {spike.attention} points</b>
                  <small>
                    {selected?.baseline
                      ? (spike.attention / selected.baseline).toFixed(1) +
                        "× baseline"
                      : time(now.windowStart) + " UTC"}
                  </small>
                </p>
              </Link>
            ) : (
              <small>No activity</small>
            )}
          </section>
        </div>
      </div>
      <section className="card feed">
        <div className="row">
          <h2>Alert feed</h2>
          <small>Start time · UTC</small>
        </div>
        {[...all]
          .sort((a, b) => b.start.localeCompare(a.start))
          .slice(0, 5)
          .map((a) => (
            <MotionLink
              layout="position"
              initial={{ y: 22, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              key={a._id}
              className="row item"
              to={"/alerts?id=" + encodeURIComponent(a._id)}
            >
              <small>{time(a.start)}</small>
              <b>{a.repo}</b>
              <em className={active.includes(a) ? "green" : ""}>
                {active.includes(a) ? "Active" : "Closed"}
              </em>
              <ChevronRight />
            </MotionLink>
          ))}
      </section>
      <State q={status} />
      <State q={windows} />
      <State q={alerts} />
      <State q={pipeline} />
    </>
  );
}
