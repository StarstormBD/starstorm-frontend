import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { link } from "./data";
export function State({
  q,
  empty = false,
}: {
  q: {
    isError: boolean;
    isPending: boolean;
    error: Error | null;
    refetch: () => unknown;
  };
  empty?: boolean;
}) {
  if (!q.isError && !q.isPending && !empty) return null;
  return (
    <div role="status" className="empty">
      {q.isError ? (
        <>
          {q.error?.message || "API unavailable"}{" "}
          <button onClick={() => q.refetch()}>Retry</button>
        </>
      ) : q.isPending ? (
        "Loading…"
      ) : (
        "No matching data yet."
      )}
    </div>
  );
}
export function Repo({ name }: { name: string }) {
  const owner = name.split("/")[0];
  return (
    <Link className="repo" to={link(name)}>
      <span
        className="avatar"
        aria-hidden="true"
        style={{
          background:
            "hsl(" +
            ([...owner].reduce((a, c) => a + c.charCodeAt(0), 0) % 360) +
            " 53% 27%)",
        }}
      >
        {owner[0]}
        <img
          alt=""
          src={
            "https://github.com/" + encodeURIComponent(owner) + ".png?size=64"
          }
          loading="lazy"
          onError={(e) => (e.currentTarget.hidden = true)}
        />
      </span>
      <span>{name}</span>
    </Link>
  );
}
export function Title({
  children,
  right,
}: {
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="row title">
      <h1>{children}</h1>
      {right}
    </div>
  );
}
export function Metric({
  name,
  value,
  sub,
  icon,
}: {
  name: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <section className="card metric">
      <div>
        {icon}
        {name}
      </div>
      <strong>{value}</strong>
      <small>{sub}</small>
    </section>
  );
}
export function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <svg className="spark" viewBox="0 0 100 30" aria-hidden>
      <polyline
        stroke="#00ad69"
        strokeWidth="2"
        strokeLinejoin="round"
        fill="none"
        points={values
          .map((v, i) =>
            [
              (i * 100) / Math.max(1, values.length - 1),
              27 - (24 * v) / max,
            ].join(","),
          )
          .join(" ")}
      />
    </svg>
  );
}
export function Download({ rows, name }: { rows: unknown[]; name: string }) {
  return (
    <button
      onClick={() => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(rows, null, 2)], {
            type: "application/json",
          }),
        );
        a.download = name + ".json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }}
    >
      Export JSON
    </button>
  );
}
export function useFocus(id: string) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia("(max-width:760px)").matches && id)
      ref.current?.scrollIntoView({ block: "start" });
  }, [id]);
  return ref;
}
