import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ExternalLink, Search } from "lucide-react";
import {
  Alert,
  Repo,
  useData,
  useAlerts,
  repoPath,
  pretty,
  fmt,
  time,
  date,
} from "./data";
import {
  Tabs,
  Panel,
  Loading,
  Empty,
  RepoLink,
  Pagination,
  Spark,
  useDelay,
  Bars,
} from "./shared";
function Reason({ a }: { a: Alert }) {
  const threshold =
    a.rule === "fixed" ? 20 : Math.max(10, (a.baseline || 0) * 5);
  return (
    <>
      <div className="line">
        <span className={"pill " + a.status}>{a.status}</span>
        {date(a.start)} · {time(a.start)} UTC
      </div>
      <div className="facts">
        <span>
          Peak score<b>{fmt(a.peakScore)}</b>
        </span>
        <span>
          Baseline<b>{fmt(a.baseline)}</b>
        </span>
        <span>
          Duration<b>{fmt(a.durationMinutes)} min</b>
        </span>
      </div>
      <h3>Why it triggered</h3>
      <p>
        Peak attention reached {a.peakScore} points in five minutes.{" "}
        {a.baseline == null ? "No historical baseline was recorded. " : ""}The
        default {a.rule || "baseline"} rule requires {Math.ceil(threshold)}{" "}
        points here.
      </p>
      {a.suspicious && (
        <p className="warn">Flagged for suspicious star activity</p>
      )}
      <h3>{pretty(a.category)}</h3>
      <p>{a.reason || "No AI explanation is available for this alert."}</p>
    </>
  );
}
export function Alerts() {
  const { data, error } = useAlerts(),
    [params, set] = useSearchParams(),
    [q, search] = useState("");
  if (!data) return <Loading error={error} />;
  const filter = params.get("filter") || "all",
    cat = params.get("category");
  const list = data
    .filter(
      (a) =>
        (filter === "all" ||
          a.status === filter ||
          (filter === "suspicious" && a.suspicious)) &&
        (!cat || a.category === cat) &&
        a.repo.toLowerCase().includes(q.toLowerCase()),
    )
    .sort((a, b) => b.start.localeCompare(a.start));
  const selected = list.find((a) => a._id === params.get("id")) || list[0];
  return (
    <>
      <h1>Alerts</h1>
      <div className="split">
        <Panel
          title={list.length + " episodes"}
          action={
            cat ? (
              <button onClick={() => set({})}>{pretty(cat)} ×</button>
            ) : null
          }
        >
          <Tabs
            items={["all", "active", "closed", "suspicious"]}
            value={filter}
            onChange={(filter) => set({ filter })}
          />
          <input
            type="search"
            placeholder="Filter by repository"
            aria-label="Filter alerts"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          <div className="scroll">
            {list.map((a) => (
              <button
                className={"row " + (a === selected ? "selected" : "")}
                key={a._id}
                onClick={() => {
                  params.set("id", a._id);
                  set(params, { replace: true });
                  if (innerWidth < 850)
                    document.getElementById("detail")?.scrollIntoView();
                }}
              >
                <span>
                  <strong>{a.repo}</strong>
                  <small>
                    {time(a.start)} UTC · Peak {a.peakScore}
                  </small>
                </span>
                <span className={"pill " + a.status}>{a.status}</span>
              </button>
            ))}
            {!selected && <Empty />}
          </div>
        </Panel>
        <div id="detail">
          {selected && (
            <Panel title="Alert details">
              <RepoLink repo={selected.repo} />
              <Reason a={selected} />
              <Link className="primary" to={repoPath(selected.repo)}>
                View repository
              </Link>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
export function Repos() {
  const [params, set] = useSearchParams(),
    q = params.get("q") || "",
    semantic = params.get("mode") === "meaning",
    term = useDelay(q.trim()),
    [page, paginate] = useState(0),
    [sort, order] = useState("attention");
  const path = !term
    ? "leaderboard?limit=100"
    : (semantic ? "search?q=" : "lookup?limit=20&q=") +
      encodeURIComponent(term);
  const { data, error } = useData<{
    items?: Repo[];
    results?: Repo[];
    candidates?: number;
  }>(path);
  useEffect(() => paginate(0), [path]);
  const rows = [...(data?.results || data?.items || [])].sort((a, b) =>
    sort === "name"
      ? a.repo.localeCompare(b.repo)
      : sort === "peak"
        ? (b.peakAttention || 0) - (a.peakAttention || 0)
        : 0,
  );
  return (
    <>
      <h1>Repositories</h1>
      <Panel
        title={
          term
            ? semantic
              ? "Semantic matches"
              : "Name matches"
            : "Top 100 by attention"
        }
        action={
          <select
            value={sort}
            aria-label="Sort repositories"
            onChange={(e) => order(e.target.value)}
          >
            <option value="attention">Best match</option>
            <option value="name">Name</option>
            {!semantic && <option value="peak">Peak score</option>}
          </select>
        }
      >
        <div className="tools">
          <input
            type="search"
            maxLength={100}
            aria-label="Repository query"
            value={q}
            onChange={(e) =>
              set(
                { q: e.target.value, mode: semantic ? "meaning" : "name" },
                { replace: true },
              )
            }
            placeholder={
              semantic ? "Describe a project" : "Search by owner or name"
            }
          />
          <Tabs
            items={["name", "meaning"]}
            value={semantic ? "meaning" : "name"}
            onChange={(mode) => {
              order("attention");
              set({ q, mode });
            }}
          />
        </div>
        {data?.candidates != null && (
          <p>{fmt(data.candidates)} candidates compared by cosine similarity</p>
        )}
        {!data ? (
          <Loading error={error} />
        ) : !rows.length ? (
          <Empty />
        ) : (
          rows.slice(page * 10, page * 10 + 10).map((r) => (
            <div className="row" key={r.repo}>
              <div>
                <RepoLink repo={r.repo} />
                <small>{r.description?.slice(0, 110)}</small>
              </div>
              {r.history && <Spark values={r.history.map((x) => x[1])} />}
              <b>
                {r.score != null
                  ? fmt(r.score * 100) + "%"
                  : r.attention != null
                    ? fmt(r.attention) + " pts"
                    : "Peak " + fmt(r.peakAttention)}
              </b>
            </div>
          ))
        )}
        <Pagination
          page={page}
          onPage={paginate}
          more={rows.length > (page + 1) * 10}
        />
      </Panel>
    </>
  );
}
type Detail = Omit<Repo, "history"> & {
  history: {
    windowStart: string;
    attention: number;
    stars: number;
    forks: number;
  }[];
  alerts: Alert[];
  baseline?: { meanAttention: number };
  readme?: string;
  topics?: string[];
  searchable: boolean;
};
function Similar({ repo }: { repo: string }) {
  const { data, error } = useData<{ results: Repo[] }>(
    "repos/" + repo + "/similar",
  );
  return (
    <Panel title="Similar repositories">
      {data ? (
        data.results.length ? (
          data.results.map((r) => (
            <div key={r.repo} className="row">
              <RepoLink repo={r.repo} />
              <b>{fmt(r.score! * 100)}%</b>
            </div>
          ))
        ) : (
          <Empty />
        )
      ) : (
        <Loading error={error} />
      )}
    </Panel>
  );
}
export function Profile() {
  const { owner, name } = useParams(),
    repo = encodeURIComponent(owner!) + "/" + encodeURIComponent(name!);
  const { data: r, error } = useData<Detail>("repos/" + repo);
  if (!r) return <Loading error={error} />;
  const totals = Array(24).fill(0);
  for (const p of r.history)
    totals[new Date(p.windowStart).getUTCHours()] += p.attention;
  return (
    <>
      <h1>
        {owner}/{name}
      </h1>
      <Panel
        title="Repository overview"
        action={
          <a
            className="link"
            href={"https://github.com/" + repo}
            target="_blank"
            rel="noreferrer"
          >
            GitHub <ExternalLink size={16} />
          </a>
        }
      >
        <p>{r.description}</p>
        <div className="tabs">
          {r.topics?.map((t) => (
            <span key={t} className="pill">
              {t}
            </span>
          ))}
        </div>
        <div className="facts">
          <span>
            Stars gained<b>{fmt(r.totalStars)}</b>
          </span>
          <span>
            Forks gained<b>{fmt(r.totalForks)}</b>
          </span>
          <span>
            Peak attention<b>{fmt(r.peakAttention)}</b>
          </span>
          <span>
            Baseline<b>{fmt(r.baseline?.meanAttention)}</b>
          </span>
        </div>
      </Panel>
      <div className="split">
        <div>
          <Panel title="Attention by hour · UTC">
            <p>Stars + twice the forks across recorded windows</p>
            {r.history.length ? (
              <Bars
                bars={totals.map((value, i) => ({ name: i + "h", value }))}
              />
            ) : (
              <Empty />
            )}
          </Panel>
          <Panel title="Alert history">
            {r.alerts.map((a) => (
              <details key={a._id}>
                <summary>
                  {date(a.start)} · {time(a.start)} · {a.status}
                </summary>
                <Reason a={a} />
              </details>
            ))}
            {!r.alerts.length && <Empty />}
          </Panel>
        </div>
        <div>
          {r.searchable ? (
            <Similar repo={repo} />
          ) : (
            <Empty>Similarity data unavailable</Empty>
          )}
          {r.readme && (
            <Panel title="README">
              <pre>{r.readme}</pre>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
type MapPoint = { repo: string; x: number; y: number; district: number };
type MapData = {
  ready: boolean;
  points: MapPoint[];
  districts: { id: number; label: string; size: number }[];
};
export function MapView() {
  const { data, error } = useData<MapData>("meaning-map"),
    target = useRef<HTMLDivElement>(null);
  const [repo, select] = useState(""),
    [q, search] = useState(""),
    [district, filter] = useState(""),
    [attempt, retry] = useState(0);
  const term = useDelay(q).toLowerCase();
  const visible =
    data?.points.filter(
      (p) =>
        (!district || p.district === +district) &&
        p.repo.toLowerCase().includes(term),
    ) || [];
  useEffect(() => {
    if (!target.current || !data?.ready) return;
    let stopped = false,
      clean = () => {};
    import("echarts").then((ec) => {
      if (stopped || !target.current) return;
      const chart = ec.init(target.current);
      const palette = [
        "#6436ef",
        "#06b978",
        "#158edd",
        "#ec8b24",
        "#f0448a",
        "#8d58cb",
        "#05bfc4",
      ];
      chart.setOption({
        xAxis: { show: false, scale: true },
        yAxis: { show: false, scale: true },
        grid: { left: 15, right: 15, top: 20, bottom: 24 },
        animation: false,
        tooltip: {
          renderMode: "richText",
          formatter: (p: { name: string }) => p.name,
        },
        dataZoom: [
          { type: "inside", xAxisIndex: 0 },
          { type: "inside", yAxisIndex: 0 },
        ],
        series: [
          {
            type: "scatter",
            symbolSize: visible.length > 3000 ? 4 : 9,
            data: visible.map((p) => ({
              name: p.repo,
              value: [p.x, p.y],
              itemStyle: { color: palette[p.district % 7] },
            })),
          },
        ],
      });
      chart.on("click", (p) => select(p.name));
      const resize = new ResizeObserver(() => chart.resize());
      resize.observe(target.current);
      clean = () => {
        resize.disconnect();
        chart.dispose();
      };
    });
    return () => {
      stopped = true;
      clean();
    };
  }, [data, term, district, attempt]);
  const selected = visible.find((p) => p.repo === repo) || visible[0];
  return (
    <>
      <h1>Similarity map</h1>
      <div className="split map">
        <Panel
          title={fmt(visible.length) + " points"}
          action={
            <button onClick={() => retry((v) => v + 1)}>Reset zoom</button>
          }
        >
          <div className="tools">
            <input
              type="search"
              placeholder="Find a repository"
              aria-label="Find a point"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <select
              value={district}
              onChange={(e) => filter(e.target.value)}
              aria-label="Cluster"
            >
              <option value="">All clusters</option>
              {data?.districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
          {!data ? (
            <Loading error={error} />
          ) : !data.ready ? (
            <Empty>Map is warming up. It refreshes automatically.</Empty>
          ) : (
            <>
              <div ref={target} className="canvas" />
              <small>
                Scroll to zoom. Select a point to inspect its nearest neighbors.
              </small>
            </>
          )}
        </Panel>
        <div>
          {selected ? (
            <>
              <Panel title="Selected repository">
                <select
                  aria-label="Choose repository"
                  value={selected.repo}
                  onChange={(e) => select(e.target.value)}
                >
                  {[
                    selected,
                    ...visible.filter((p) => p !== selected).slice(0, 60),
                  ].map((p) => (
                    <option key={p.repo}>{p.repo}</option>
                  ))}
                </select>
                <RepoLink repo={selected.repo} />
              </Panel>
              <Similar repo={selected.repo} />
            </>
          ) : (
            <Empty />
          )}
        </div>
      </div>
    </>
  );
}
