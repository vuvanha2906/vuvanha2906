// Loads fetched GitHub data (or clearly marked sample data) and derives streaks and shares.

/** Small deterministic random generator, so unchanged input gives unchanged cards. */
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sampleData() {
  const rnd = random(7);
  const start = Date.UTC(2025, 0, 5);
  const weeks = [];
  let total = 0;
  for (let w = 0; w < 53; w++) {
    weeks.push(
      Array.from({ length: 7 }, (_, d) => {
        const level = rnd() < 0.45 ? 0 : 1 + Math.floor(rnd() * 4);
        const count = level * 2;
        total += count;
        return { date: new Date(start + (w * 7 + d) * 864e5).toISOString().slice(0, 10), count, level };
      }),
    );
  }
  return {
    sample: true, commits: 320, pullRequests: 24, issues: 6, stars: 12, repos: 9, followers: 3,
    languages: { TypeScript: 52, Rust: 21, Go: 12, Python: 10, CSS: 5 }, total, weeks,
  };
}

export function streaks(weeks) {
  const days = weeks.flat();
  let longest = { length: 0, from: 0, to: 0 };
  let run = 0;
  days.forEach((d, i) => {
    run = d.count > 0 ? run + 1 : 0;
    if (run > longest.length) longest = { length: run, from: i - run + 1, to: i };
  });
  // Today may still be empty: the current streak then ends yesterday.
  let end = days.length - 1;
  if (end >= 0 && days[end].count === 0) end--;
  let start = end;
  while (start >= 0 && days[start].count > 0) start--;
  const current = { length: end - start, from: start + 1, to: end };
  const range = (s) => (s.length ? [days[s.from].date, days[s.to].date] : null);
  return { days, longest: { ...longest, range: range(longest) }, current: { ...current, range: range(current) } };
}

/** Whole percentages that add up to 100 (largest remainder), top five plus "Other". */
export function languageShares(languages) {
  const sorted = Object.entries(languages).sort((a, b) => b[1] - a[1]);
  const total = sorted.reduce((s, [, v]) => s + v, 0);
  if (!total) return [];
  const top = sorted.slice(0, 5);
  const rest = sorted.slice(5).reduce((s, [, v]) => s + v, 0);
  if (rest) top.push(["Other", rest]);
  const shares = top.map(([name, v]) => ({ name, exact: (v / total) * 100 }));
  for (const s of shares) s.percent = Math.floor(s.exact);
  let left = 100 - shares.reduce((s, x) => s + x.percent, 0);
  for (const s of [...shares].sort((a, b) => (b.exact % 1) - (a.exact % 1))) if (left-- > 0) s.percent++;
  return shares;
}
