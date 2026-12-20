import moment from "moment";
import type { IBodyMeasurement } from "../interface/IBodyMeasurement";

export function chronologicalMeasurements(records: IBodyMeasurement[]) {
  const unique = new Map<number, IBodyMeasurement>();
  for (const record of records) {
    const date = moment(record.DateRange, "DD-MM-YYYY", true);
    if (!date.isValid()) continue;
    const previous = unique.get(date.valueOf());
    if (!previous || Number(record.IdWeeklyStats) > Number(previous.IdWeeklyStats)) {
      unique.set(date.valueOf(), record);
    }
  }
  const sorted = Array.from(unique.entries()).sort(([a],[b]) => a-b).map(([,row]) => row);
  return sorted.map((row,i) => {
    const previous = sorted[i-1];
    const change = (a?:number,b?:number) => a==null || b==null ? undefined : Number((a-b).toFixed(1));
    return {
      ...row,
      WeightDifference:change(row.Weight,previous?.Weight),
      BodyFatDifference:change(row.BodyFat,previous?.BodyFat)
    };
  });
}
