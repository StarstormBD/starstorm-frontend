import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Title, State, Repo } from "./kit";
import { useApi } from "./data";
import "./events.css";

type Trace = {
  hour: string;
  hours: string[];
  samples: { type: string; repo: string; time: string }[];
  raw: Record<string, unknown>;
  value: Record<string, string>;
  start: string;
  docs: {
    windows: null | { totalEvents: number };
    repo_windows: null | { attention: number };
    baselines: null | { meanAttention: number };
    repos: unknown;
    alerts: unknown;
  };
};
const sources: Record<string, string> = {
  id: "id",
  eventType: "type",
  repo: "repo.name",
  actor: "actor.login",
  createdAt: "created_at",
  refType: "payload.ref_type",
  description: "payload.description",
};
function Json({ value }: { value: unknown }) {
  return <pre>{JSON.stringify(value, null, 2)}</pre>;
}
export default function Events() {
  const [hour, setHour] = useState("");
  const [i, pick] = useState(0);
  const q = useApi<Trace>("trace?hour=" + hour + "&index=" + i, 15000);
  const d = q.data;
  const heading = <Title>Event trace</Title>;
  if (!d)
    return (
      <>
        {heading}
        <State q={q} />
        <button
          onClick={() => {
            setHour("");
            pick(0);
          }}
        >
          Return to latest sample
        </button>
      </>
    );
  const { docs, value: v } = d;
  const bot = v.actor.endsWith("[bot]");
  const score = bot
    ? 0
    : v.eventType === "WatchEvent"
      ? 1
      : v.eventType === "ForkEvent"
        ? 2
        : 0;
  const threshold = Math.max(10, 5 * (docs.baselines?.meanAttention ?? 0));
  const removed = Object.keys(d.raw).filter(
    (k) => !Object.keys(v).some((key) => sources[key].split(".")[0] === k),
  );
  return (
    <>
      {heading}
      <section className="card trace">
        <div className="tools">
          <label>
            Archive hour · UTC
            <select
              value={hour}
              onChange={(e) => {
                setHour(e.target.value);
                pick(0);
              }}
            >
              <option value="">Latest published · {d.hour}</option>
              {d.hours.map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </label>
          <label>
            Event {i + 1} of {d.samples.length}
            <select value={i} onChange={(e) => pick(+e.target.value)}>
              {d.samples.map((s, j) => (
                <option key={j} value={j}>
                  {j + 1} · {s.time.slice(11, 19)} · {s.type} · {s.repo}
                </option>
              ))}
            </select>
          </label>
          <button disabled={!i} onClick={() => pick(i - 1)}>
            Previous
          </button>
          <button
            className="purple"
            disabled={i >= d.samples.length - 1}
            onClick={() => pick(i + 1)}
          >
            Next event
          </button>
        </div>
        <p>
          First {d.samples.length} records from {d.hour}.json.gz. Latest follows
          completed producer files. This is an archive sample, not a live Kafka
          capture.
        </p>
        <div className="tools">
          <em>{v.eventType}</em>
          <Repo name={v.repo} />
          <span>@{v.actor}</span>
          <time>{v.createdAt}</time>
        </div>
      </section>
      <div className="split trace">
        <section className="card">
          <h2>01 · GH Archive</h2>
          <p>Original event · all fields</p>
          <Json value={d.raw} />
        </section>
        <section className="card">
          <h2>02 · Producer</h2>
          <p>{Object.keys(v).length} fields retained for this event</p>
          {Object.keys(v).map((k) => (
            <div className="fieldline" key={k}>
              <code>{sources[k]}</code>
              <ArrowRight size={14} />
              <strong>{k}</strong>
            </div>
          ))}
          <p>
            Omitted top-level fields include {removed.join(", ") || "none"}.
            Only the actor login and repository name survive from those objects.
            Only CreateEvent can carry a reference type and description.
          </p>
        </section>
      </div>
      <div className="split trace">
        <section className="card">
          <h2>03 · Kafka</h2>
          <p>
            Reconstructed value on <b>github-events</b> · key {v.repo}
          </p>
          <Json value={v} />
        </section>
        <section className="card">
          <h2>04 · Spark Streaming</h2>
          <p>
            <em className={bot ? "" : "green"}>
              {bot ? "Filtered bot" : "Passes bot filter"}
            </em>
          </p>
          <p>
            {bot
              ? "Logins ending in [bot] are excluded before aggregation."
              : "If unique and on time, this contributes one event and " +
                score +
                " attention points. Stars add 1 and forks add 2."}
          </p>
          <p>
            Spark checks duplicate IDs and late arrivals. The archive alone
            cannot confirm whether Spark counted this ID.
          </p>
          <p>
            Five-minute window starts at <b>{d.start}</b> using created_at.
          </p>
          {v.refType === "repository" && !bot && (
            <p>
              A repository creation can also supply metadata for enrichment.
            </p>
          )}
        </section>
      </div>
      <section className="card trace">
        <h2>05 · MongoDB and spike detection</h2>
        <p>
          {docs.windows
            ? docs.windows.totalEvents.toLocaleString() +
              " events across all repositories in this window."
            : "No saved global window."}{" "}
          {docs.repo_windows
            ? "Repository attention was " + docs.repo_windows.attention + "."
            : "No saved repository window."}{" "}
          The five-minute threshold is {Number(threshold.toFixed(2))} using{" "}
          {docs.baselines
            ? "five times the stored mean with a minimum of 10"
            : "the minimum because no baseline was found"}
          .
        </p>
        <p>
          These are selected stored fields. Repository metadata and the baseline
          are current snapshots. An alert matches here only if its episode
          started in this window. Enrichment and explanations run separately.
        </p>
        {Object.entries(docs).map(([name, obj]) =>
          obj ? (
            <details key={name}>
              <summary>{name} · View document</summary>
              <Json value={obj} />
            </details>
          ) : (
            <p key={name}>
              <code>{name}</code> · No matching document
            </p>
          ),
        )}
      </section>
    </>
  );
}
