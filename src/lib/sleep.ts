export type SleepDetails = {
  bedtime?: string | null;
  wakeTime?: string | null;
  quality?: number | null;
};

export type SleepLog = { Sleep: number; SleepDetails: SleepDetails };
export const ratings = ["Poor", "Fair", "Okay", "Good", "Excellent"];

export function timeMinutes(value: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return NaN;
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
}

export function sleepMinutes(start: string, end: string) {
  return (timeMinutes(end) - timeMinutes(start) + 1440) % 1440;
}

export function clockTime(minutes: number) {
  const n = Math.round(minutes) % 1440;
  return String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");
}

export function sleepSummary(details?: SleepDetails | null) {
  if (!details) return "";
  const { bedtime, wakeTime, quality } = details;
  return [bedtime && wakeTime && bedtime + " – " + wakeTime, quality && ratings[quality - 1]].filter(Boolean).join(" · ");
}
