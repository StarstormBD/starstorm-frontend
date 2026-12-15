import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Copy,
  Download,
  Database,
  Cloud,
  Radio,
  Boxes,
  Workflow,
} from "lucide-react";
import {
  useData,
  Stats,
  Point,
  fmt,
  time,
  date,
  pretty,
  compact,
} from "./data";
import {
  Loading,
  Panel,
  Tabs,
  Bars,
  Empty,
  RepoLink,
  Pagination,
  useDelay,
} from "./shared";
type Insight = {
  day: string;
  peak_hours?: { rows: { eventType: string; hour: number; events: number }[] };
  trend_duration?: { rows: { repo: string; durationMinutes: number }[] };
  top_categories?: { rows: { category: string; alerts: number }[] };
  trending_lead?: {
    rows: {
      repo: string;
      hoursEarlier?: number;
      alreadyTrending: boolean;
      firstTrendingAt: string;
    }[];
  };
};
function Export({ value, name }: { value: unknown; name: string }) {
  return (
    <a
      download={name + ".json"}
      href={
        "data:application/json;charset=utf-8," +
        encodeURIComponent(JSON.stringify(value, null, 2))
      }
      className="link"
    >
      <Download size={16} />
      Export JSON
    </a>
  );
}
export function Insights() {
  const [day, pick] = useState(""),
    [kind, choose] = useState("");
  const { data: days } = useData<{ items: string[] }>("insights/days");
  const { data: d, error } = useData<Insight>(
    "insights" + (day ? "?day=" + day : ""),
  );
  if (!d) return <Loading error={error} />;
  if (!d.day) return <Empty>No batch insights yet</Empty>;
  const peaks = d.peak_hours?.rows || [],
    cats = d.top_categories?.rows || [],
    dur = d.trend_duration?.rows || [];
  const hours = Array(24).fill(0);
  peaks
    .filter((p) => !kind || p.eventType === kind)
    .forEach((p) => (hours[p.hour] += p.events));
  return (
    <>
      <div className="heading">
        <h1>Insights</h1>
        <select
          aria-label="Insight day"
          value={day || d.day}
          onChange={(e) => pick(e.target.value)}
        >
          {days?.items.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <Export value={d} name="insights" />
      </div>
      <div className="split">
        <Panel
          title="Peak hours · UTC"
          action={
            <select
              aria-label="Event type"
              value={kind}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">All events</option>
              {[...new Set(peaks.map((p) => p.eventType))].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          }
        >
          {peaks.length ? (
            <Bars bars={hours.map((value, i) => ({ name: i + "h", value }))} />
          ) : (
            <Empty />
          )}
        </Panel>
        <Panel
          title="Trend duration"
          action={<small>{dur.length} closed</small>}
        >
          <div className="short">
            {dur.map((r, i) => (
              <div className="row" key={i}>
                <RepoLink repo={r.repo} />
                <b>{r.durationMinutes} min</b>
              </div>
            ))}
            {!dur.length && <Empty />}
          </div>
        </Panel>
        <Panel title="Alert categories">
          {cats.map((r) => (
            <div className="meter" key={r.category}>
              <div className="line">
                {pretty(r.category)}
                <b>{r.alerts}</b>
              </div>
              <progress
                max={Math.max(1, ...cats.map((c) => c.alerts))}
                value={r.alerts}
              />
            </div>
          ))}
          {!cats.length && <Empty />}
        </Panel>
        <Panel title="GitHub Trending">
          <p>
            Lead time against the first archived listing. Positive hours mean
            StarStorm detected the spike earlier.
          </p>
          <div className="short">
            {d.trending_lead?.rows.map((r) => (
              <div className="row" key={r.repo}>
                <RepoLink repo={r.repo} />
                <span>
                  {r.alreadyTrending
                    ? "Already listed"
                    : r.hoursEarlier == null
                      ? "No alert"
                      : fmt(r.hoursEarlier) + " h"}
                </span>
              </div>
            )) || <Empty>No archive for this day</Empty>}
          </div>
        </Panel>
      </div>
    </>
  );
}
type Run = {
  _id: string;
  dataset: string;
  metric: string;
  params: Record<string, number>;
  error: number;
  extraMetrics: Record<string, number>;
  approx: { memoryBytes: number; timeMs: number };
  exact: { memoryBytes: number; timeMs: number };
};
const names: Record<string, string> = {
  hll: "HyperLogLog",
  cms_top10: "Top 10 CMS",
  cms_star_farm: "Star-farm CMS",
  bloom: "Bloom filter",
  lsh: "LSH",
};
const about: Record<string, string> = {
  hll: "Estimates unique users per five-minute window. Lower relative error is better.",
  cms_top10:
    "Counts shared repositories in the approximate and exact top ten. Higher overlap is better.",
  cms_star_farm:
    "Estimates counts for suspicious starring activity. Lower error is better.",
  bloom:
    "Tests whether a repository has already been seen. Lower false-positive rates are better.",
  lsh: "Checks how many exact nearest neighbors appear in the first ten results. Higher recall is better.",
};
function memory(v: number) {
  return v < 1024
    ? v + " B"
    : v < 1048576
      ? fmt(v / 1024) + " KB"
      : fmt(v / 1048576) + " MB";
}
export function Accuracy() {
  const { data, error } = useData<{
    items: { structure: string; runs: Run[] }[];
  }>("eval");
  const [key, pick] = useState("hll"),
    [size, choose] = useState("100000"),
    [dataset, selectDay] = useState("");
  if (!data) return <Loading error={error} />;
  const days = [
    ...new Set(data.items.flatMap((i) => i.runs.map((r) => r.dataset))),
  ]
    .sort()
    .reverse();
  const runs =
    data.items
      .find((i) => i.structure === key)
      ?.runs.filter(
        (r) =>
          r.dataset === (dataset || days[0]) &&
          (key !== "lsh" || r.params.n === +size),
      ) || [];
  const label = (r: Run) =>
    key === "lsh"
      ? r.params.bands + " × " + r.params.bitsPerBand
      : Object.entries(r.params)
          .map(([k, v]) => k + " " + v)
          .join(" · ");
  const result = (r: Run) =>
    key === "cms_top10" ? fmt(r.error) + " / 10" : fmt(100 * r.error) + "%";
  return (
    <>
      <div className="heading">
        <h1>Accuracy lab</h1>
        <select
          aria-label="Evaluation dataset"
          value={dataset || days[0]}
          onChange={(e) => selectDay(e.target.value)}
        >
          {days.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        <Export value={runs} name={key} />
      </div>
      <Tabs
        items={Object.values(names)}
        value={names[key]}
        onChange={(v) => pick(Object.keys(names).find((k) => names[k] === v)!)}
      />
      <Panel
        title={names[key]}
        action={
          key === "lsh" && (
            <select
              value={size}
              aria-label="Corpus size"
              onChange={(e) => choose(e.target.value)}
            >
              <option value="20000">20,000 repositories</option>
              <option value="100000">100,000 repositories</option>
            </select>
          )
        }
      >
        <p>{about[key]}</p>
        {!runs.length ? (
          <Empty>No evaluation recorded for this selection</Empty>
        ) : (
          <>
            <div className="metricGrid">
              {runs.map((r) => (
                <div className="measure" key={r._id}>
                  <strong>{label(r)}</strong>
                  <h3>{result(r)}</h3>
                  <small>{pretty(r.metric)}</small>
                  <progress
                    value={r.error}
                    max={
                      key === "cms_top10"
                        ? 10
                        : Math.max(
                            ...runs.map((r) => r.error),
                            key === "lsh" ? 1 : 0.000001,
                          )
                    }
                  />
                </div>
              ))}
            </div>
            <div className="table">
              <table>
                <thead>
                  <tr>
                    {[
                      "Setting",
                      "Approx. memory",
                      "Exact memory",
                      "Approx. time",
                      "Exact time",
                      "Speedup",
                    ].map((x) => (
                      <th key={x}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {runs.map((r) => (
                    <tr key={r._id}>
                      <td>{label(r)}</td>
                      <td>{memory(r.approx.memoryBytes)}</td>
                      <td>{memory(r.exact.memoryBytes)}</td>
                      <td>{fmt(r.approx.timeMs)} ms</td>
                      <td>{fmt(r.exact.timeMs)} ms</td>
                      <td>
                        {r.approx.timeMs
                          ? fmt(r.exact.timeMs / r.approx.timeMs) + "×"
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {runs.map((r) => (
              <details key={r._id}>
                <summary>{label(r)} · measurements</summary>
                <pre>
                  {JSON.stringify(
                    { parameters: r.params, metrics: r.extraMetrics },
                    null,
                    2,
                  )}
                </pre>
              </details>
            ))}
          </>
        )}
      </Panel>
    </>
  );
}
export function Collections() {
  const { data, error } = useData<Record<string, number>>("collections"),
    [name, choose] = useState("alerts"),
    [page, setPage] = useState(0),
    [text, search] = useState(""),
    [copied, copy] = useState(""),
    [mode, setMode] = useState("documents");
  const term = useDelay(text);
  const rows = useData<Record<string, unknown>[]>(
    "collections/" + name + "?page=" + (page + 1),
  );
  if (!data) return <Loading error={error} />;
  const items =
    rows.data?.filter((v) =>
      String(v._id).toLowerCase().includes(term.toLowerCase()),
    ) || [];
  return (
    <>
      <h1>Collections</h1>
      <div className="split collections">
        <Panel title="MongoDB" action={<small>Read only</small>}>
          {Object.entries(data).map(([k, n]) => (
            <button
              key={k}
              className={"row " + (name === k ? "selected" : "")}
              onClick={() => {
                choose(k);
                setPage(0);
                search("");
              }}
            >
              {k}
              <b>{fmt(n)}</b>
            </button>
          ))}
        </Panel>
        <Panel
          title={name}
          action={
            <Tabs
              items={["documents", "fields"]}
              value={mode}
              onChange={setMode}
            />
          }
        >
          <input
            type="search"
            aria-label="Filter document IDs"
            maxLength={100}
            placeholder="Filter IDs on this page"
            value={text}
            onChange={(e) => {
              search(e.target.value);
              setPage(0);
            }}
          />
          <p>
            Preview omits embeddings, LSH bands and README text. Fields reflect
            this page.
          </p>
          {!rows.data ? (
            <Loading error={rows.error} />
          ) : !items.length ? (
            <Empty />
          ) : mode === "fields" ? (
            [...new Set(items.flatMap((i) => Object.keys(i)))].map((k) => (
              <div className="row" key={k}>
                {k}
                <b>
                  {[
                    ...new Set(
                      items
                        .filter((i) => k in i)
                        .map((i) =>
                          Array.isArray(i[k]) ? "array" : typeof i[k],
                        ),
                    ),
                  ].join(", ")}
                </b>
              </div>
            ))
          ) : (
            items.map((item, i) => {
              const value = JSON.stringify(item, null, 2),
                id = String(item._id);
              return (
                <details key={id} open={i === 0}>
                  <summary>{id}</summary>
                  <button
                    className="link"
                    onClick={() =>
                      navigator.clipboard
                        .writeText(value)
                        .then(() => copy(id))
                        .catch(() => copy("failed"))
                    }
                  >
                    <Copy size={16} />
                    {copied === id
                      ? "Copied"
                      : copied === "failed"
                        ? "Copy unavailable"
                        : "Copy JSON"}
                  </button>
                  <pre>{value}</pre>
                </details>
              );
            })
          )}
          <Pagination
            page={page}
            onPage={setPage}
            more={(page + 1) * 10 < data[name]}
          />
        </Panel>
      </div>
    </>
  );
}
export function Pipeline() {
  const { data: s, error } = useData<Stats>("pipeline"),
    status = useData<{ label: string; updatedAt?: string; delayed: boolean }>(
      "status",
    ),
    timeline = useData<{ items: Point[] }>("timeline");
  if (!s) return <Loading error={error} />;
  const stages = [
    [
      "GH Archive",
      Cloud,
      "Source time " + date(s.githubTime) + " · " + time(s.githubTime) + " UTC",
    ],
    ["Producer", Radio, status.data?.label || "No status"],
    ["Kafka", Boxes, "Event transport"],
    ["Spark", Workflow, fmt(s.windows) + " windows"],
    ["MongoDB", Database, fmt(s.repos.total) + " repositories"],
  ] as const;
  return (
    <>
      <h1>Pipeline</h1>
      <Panel
        title="Event flow"
        action={
          <small>
            {status.data?.delayed
              ? "Source delayed"
              : "Stored pipeline snapshot"}
          </small>
        }
      >
        <div className="flow">
          {stages.map(([name, Icon, n]) => (
            <div key={name}>
              <Icon />
              <strong>{name}</strong>
              <small>{n}</small>
            </div>
          ))}
        </div>
        <p>
          Last producer update · {date(status.data?.updatedAt)}{" "}
          {time(status.data?.updatedAt)} UTC
        </p>
      </Panel>
      <div className="split">
        <Panel title="Processing stages">
          {[
            ["Q1 · Finalized windows", s.windows],
            ["Q1 · Repo windows", s.repoWindows],
            ["Baselines", s.baselines],
            ["Q2 · Alerts", s.alerts.total],
            ["Enricher · Embedded repositories", s.repos.embedded],
            ["Explainer · Classified alerts", s.alerts.explained],
            ["Batch · Insights", s.insights],
            ["Batch · Evaluation records", s.evalRuns],
          ].map(([k, v]) => (
            <div key={k} className="row">
              {k}
              <b>{fmt(Number(v))}</b>
            </div>
          ))}
          <Link className="primary" to="/collections">
            Inspect collections
          </Link>
        </Panel>
        <Panel title="Events processed" action={<b>{fmt(s.events)}</b>}>
          <p>Latest 12 finalized windows · UTC</p>
          <Bars
            bars={(timeline.data?.items || [])
              .filter((w) => w.totalEvents != null)
              .slice(-12)
              .map((w) => ({
                name: time(w.windowStart),
                value: w.totalEvents!,
              }))}
          />
          <p>Estimated last-window rate · {fmt(s.eventsPerSecond)} events/s</p>
        </Panel>
      </div>
    </>
  );
}
