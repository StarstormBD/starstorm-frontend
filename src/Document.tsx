import { useState } from "react";
export function Doc({ row }: { row: Record<string, unknown> }) {
  const [msg, set] = useState("Copy JSON");
  const json = JSON.stringify(row, null, 2);
  return (
    <>
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(json);
            set("Copied");
          } catch {
            set("Select the text to copy");
          }
          setTimeout(() => set("Copy JSON"), 2500);
        }}
      >
        {msg}
      </button>
      <pre>{json}</pre>
    </>
  );
}
