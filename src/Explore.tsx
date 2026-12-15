import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import {
  categories,
  day,
  fmt,
  link,
  time,
  useAlerts,
  useApi,
  type Leader,
  type Result,
  type Alert,
} from "./data";
import { Metric, Repo, Spark, State, Title, useFocus } from "./kit";
import { Plot, Chart } from "./Chart";

export function Alerts() {
  const [params, set] = useSearchParams(),
    filter = params.get("filter") || "all",
    cat = params.get("category") || "",
    id = params.get("id") || "";
  const q = useAlerts(),
    [search, query] = useState(""),
    ref = useFocus(id);
  const items = (q.data || [])
    .filter(
      (a) =>
        (filter === "all" ||
          a.status === filter ||
          (filter === "suspicious" && a.suspicious)) &&
        (!cat || cat === (a.category || "unexplained")) &&
        a.repo.toLowerCase().includes(search.toLowerCase()),
    )
    .sort((a, b) => b.start.localeCompare(a.start));
  const a = items.find((x) => x._id === id) || items[0];
  const history = useApi<RecordView>(a ? link(a.repo).slice(1) : "");
  const segment =
    history.data?.history.filter(
      (w) =>
        a &&
        Date.parse(w.windowStart) >= Date.parse(a.start) - 900000 &&
        (!a.end || Date.parse(w.windowStart) <= Date.parse(a.end) + 900000),
    ) || [];
  return (
    <>
      <Title>Alerts</Title>
      <div className="tools">
        {["all", "active", "closed", "suspicious"].map((f) => (
          <button
            key={f}
            className={filter === f ? "purple" : ""}
            onClick={() => set({ filter: f, category: cat })}
          >
            {f}
          </button>
        ))}
        <select
          value={cat}
          aria-label="Alert category"
          onChange={(e) => set({ filter, category: e.target.value })}
        >
          <option value="">All categories</option>
          {Object.entries(categories).map(([k, n]) => (
            <option key={k} value={k}>
              {n}
            </option>
          ))}
        </select>
        <input
          placeholder="Filter by repository"
          aria-label="Filter by repository"
          value={search}
          onChange={(e) => query(e.target.value)}
        />
      </div>
      <div className="split">
        <section className="card">
          <h2>Alert timeline · {items.length}</h2>
          <State q={q} empty={!items.length} />
          <div className="scroll">
            {items.map((r) => (
              <button
                key={r._id}
                className={"row item " + (r === a ? "current" : "")}
                onClick={() => set({ filter, category: cat, id: r._id })}
              >
                <span>
                  <b>{r.repo}</b>
                  <small>
                    {day(r.start)} · {time(r.start)} UTC · {r.peakScore} peak
                  </small>
                </span>
                <em className={r.status === "active" ? "green" : ""}>
                  {r.suspicious ? "Flagged · " : ""}
                  {r.status}
                </em>
              </button>
            ))}
          </div>
        </section>
        {a && (
          <div ref={ref}>
            <section className="card detail">
              <Repo name={a.repo} />
              <h3>Why it triggered</h3>
              <div className="facts">
                <span>
                  Peak<b>{fmt(a.peakScore)}</b>
                </span>
                <span>
                  Baseline<b>{fmt(a.baseline)}</b>
                </span>
                <span>
                  Threshold¹
                  <b>
                    {a.rule === "fixed"
                      ? 20
                      : fmt(Math.ceil(Math.max(10, 5 * (a.baseline || 0))))}
                  </b>
                </span>
              </div>
              <small>
                ¹ Based on pipeline defaults ·{" "}
                {a.rule === "fixed"
                  ? "Fixed score"
                  : a.baseline == null
                    ? "No baseline, minimum 10"
                    : "At least 10 points and 5× baseline"}
              </small>
              {segment.length > 1 && (
                <div className="episode">
                  <small>
                    Attention around this alert · active windows, UTC
                  </small>
                  <Plot
                    names={segment.map((w) => time(w.windowStart))}
                    values={segment.map((w) => w.attention)}
                    label="Attention"
                    base={a.baseline}
                  />
                </div>
              )}
              <h3>AI context</h3>
              <em>{categories[a.category || "unexplained"]}</em>
              <p>{a.reason || "No explanation recorded for this alert."}</p>
              <p className="row">
                Duration <b>{fmt(a.durationMinutes)} min</b>
              </p>
              <p className="row">
                Star-farm share{" "}
                <b>
                  {a.starFarmShare == null
                    ? "—"
                    : fmt(a.starFarmShare * 100) + "%"}
                </b>
              </p>
              <Link className="primary" to={link(a.repo)}>
                View repository <ArrowUpRight size={17} />
              </Link>
            </section>
          </div>
        )}
      </div>
    </>
  );
}
function Matches({ items }: { items: Result[] }) {
  return (
    <>
      {items.map((r) => (
        <div className="row item" key={r.repo}>
          <Repo name={r.repo} />
          <span>
            <b>{fmt(r.score * 100)}%</b>
            <small>{r.label}</small>
          </span>
        </div>
      ))}
    </>
  );
}
export function Repos() {
  const [params, set] = useSearchParams(),
    q = params.get("q") || "",
    semantic = params.get("mode") === "semantic";
  const [sort, order] = useState<"attention" | "totalStars" | "totalForks">(
    "attention",
  );
  const search = useApi<{ results: Result[]; candidates: number }>(
    q && semantic ? "search?q=" + encodeURIComponent(q) : "",
  );
  const names = useApi<{ items: Leader[] }>(
    q && !semantic ? "lookup?limit=20&q=" + encodeURIComponent(q) : "",
  );
  const leaders = useApi<{ items: Leader[] }>(q ? "" : "leaderboard?limit=100");
  const rows = [...(leaders.data?.items || [])].sort(
    (a, b) => b[sort] - a[sort],
  );
  return (
    <>
      <Title>Repositories</Title>
      <form
        className="tools"
        key={q + semantic}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          set({ q: String(f.get("q")).trim(), mode: String(f.get("mode")) });
        }}
      >
        <select
          name="mode"
          aria-label="Search type"
          defaultValue={semantic ? "semantic" : "name"}
        >
          <option value="name">Name</option>
          <option value="semantic">Semantic</option>
        </select>
        <input
          name="q"
          aria-label="Find repositories"
          defaultValue={q}
          maxLength={100}
          placeholder="Enter a name or describe a project"
        />
        <button className="purple">Search</button>
        {q && <Link to="/repos">Clear</Link>}
      </form>
      {q ? (
        <section className="card">
          <h2>
            {semantic
              ? "Similar projects · " +
                fmt(search.data?.candidates) +
                " candidates"
              : "Name matches · up to 20"}
          </h2>
          {semantic ? (
            <>
              <State q={search} empty={!search.data?.results.length} />
              <Matches items={search.data?.results || []} />
            </>
          ) : (
            <>
              <State q={names} empty={!names.data?.items.length} />
              {names.data?.items.map((r) => (
                <div key={r.repo} className="item">
                  <Repo name={r.repo} />
                  <p>{r.description}</p>
                </div>
              ))}
            </>
          )}
        </section>
      ) : (
        <section className="card">
          <div className="row">
            <h2>Top 100 by attention</h2>
            <select
              aria-label="Sort leaders"
              value={sort}
              onChange={(e) => order(e.target.value as typeof sort)}
            >
              <option value="attention">Attention</option>
              <option value="totalStars">Stars</option>
              <option value="totalForks">Forks</option>
            </select>
          </div>
          <State q={leaders} empty={!rows.length} />
          <div className="table">
            <table>
              <thead>
                <tr>
                  {[
                    "Repository",
                    "Stars",
                    "Forks",
                    "Attention",
                    "Activity",
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.repo}>
                    <td>
                      <Repo name={r.repo} />
                    </td>
                    <td>{fmt(r.totalStars)}</td>
                    <td>{fmt(r.totalForks)}</td>
                    <td>{fmt(r.attention)}</td>
                    <td>
                      <Spark values={r.history.map((h) => h[1])} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
type Detail = Leader & {
  baseline?: { meanAttention: number };
  alerts: Alert[];
  topics?: string[];
  readme?: string;
  searchable: boolean;
};
type RecordView = Omit<Detail, "history"> & {
  history: { windowStart: string; attention: number }[];
};
export function DetailPage() {
  const { owner, name } = useParams(),
    repo = owner + "/" + name,
    path = link(repo).slice(1);
  const q = useApi<RecordView>(path),
    r = q.data,
    s = useApi<{ results: Result[] }>(r?.searchable ? path + "/similar" : "");
  if (!r) return <State q={q} />;
  const history = r.history;
  return (
    <>
      <Title
        right={
          <a
            target="_blank"
            rel="noreferrer"
            href={"https://github.com/" + repo}
          >
            GitHub ↗
          </a>
        }
      >
        {repo}
      </Title>
      <p>{r.description}</p>
      {r.readme && (
        <details className="card">
          <summary>README · plain text</summary>
          <pre>{r.readme}</pre>
        </details>
      )}
      <div className="tools">
        {r.topics?.slice(0, 8).map((t) => (
          <em key={t}>{t}</em>
        ))}
      </div>
      <div className="metrics three">
        <Metric name="Stars gained" value={fmt(r.totalStars)} />
        <Metric name="Forks gained" value={fmt(r.totalForks)} />
        <Metric
          name="Peak attention"
          value={fmt(r.peakAttention)}
          sub="Stars + 2 × forks"
        />
      </div>
      <section className="card">
        <h2>Attention per active window</h2>
        <small>
          UTC · 5-minute windows with activity · Baseline{" "}
          {fmt(r.baseline?.meanAttention)}
        </small>
        {history.length ? (
          <Plot
            names={history.map(
              (h) => h.windowStart.slice(5, 10) + " " + time(h.windowStart),
            )}
            values={history.map((h) => h.attention)}
            label="Attention"
            base={r.baseline?.meanAttention}
          />
        ) : (
          <p>No recorded windows</p>
        )}
      </section>
      <div className="split">
        <section className="card">
          <h2>Alert history</h2>
          {!r.alerts.length && <p>No alerts recorded</p>}
          {r.alerts.map((a) => (
            <Link
              className="item"
              key={a._id}
              to={"/alerts?id=" + encodeURIComponent(a._id)}
            >
              <b>
                {day(a.start)} · {time(a.start)} UTC · {a.status}
              </b>
              <p>{a.reason || "Peak score " + a.peakScore}</p>
            </Link>
          ))}
        </section>
        <section className="card">
          <h2>Similar repositories</h2>
          {r.searchable ? (
            <>
              <State q={s} empty={!s.data?.results.length} />
              <Matches items={s.data?.results || []} />
            </>
          ) : (
            <p>No embedding available.</p>
          )}
        </section>
      </div>
    </>
  );
}
type Point = { repo: string; x: number; y: number; district: number };
export function MapPage() {
  const q = useApi<{
    points: Point[];
    districts: { label: string; id: number }[];
    ready: boolean;
  }>("meaning-map", 30000);
  const [picked, pick] = useState(""),
    [term, find] = useState("");
  const data = q.data,
    points = data?.points || [],
    matches = points
      .filter((p) => p.repo.toLowerCase().includes(term.toLowerCase()))
      .slice(0, 12);
  const repo = picked || matches[0]?.repo;
  const chosen = points.find((p) => p.repo === repo);
  const colors = [
    "#7746ea",
    "#03a776",
    "#f6a441",
    "#db4da2",
    "#279be8",
    "#8a95c6",
    "#ad53b8",
    "#0c8b9e",
    "#cf553a",
  ];
  const near = useApi<{ results: Result[] }>(
    repo ? link(repo).slice(1) + "/similar" : "",
  );
  return (
    <>
      <Title>Similarity map</Title>
      <State q={q} empty={!data?.ready} />
      {data?.ready && (
        <div className="split wide">
          <section className="card map">
            <h2>Repository clusters</h2>
            <small>
              Zoom or pan to explore. Select a point or search by name.
            </small>
            <Chart
              label="Repository embedding clusters"
              onPick={pick}
              option={{
                grid: { top: 24, left: 12, right: 12, bottom: 12 },
                xAxis: { show: false, scale: true },
                yAxis: { show: false, scale: true },
                dataZoom: [
                  { type: "inside", xAxisIndex: 0, filterMode: "none" },
                  { type: "inside", yAxisIndex: 0, filterMode: "none" },
                ],
                tooltip: { formatter: "{b}", renderMode: "richText" },
                series: [
                  ...data.districts.map((d, i) => ({
                    itemStyle: { color: colors[i % colors.length] },
                    type: "scatter",
                    name: d.label,
                    symbolSize: 5,
                    data: points
                      .filter((p) => p.district === d.id)
                      .map((p) => ({
                        name: p.repo,
                        value: [p.x, p.y],
                      })),
                  })),
                  {
                    type: "scatter",
                    z: 12,
                    symbolSize: 18,
                    itemStyle: {
                      color: "#251559",
                      borderColor: "#936fff",
                      borderWidth: 3,
                    },
                    data: chosen
                      ? [{ name: repo, value: [chosen.x, chosen.y] }]
                      : [],
                  },
                ],
              }}
            />
            <div className="tools">
              {data.districts.map((d, i) => (
                <button
                  key={d.id}
                  onClick={() =>
                    pick(points.find((p) => p.district === d.id)?.repo || "")
                  }
                >
                  <i style={{ background: colors[i % colors.length] }} />
                  {d.label}
                </button>
              ))}
            </div>
          </section>
          <section className="card detail">
            <input
              placeholder="Search the map"
              aria-label="Search the map"
              value={term}
              onChange={(e) => {
                find(e.target.value);
                pick("");
              }}
            />
            {term &&
              matches.map((p) => (
                <button
                  key={p.repo}
                  className="item row"
                  onClick={() => {
                    pick(p.repo);
                    find("");
                  }}
                >
                  {p.repo}
                  <ChevronRight />
                </button>
              ))}
            {repo ? (
              <>
                <Repo name={repo} />
                <h2>Nearest repositories</h2>
                <State q={near} empty={!near.data?.results.length} />
                <Matches items={near.data?.results || []} />
              </>
            ) : (
              <p>No matches</p>
            )}
          </section>
        </div>
      )}
    </>
  );
}
