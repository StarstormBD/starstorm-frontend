const explanation: Record<string, string> = {
  hll: "HyperLogLog estimates unique users in each window from hashed user IDs. A smaller target deviation (RSD) allocates more memory to the sketch.",
  cms_top10:
    "Count-Min Sketch estimates repository counts. Overlap measures how many repositories also appear in the exact top ten, regardless of ordering.",
  cms_star_farm:
    "The sketch estimates counts used to flag suspicious starring activity. Hash collisions can inflate counts. Compare false flags in the additional measurements.",
  bloom:
    "The filter tests whether a repository may already be enriched. A positive can require a database check. The false-positive rate measures how often absent repositories test positive.",
  lsh: "Locality-sensitive hashing shortlists repositories that share a band. Recall measures how many exact top-ten neighbors survive. More candidates generally cost more search time.",
};
export function Method({ name }: { name: string }) {
  return <p>{explanation[name]}</p>;
}
