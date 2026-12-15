import { useState } from "react";
import {
  Activity,
  Boxes,
  Database,
  GitFork,
  Layers,
  Server,
  ChevronRight,
} from "lucide-react";
import {
  categories,
  day,
  fmt,
  time,
  useApi,
  type Pipeline,
  type Status,
  type WindowRow,
} from "./data";
import { Metric, State, Repo, Title, Download } from "./kit";
import { Plot } from "./Chart";
type Insight<T> = { rows: T[] };
type Insights = {
  day: string;
  peak_hours: Insight<{
    hour: number;
    eventType: string;
    events: number;
    windows: number;
  }>;
  top_categories: Insight<{ category: string; alerts: number }>;
  trend_duration: Insight<{
    repo: string;
    start: string;
    durationMinutes: number;
  }>;
  trending_lead: Insight<{
    repo: string;
    alreadyTrending: boolean;
    hoursEarlier?: number;
    firstTrendingAt: string;
    alertStart?: string;
  }>;
};
export function InsightsPage() {
  const days = useApi<{ items: string[] }>("insights/days"),
    [date, set] = useState(""),
    [kind, choose] = useState("");
  const q = useApi<Insights>("insights" + (date ? "?day=" + date : "")),
    d = q.data;
  const hours = d?.peak_hours?.rows || [],
    types = [...new Set(hours.map((r) => r.eventType))].sort();
  const byHour = Array.from({ length: 24 }, (_, h) =>
    hours
      .filter((r) => r.hour === h && (!kind || r.eventType === kind))
      .reduce((s, r) => s + r.events, 0),
  );
  const durations = d?.trend_duration?.rows || [],
    leads = d?.trending_lead?.rows || [],
    cats = d?.top_categories?.rows || [];
  return (
    <>
      <Title
        right={
          <select
            aria-label="Insight day"
            value={date || d?.day || ""}
            onChange={(e) => set(e.target.value)}
          >
            {days.data?.items.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        }
      >
        Insights
      </Title>
      <State q={q} empty={!d?.day} />
      {d?.day && (
        <>
          <div className="split">
            <section className="card">
              <div className="row">
                <h2>Peak hours</h2>
                <select
                  aria-label="Event type"
                  value={kind}
                  onChange={(e) => choose(e.target.value)}
                >
                  <option value="">All events</option>
                  {types.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <small>
                Hourly totals · UTC ·{" "}
                {
                  new Set(
                    hours.filter((r) => r.windows < 12).map((r) => r.hour),
                  ).size
                }{" "}
                incomplete hours represented
              </small>
              <Plot
                bars
                label="Events per hour"
                names={byHour.map((_, i) => i + "h")}
                values={byHour}
              />
            </section>
            <section className="card">
              <h2>Alert categories</h2>
              <small>One count per episode</small>
              {cats.map((c) => (
                <div className="measure" key={c.category}>
                  <span>{categories[c.category] || c.category}</span>
                  <progress
                    value={c.alerts}
                    max={Math.max(1, ...cats.map((x) => x.alerts))}
                  />
                  <b>{c.alerts}</b>
                </div>
              ))}
            </section>
          </div>
          <section className="card">
            <div className="row">
              <h2>Trend duration · {durations.length} closed</h2>
              <Download rows={durations} name="durations" />
            </div>
            <div className="scroll short">
              {durations.map((r) => (
                <div key={r.repo + r.start} className="row item">
                  <Repo name={r.repo} />
                  <small>{time(r.start)} UTC</small>
                  <b>{r.durationMinutes} min</b>
                </div>
              ))}
            </div>
          </section>
          <section className="card">
            <div className="row">
              <h2>Lead over GitHub Trending</h2>
              <Download rows={leads} name="lead" />
            </div>
            <p>
              Positive hours mean StarStorm alerted before the first archived
              snapshot.
            </p>
            {!leads.length ? (
              <p>No archived matches available.</p>
            ) : (
              <div className="table">
                <table>
                  <thead>
                    <tr>
                      <th>Repository</th>
                      <th>First alert (UTC)</th>
                      <th>First snapshot (UTC)</th>
                      <th>Lead</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leads.map((r) => (
                      <tr key={r.repo}>
                        <td>
                          <Repo name={r.repo} />
                        </td>
                        <td>{time(r.alertStart)}</td>
                        <td>
                          {day(r.firstTrendingAt)} · {time(r.firstTrendingAt)}
                        </td>
                        <td>
                          {r.alreadyTrending
                            ? "Already listed"
                            : r.hoursEarlier == null
                              ? "No match"
                              : fmt(r.hoursEarlier) + " h"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
import { Doc } from "./Document";
import { Method } from "./Method";
type Cost = { memoryBytes: number; timeMs: number };
type Run = {
  _id: string;
  params: Record<string, number>;
  metric: string;
  error: number;
  approx: Cost;
  exact: Cost;
  extraMetrics: Record<string, number>;
  dataset: string;
};
const methods: Record<string, string[]> = {
  hll: ["HyperLogLog", "Distinct users", "Relative error"],
  cms_top10: ["Top 10 CMS", "Top repository agreement", "Overlap out of 10"],
  cms_star_farm: ["Star-farm CMS", "Suspicious star counts", "Count error"],
  bloom: [
    "Bloom filter",
    "Already enriched repositories",
    "False positive rate",
  ],
  lsh: ["LSH", "Similar repositories", "Recall@10"],
};
const bytes = (n: number) =>
  n >= 1048576
    ? fmt(n / 1048576) + " MB"
    : n >= 1024
      ? fmt(n / 1024) + " KB"
      : n + " B";
export function Accuracy() {
  const q = useApi<{ items: { structure: string; runs: Run[] }[] }>("eval");
  const [k, choose] = useState("hll"),
    [size, resize] = useState(100000);
  const rows =
    q.data?.items
      .find((x) => x.structure === k)
      ?.runs.filter((r) => k !== "lsh" || r.params.n === size) || [];
  const overlap = k === "cms_top10",
    higher = k === "lsh" || overlap;
  function setting(r: Run) {
    const p = r.params;
    return k === "lsh"
      ? p.bands + " × " + p.bitsPerBand
      : Object.entries(p)
          .map(([name, n]) => name + " " + n)
          .join(" · ");
  }
  const values = rows.map(
    (r) => +(r.error * (overlap ? 1 : 100)).toPrecision(4),
  );
  return (
    <>
      <Title right={<Download rows={rows} name={k} />}>Accuracy lab</Title>
      <div className="tools">
        {Object.entries(methods).map(([id, [label]]) => (
          <button
            key={id}
            className={id === k ? "purple" : ""}
            onClick={() => choose(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <section className="card">
        <div className="row">
          <h2>{methods[k][1]}</h2>
          {k === "lsh" && (
            <select
              aria-label="Corpus size"
              value={size}
              onChange={(e) => resize(+e.target.value)}
            >
              <option value="20000">20,000 repos</option>
              <option value="100000">100,000 repos</option>
            </select>
          )}
        </div>
        <Method name={k} />
        <State q={q} empty={!rows.length} />
        {rows.length > 0 && (
          <>
            <small>
              {rows[0].dataset} · {methods[k][2]} ·{" "}
              {higher ? "Higher" : "Lower"} is better
            </small>
            <Plot
              bars
              label={methods[k][2] + (overlap ? "" : " (%)")}
              names={rows.map(setting)}
              values={values}
            />
            <div className="table">
              <table>
                <thead>
                  <tr>
                    {[
                      k === "lsh" ? "Bands × bits" : "Setting",
                      methods[k][2],
                      "Memory",
                      "Exact memory",
                      "Time",
                      "Exact time",
                      "Speedup",
                    ].map((t) => (
                      <th key={t}>{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r._id}>
                      <td>{setting(r)}</td>
                      <td>
                        <b>
                          {values[i]}
                          {!overlap && "%"}
                        </b>
                      </td>
                      <td>{bytes(r.approx.memoryBytes)}</td>
                      <td>{bytes(r.exact.memoryBytes)}</td>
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
            <h3>Additional measurements</h3>
            {rows.map((r) => (
              <details key={r._id}>
                <summary>{setting(r)}</summary>
                <pre>{JSON.stringify(r.extraMetrics, null, 2)}</pre>
              </details>
            ))}
          </>
        )}
      </section>
    </>
  );
}
export function Collections() {
  const [filter, filterBy] = useState(""),
    [name, set] = useState("alerts"),
    [page, go] = useState(1),
    [schema, view] = useState(false);
  const counts = useApi<Record<string, number>>("collections"),
    q = useApi<Record<string, unknown>[]>(
      "collections/" + name + "?page=" + page,
    );
  const total = counts.data?.[name] || 0,
    records = q.data || [];
  return (
    <>
      <Title right={<em>Read only</em>}>Collections</Title>
      <div className="split side">
        <section className="card">
          <h2>MongoDB</h2>
          <State q={counts} />
          {Object.entries(counts.data || {}).map(([key, n]) => (
            <button
              key={key}
              className={"item row " + (key === name ? "current" : "")}
              onClick={() => {
                set(key);
                filterBy("");
                go(1);
              }}
            >
              <b>{key}</b>
              {fmt(n)}
            </button>
          ))}
        </section>
        <section className="card">
          <div className="row">
            <h2>{name}</h2>
            <button onClick={() => view(!schema)}>
              {schema ? "Documents" : "Sample fields"}
            </button>
          </div>
          <small>
            Preview excludes embeddings, model arrays and README text.
          </small>
          <input
            className="my-2 w-full"
            aria-label="Filter this page"
            placeholder="Filter this page by field or value"
            value={filter}
            onChange={(e) => filterBy(e.target.value)}
          />
          <State q={q} empty={!records.length} />
          <div className="scroll">
            {schema ? (
              <pre>
                {[...new Set(records.flatMap((r) => Object.keys(r)))]
                  .sort()
                  .join("\n")}
              </pre>
            ) : (
              records
                .filter((r) =>
                  JSON.stringify(r)
                    .toLowerCase()
                    .includes(filter.toLowerCase()),
                )
                .map((r, i) => (
                  <details key={String(r._id)} open={i === 0}>
                    <summary>{String(r._id)}</summary>
                    <Doc row={r} />
                  </details>
                ))
            )}
          </div>
          <div className="row">
            <button disabled={page === 1} onClick={() => go(page - 1)}>
              Previous
            </button>
            {page} / {Math.max(1, Math.ceil(total / 10))}
            <button disabled={page * 10 >= total} onClick={() => go(page + 1)}>
              Next
            </button>
          </div>
        </section>
      </div>
    </>
  );
}
export function PipelinePage() {
  const q = useApi<Pipeline>("pipeline", 30000),
    w = useApi<WindowRow[]>("playback"),
    s = useApi<Status>("status", 10000),
    d = q.data;
  const components = [
    ["GH Archive", Database],
    ["Producer", Server],
    ["Kafka", GitFork],
    ["Spark", Activity],
    ["MongoDB", Layers],
    ["FastAPI", Boxes],
  ] as const;
  return (
    <>
      <Title
        right={
          <em>
            {s.data?.source} · {s.data?.speed || 1}×
          </em>
        }
      >
        Pipeline
      </Title>
      <State q={q} />
      <State q={s} />
      <State q={w} />
      <section className="card flow">
        {components.map(([name, Icon], i) => (
          <div key={name}>
            <Icon size={32} />
            <b>{name}</b>
            {i < 5 && <ChevronRight className="arrow" />}
          </div>
        ))}
      </section>
      <section className="split branches">
        <div className="card">
          <h2>Spark streams</h2>
          <p>Q1 · Five-minute windows and top repositories</p>
          <p>Q2 · Spike detection against baselines</p>
          <p>Q3 · Hourly attention for enrichment</p>
        </div>
        <div className="card">
          <h2>Downstream consumers</h2>
          <p>Q2 + Q3 → Enricher → repository metadata and vectors</p>
          <p>Q2 → Explainer → alert categories and reasons</p>
          <p>Batch SQL → daily insights and accuracy runs</p>
        </div>
      </section>
      {d && (
        <>
          <div className="metrics three">
            <Metric
              name="Q1 events counted"
              value={fmt(d.events)}
              sub={d.windows + " finalized windows"}
            />
            <Metric
              name="Latest rate"
              value={fmt(d.eventsPerSecond)}
              sub="Events/s · estimated"
            />
            <Metric
              name="Watermark lag"
              value={fmt(d.watermarkLagSeconds) + " s"}
              sub={"Latest window ends " + time(d.latestWindowEnd) + " UTC"}
            />
          </div>
          <div className="split wide">
            <section className="card">
              <h2>Events per five minutes</h2>
              <small>{day(w.data?.at(-1)?.windowStart)} · UTC</small>
              <Plot
                names={w.data?.map((r) => time(r.windowStart)) || []}
                values={w.data?.map((r) => r.totalEvents) || []}
                label="Events"
              />
            </section>
            <section className="card">
              <h2>Stage outputs</h2>
              {Object.entries({
                "Q1 · Repo windows": d.repoWindows,
                "Q2 · Alerts": d.alerts.total,
                "Enricher · Embedded": d.repos.embedded,
                "Explainer · Explained": d.alerts.explained,
                Baselines: d.baselines,
                Insights: d.insights,
                Evaluations: d.evalRuns,
              }).map(([label, n]) => (
                <div className="row item" key={label}>
                  {label}
                  <b>{fmt(n)}</b>
                </div>
              ))}
            </section>
          </div>
          <section className="card">
            <h2>Producer</h2>
            <p>
              Last file {s.data?.lastFile || "—"} · Last update{" "}
              {day(s.data?.updatedAt)} {time(s.data?.updatedAt)} UTC{" "}
              {s.data?.delayed && "· Delayed"}
            </p>
            <small>
              Stored pipeline output. The connection indicator refers to the API
              stream.
            </small>
          </section>
        </>
      )}
    </>
  );
}
