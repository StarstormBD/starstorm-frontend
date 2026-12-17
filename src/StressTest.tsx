import { useState } from "react";
import { Plot } from "./Chart";
import { Download, Title } from "./kit";

// Measured results from starstorm-pipeline/documents/stress-test.md, 12 December 2026.
const comparison = [
  { metric: "Full pipeline keeps up", at10x: "Yes", at50x: "No" },
  {
    metric: "Measured replay duration",
    at10x: "2 h 24 min",
    at50x: "29.0 min",
  },
  {
    metric: "Input rate · average / busiest hour",
    at10x: "695 / 809 events/s",
    at50x: "3,471 / 4,035 events/s",
  },
  {
    metric: "Q1 window processing rate during replay",
    at10x: "695 events/s",
    at50x: "2,550 events/s",
  },
  {
    metric: "Q1 event age · median / max",
    at10x: "3.5 / 41 s",
    at50x: "142 / 458 s",
  },
  {
    metric: "Peak Q1 backlog",
    at10x: "27,000 events",
    at50x: "1,563,000 events",
  },
  {
    metric: "Q1 catch-up after replay ends",
    at10x: "Keeps up during replay",
    at50x: "3.7 min",
  },
  {
    metric: "Windows saved within 30 s of watermark",
    at10x: "282 / 285 (98.9%)",
    at50x: "142 / 285 (49.8%)",
  },
  {
    metric: "Alerts opened within 30 s of watermark",
    at10x: "254 / 255 (99.6%)",
    at50x: "141 / 257 (54.9%)",
  },
  {
    metric: "Windows matching reference",
    at10x: "285 / 285",
    at50x: "285 / 285",
  },
  {
    metric: "Alerts produced",
    at10x: "255 · all correct",
    at50x: "257 · 3 repos with incorrect alerts",
  },
  {
    metric: "Container memory · typical / max",
    at10x: "6.2 / 6.5 GB",
    at50x: "6.2 / 6.5 GB",
  },
];

const latency = {
  windows: {
    label: "Window counts and top 10",
    at10x: [9.3, 19.1, 33.3],
    at50x: [30.4, 57.6, 107.0],
  },
  users: {
    label: "Distinct users",
    at10x: [5.3, 9.7, 25.7],
    at50x: [16.7, 32.6, 63.7],
  },
  alerts: {
    label: "Alerts opened",
    at10x: [8.6, 13.5, 31.0],
    at50x: [28.9, 67.9, 95.2],
  },
};

const queries = [
  {
    name: "q1-windows",
    task: "Counts and top 10",
    at10x: "4.1 / 11.3 s",
    at50x: "34.5 / 65.6 s",
    keepsUp: "No",
  },
  {
    name: "q1-window-users",
    task: "Distinct users",
    at10x: "4.5 / 8.5 s",
    at50x: "16.7 / 32.8 s",
    keepsUp: "Yes",
  },
  {
    name: "q1-new-repos",
    task: "New repos to enrich",
    at10x: "1.9 / 3.8 s",
    at50x: "6.6 / 17.0 s",
    keepsUp: "Yes",
  },
  {
    name: "q3-attention",
    task: "Attention score",
    at10x: "1.6 / 3.0 s",
    at50x: "2.7 / 6.2 s",
    keepsUp: "Yes",
  },
  {
    name: "q2-alerts",
    task: "Alerts and star farms",
    at10x: "1.3 / 2.9 s",
    at50x: "2.6 / 6.4 s",
    keepsUp: "Yes",
  },
];

export default function StressTest() {
  const [result, setResult] = useState<keyof typeof latency>("windows");
  const selected = latency[result];
  return (
    <>
      <Title right={<Download rows={comparison} name="stress-test-10x-50x" />}>
        Stress test
      </Title>
      <section className="card">
        <h2>The full pipeline sustained 10× on the tested PC</h2>
        <p>
          At 50×, Q1 window processing fell behind by up to 1.56 million events
          and caught up 3.7 minutes after the replay ended. All 285 windows
          matched the reference at both speeds. The 50× run produced incorrect
          alerts for 3 repositories.
        </p>
        <small>
          Measured 12 December 2026 · One run per speed · Full pipeline running
        </small>
      </section>
      <section className="card">
        <h2>10× and 50× comparison</h2>
        <div className="table">
          <table>
            <thead>
              <tr>
                <th scope="col">Measurement</th>
                <th scope="col">10× replay</th>
                <th scope="col">50× replay</th>
              </tr>
            </thead>
            <tbody>
              {comparison.map((row) => (
                <tr key={row.metric}>
                  <th scope="row">{row.metric}</th>
                  <td>{row.at10x}</td>
                  <td>{row.at50x}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card">
        <div className="row">
          <h2>Time to MongoDB</h2>
          <select
            aria-label="Latency result"
            value={result}
            onChange={(e) => setResult(e.target.value as keyof typeof latency)}
          >
            {Object.entries(latency).map(([key, value]) => (
              <option key={key} value={key}>
                {value.label}
              </option>
            ))}
          </select>
        </div>
        <p>
          Seconds from the watermark passing the window end. This measurement
          excludes time spent waiting in the input backlog.
        </p>
        <Plot
          bars
          label={selected.label + " latency (seconds)"}
          names={[
            "10× median",
            "10× p95",
            "10× max",
            "50× median",
            "50× p95",
            "50× max",
          ]}
          values={[...selected.at10x, ...selected.at50x]}
          base={30}
        />
        <small>
          The dashed line marks the 30-second target. p95 means 95% of results
          arrived within that time.
        </small>
        <div className="table">
          <table>
            <thead>
              <tr>
                <th scope="col">Result</th>
                <th scope="col">10× median / p95 / max</th>
                <th scope="col">50× median / p95 / max</th>
              </tr>
            </thead>
            <tbody>
              {Object.values(latency).map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  <td>{row.at10x.join(" / ")} s</td>
                  <td>{row.at50x.join(" / ")} s</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card">
        <h2>Streaming query performance</h2>
        <p>
          Micro-batch duration, median / p95. Four of the five queries kept up
          at 50×.
        </p>
        <div className="table">
          <table>
            <thead>
              <tr>
                <th scope="col">Query</th>
                <th scope="col">10× batch duration</th>
                <th scope="col">50× batch duration</th>
                <th scope="col">Keeps up at 50×</th>
              </tr>
            </thead>
            <tbody>
              {queries.map((row) => (
                <tr key={row.name}>
                  <th scope="row">
                    {row.name}
                    <br />
                    <small>{row.task}</small>
                  </th>
                  <td>{row.at10x}</td>
                  <td>{row.at50x}</td>
                  <td>{row.keepsUp}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card">
        <h2>Test conditions</h2>
        <p>
          Replayed 6,005,191 events from 12 March 2025 with producer, Q1, Q2,
          Q3, enricher and explainer running alongside Kafka and MongoDB in
          Docker. Intel i5-9400F, 6 cores, 15.9 GB RAM, Windows 11. Docker had
          7.7 GB RAM and 2 GB swap. Other desktop apps were open during both
          runs.
        </p>
        <p>
          These are recorded measurements from the project stress test report.
          The 8 GB laptop target still needs testing. At 50×, out-of-order
          repository windows across Q2 batches caused the alert differences.
        </p>
      </section>
    </>
  );
}
