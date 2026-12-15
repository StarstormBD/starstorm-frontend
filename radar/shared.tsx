import { ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  AudioLines,
  Braces,
  Boxes,
  Orbit,
  CodeXml,
} from "lucide-react";
import { fmt, repoPath } from "./data";
export function Panel({
  title,
  action,
  children,
  cls = "",
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  cls?: string;
}) {
  return (
    <section className={"card " + cls}>
      <div className="heading">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Empty({
  children = "No data for this selection.",
}: {
  children?: ReactNode;
}) {
  return <p className="empty">{children}</p>;
}
export function Loading({ error }: { error?: Error | null }) {
  return error ? (
    <div className="card" role="alert">
      {error.message} · <button onClick={() => location.reload()}>Retry</button>
    </div>
  ) : (
    <div className="card loading" role="status">
      Loading results…
    </div>
  );
}
export function Badge({ repo }: { repo: string }) {
  const n = [...repo].reduce((a, v) => a + v.charCodeAt(0), 0) % 5;
  const Icon = [AudioLines, Braces, Boxes, Orbit, CodeXml][n];
  return (
    <span className={"badge b" + n}>
      <Icon size={20} />
    </span>
  );
}
export function RepoLink({ repo }: { repo: string }) {
  return (
    <Link className="repo" to={repoPath(repo)}>
      <Badge repo={repo} />
      <strong>{repo}</strong>
    </Link>
  );
}
export function Tabs({
  items,
  value,
  onChange,
}: {
  items: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="tabs">
      {items.map((x) => (
        <button key={x} aria-pressed={x === value} onClick={() => onChange(x)}>
          {x}
        </button>
      ))}
    </div>
  );
}
export function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return <span>—</span>;
  const max = Math.max(1, ...values);
  const p = values
    .map(
      (v, i) => (i * 100) / (values.length - 1) + "," + (29 - (v * 27) / max),
    )
    .join(" ");
  return (
    <svg className="spark" viewBox="0 0 100 32" aria-label="Attention history">
      <polygon points={"0,32 " + p + " 100,32"} fill="#d9f9e9" />
      <polyline fill="none" stroke="#00ac69" strokeWidth="1.7" points={p} />
    </svg>
  );
}
export function Bars({ bars }: { bars: { name: string; value: number }[] }) {
  const [selected, pick] = useState(-1);
  const max = Math.max(1, ...bars.map((b) => b.value));
  const top = bars.findIndex((b) => b.value === max);
  const active = bars[selected] ? selected : top;
  return !bars.length ? (
    <Empty />
  ) : (
    <div className="barsBox">
      <div className="barLabel">
        {bars[active]?.name} <strong>{fmt(bars[active]?.value)}</strong>
      </div>
      <div className="bars">
        {bars.map((b, i) => (
          <button
            key={i}
            onFocus={() => pick(i)}
            onMouseEnter={() => pick(i)}
            onClick={() => pick(i)}
            aria-label={b.name + " " + b.value}
            className={i === active ? "chosen" : ""}
          >
            <i style={{ height: Math.max(0.5, (b.value / max) * 100) + "%" }} />
            <small>{bars.length <= 12 || i % 3 === 0 ? b.name : ""}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
export function Pagination({
  page,
  onPage,
  more,
}: {
  page: number;
  onPage: (n: number) => void;
  more: boolean;
}) {
  return (
    <div className="pager">
      <button disabled={!page} onClick={() => onPage(page - 1)}>
        Previous
      </button>{" "}
      {page + 1}{" "}
      <button disabled={!more} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </div>
  );
}
export function useDelay(s: string) {
  const [v, set] = useState(s);
  useEffect(() => {
    const id = setTimeout(() => set(s), 300);
    return () => clearTimeout(id);
  }, [s]);
  return v;
}
export function More({ to, label }: { to: string; label: string }) {
  return (
    <Link className="more" aria-label={label} to={to}>
      <ArrowUpRight size={19} />
    </Link>
  );
}
