import React, { useState } from "react";
import moment from "moment";
import { Droplet, Moon, Footprints, Pencil, CheckCheck, Scale, Dumbbell, Salad } from "lucide-react";
import type { IDailyStats } from "../../interface/IDailyUpdates";
import { sleepSummary } from "../../lib/sleep";
import DietAdherenceBadge from "../ui/diet-adherence-badge";
import RatingSmiley from "../ui/rating-smiley";

type Goals = { steps: number; water: number; sleep: number };
const metrics = [
  { field: "Steps", goal: "steps", icon: Footprints },
  { field: "Water", goal: "water", icon: Droplet },
  { field: "Sleep", goal: "sleep", icon: Moon },
] as const;

export function metricValue(name: string, value: unknown) {
  if (value == null || value === "") return "–";
  const n = Number(value);
  if (name === "Sleep") {
    const minutes = Math.round(n * 60);
    return Math.floor(minutes / 60) + "h" + (minutes % 60 ? " " + minutes % 60 + "m" : "");
  }
  return n.toLocaleString("en-US") + (name === "Water" ? " L" : "");
}

export function UpdateCard({ row, goals, edit }: { row: IDailyStats; goals: Goals; edit: () => void }) {
  const date = moment(row.DayDate || row.Day, "DD-MM-YYYY");
  const workout = row.WorkOut ?? row.WorkOut_Follow;
  return <article className="journal-card">
    <header>
      <div>
        <h3>{date.isSame(moment(), "day") ? "Today" : date.format("dddd")}</h3>
        <span>{date.format("D MMM YYYY")}</span>
      </div>
      {Number(row.SeenByCoach) === 1 && <span className="journal-seen"><CheckCheck size={15}/> Reviewed</span>}
      <button onClick={edit} aria-label={"Edit update for " + date.format("D MMM")}><Pencil size={15}/> Edit</button>
    </header>
    <div className="journal-metrics">
      {metrics.map(({ field, goal, icon: Icon }) => (
        <div key={field} data-metric={field}>
          <span><Icon size={16}/>{field}</span>
          <strong>{metricValue(field, row[field])}</strong>
          <div className="journal-track"><i style={{width: Math.min(100, 100 * Number(row[field] || 0) / goals[goal]) + "%"}}/></div>
        </div>
      ))}
    </div>
    {sleepSummary(row.SleepDetails) && <p className="journal-sleep"><Moon size={14}/>{sleepSummary(row.SleepDetails)}</p>}
    <dl>
      <div><dt><Scale size={16}/>Weight</dt><dd>{row.Weight ? row.Weight + " kg" : "–"}</dd></div>
      <div><dt><Salad size={16}/>Diet adherence</dt><dd>{row.Diet_Follow ? <DietAdherenceBadge rating={row.Diet_Follow}/> : "–"}</dd></div>
      <div><dt><Dumbbell size={16}/>Workout</dt><dd>{workout ? <RatingSmiley rating={workout}/> : "–"}</dd></div>
    </dl>
    {row.Notes?.trim() && <p className="journal-note">{row.Notes}</p>}
  </article>;
}

export function WeekTrend({ rows, goals, date }: { rows: IDailyStats[]; goals: Goals; date: Date }) {
  const [index, select] = useState(0);
  const { field, goal } = metrics[index];
  const start = moment(date).startOf("isoWeek");
  const total = rows.reduce((sum, day) => sum + Number(day[field] || 0), 0);
  return <section className="journal-trend" data-metric={field}>
    <div className="flex items-center justify-between">
      <strong>{metricValue(field, total)}</strong>
      <span>{start.format("D MMM")} – {start.clone().add(6, "days").format("D MMM")}</span>
    </div>
    <div className="journal-options">
      {metrics.map((m, i) => <button key={m.field} aria-pressed={i === index} onClick={() => select(i)}>{m.field}</button>)}
    </div>
    <div className="journal-bars">
      {Array.from({ length: 7 }, (_, i) => {
        const day = start.clone().add(i, "days");
        const row = rows.find(r => r.Day === day.format("DD-MM-YYYY"));
        const value = Number(row?.[field] || 0);
        const pct = Math.min(100, 100 * value / goals[goal]);
        return <div key={i} title={metricValue(field, value)}>
          <b>{value ? Math.round(pct) + "%" : "–"}</b>
          <div><i style={{height: pct + "%"}}/></div>
          {day.format("ddd")}
        </div>;
      })}
    </div>
    <p>Daily goal · {metricValue(field, goals[goal])}</p>
  </section>;
}
