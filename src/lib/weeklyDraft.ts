import moment from "moment";
import type { IBodyMeasurement } from "../interface/IBodyMeasurement";

export const weeklyFields = [
  ["Weight", "Weight", "kg"], ["Waist", "Waist", "cm"],
  ["BodyHip", "Hip", "cm"], ["Neck", "Neck", "cm"],
  ["Chest", "Chest", "cm"], ["Quadriceps", "Thigh", "cm"],
  ["UpperArm", "Biceps", "cm"],
] as const;

export type WeeklyDraft = Record<typeof weeklyFields[number][0], string>;

export function weeklyDraft(row?: IBodyMeasurement, base?: WeeklyDraft) {
  const values = {} as WeeklyDraft;
  for (const [key] of weeklyFields) {
    values[key] = Number(row?.[key]) > 0 ? String(row?.[key]) : base?.[key] ?? "";
  }
  return values;
}

export function previousWeek(rows: IBodyMeasurement[], selected: Date) {
  const start = moment(selected).startOf("isoWeek");
  const prior = start.clone().subtract(1, "week");
  let latest: moment.Moment | undefined;
  let source: IBodyMeasurement | undefined;
  for (const row of rows) {
    const date = moment(row.DateRange, "DD-MM-YYYY", true);
    if (!date.isValid() || !date.isBefore(start) || (latest && !date.isAfter(latest))) continue;
    if (!weeklyFields.some(([key]) => Number(row[key]) > 0)) continue;
    latest = date;
    source = row;
  }
  return source && latest ? { source, date: latest, isPreviousWeek: !latest.isBefore(prior) } : undefined;
}
