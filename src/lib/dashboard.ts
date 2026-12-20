export function dashboardTargets(raw: unknown, defaults: { STEPS: number; SLEEP: number; WATER: number }) {
  if (typeof raw === "string") {
    try { raw = JSON.parse(raw); } catch { raw = null; }
  }
  const values = raw as Record<string, unknown> | null;
  const positive = (key: string, fallback: number) => {
    const n = Number(values?.[key]);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };
  return {
    steps: positive("steps", defaults.STEPS),
    sleep: positive("sleep", defaults.SLEEP),
    water: positive("water", defaults.WATER),
  };
}

// The weekly API returns Monday through Sunday, including empty future days.
export function previousWeight(rows: readonly { Day?: string; Weight?: unknown }[], today: string) {
  const end = rows.findIndex(row => row.Day === today);
  for (let i = end - 1; i >= 0; i--) {
    const Weight = Number(rows[i].Weight);
    if (Number.isFinite(Weight) && Weight > 0) return { Weight };
  }
  return null;
}
