import React, { useState } from "react";
import moment from "moment";
import { ArrowRight, BarChart3, Check, ChevronDown, ChevronLeft, ChevronRight, Droplet, Dumbbell, Footprints, Moon, Salad, Scale } from "lucide-react";
import { byDay, feedback, fields, Goals, labels, summarize, wire } from "../../lib/dailyInsights";
import type { IDailyStats } from "../../interface/IDailyUpdates";
import { metricValue } from "./UpdateCards";

const icons = { Steps: Footprints, Sleep: Moon, Weight: Scale, Water: Droplet, WorkOut: Dumbbell, Diet_Follow: Salad };
const units = { Steps: "", Sleep: " h", Weight: " kg", Water: " L", WorkOut: "/5", Diet_Follow: "/5" };

export default function DailyInsights({ rows, goals, date, edit, report }: {
  rows: IDailyStats[]; goals: Goals; date: Date; edit: () => void; report: string | null;
}) {
  const history = byDay(rows);
  const selected = moment(date);
  const { remaining, text } = feedback(history, selected.format(wire), goals);
  const latest = moment(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Dublin" }).format(new Date()), "DD/MM/YYYY")
    .startOf("isoWeek").subtract(1, "week");
  const requested = moment(report, wire, true);
  const [offset, setOffset] = useState(() => requested.isValid() && requested.isoWeekday() === 1
    ? Math.max(0, latest.diff(requested, "weeks")) : 0);
  const [open, setOpen] = useState(!!report);
  const start = latest.clone().subtract(offset, "weeks");
  const prior = start.clone().subtract(1, "week");
  const week = summarize(history, start.format(wire), goals.water);
  const previous = summarize(history, prior.format(wire), goals.water);
  const range = (d: moment.Moment) => d.format("D MMM") + " – " + d.clone().add(6, "days").format("D MMM YYYY");
  const older = rows.some(row => moment(row.DayDate || row.Day, wire, true).isBefore(start));
  const lead = week.complete - previous.complete;

  return <section aria-label="Daily insights" className="mb-5 overflow-hidden rounded-2xl border border-[var(--field-border)] bg-white text-[var(--field-text)] shadow-sm dark:bg-slate-900">
    <div className="bg-gradient-to-br from-[#112e33] via-[#104443] to-[#08645c] p-4 text-white sm:p-5" aria-live="polite">
      <div className="flex items-center justify-between gap-2 text-xs">
        <h2 className="font-bold uppercase tracking-widest text-lime-200">{selected.isSame(moment(), "day") ? "Today" : selected.format("D MMM")} · Daily check-in</h2>
        <span className="rounded-full bg-white/10 px-2.5 py-1 font-semibold tabular-nums">{6 - remaining.length}/6 logged</span>
      </div>
      <p className="my-3 max-w-xl text-base font-semibold leading-snug sm:text-lg">{text}</p>
      <div className="flex gap-1" aria-hidden>{fields.map((field, i) =>
        <span key={field} className={`h-1.5 flex-1 rounded-full ${i < 6 - remaining.length ? "bg-lime-300" : "bg-white/20"}`} />)}</div>
      {remaining.length ? <button className="mt-3 flex w-full items-center justify-between gap-3 text-left text-xs leading-relaxed text-teal-50"
        onClick={edit}>
        <span>{remaining.length === 6 ? "Start check-in" : "Still to add · " + remaining.map(f => labels[f]).join(", ")}</span>
        <ArrowRight size={17} className="shrink-0" />
      </button> : <p className="mt-3 flex items-center gap-1 text-xs text-lime-200"><Check size={16}/> Check-in complete</p>}
    </div>
    <button className="flex w-full items-center gap-3 p-4 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span className="rounded-xl bg-teal-50 p-2 text-teal-800 dark:bg-teal-950 dark:text-teal-200"><BarChart3 size={20}/></span>
      <span className="flex-1"><strong className="block text-sm">Weekly report</strong>
        <span className="text-xs opacity-80">{range(start)}</span></span>
      <ChevronDown size={18} className={open ? "rotate-180" : ""}/>
    </button>
    {open && <div className="border-t border-[var(--field-border)] p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <button aria-label="Previous report" disabled={!older} onClick={() => setOffset(offset + 1)}
          className="rounded-lg border p-2 disabled:opacity-30"><ChevronLeft size={16}/></button>
        <div className="text-center">
          <h3 className="font-bold">{week.complete} of 7 check-ins complete</h3>
          <p className="text-xs opacity-80">{previous.logged && week.logged
            ? lead === 0 ? "Same as the week before" : Math.abs(lead) + (lead > 0 ? " more" : " fewer") + " than the week before"
            : "Compared with " + range(prior)}</p>
        </div>
        <button aria-label="Next report" disabled={!offset} onClick={() => setOffset(offset - 1)}
          className="rounded-lg border p-2 disabled:opacity-30"><ChevronRight size={16}/></button>
      </div>
      {!week.logged ? <p className="mt-4 rounded-xl bg-[var(--field-bg)] p-4 text-center">No metrics logged for this week. Your report fills in automatically as you save daily updates.</p> :
        <>
          <p className="mt-4 rounded-xl bg-[var(--field-bg)] px-3 py-2 text-xs leading-relaxed">
            {week.logged} {week.logged === 1 ? "day" : "days"} logged · Water goal of {goals.water} L reached on {week.waterHits} days
          </p>
          <table className="mt-3 w-full text-right text-xs tabular-nums sm:text-sm">
            <caption className="mb-2 text-left text-xs">Daily averages compared with {range(prior)}</caption>
            <thead><tr><th className="text-left">Metric</th><th>Report</th><th>Prior</th><th>Change</th></tr></thead>
            <tbody>{week.averages.map(({ field, mean, count }, index) => {
              const Icon = icons[field];
              const before = previous.averages[index].mean;
              const round = (n: number) => field === "Steps" ? Math.round(n) : Number(n.toFixed(2));
              const value = (n: number | null) => n === null ? "—" : field === "Sleep" ? metricValue("Sleep", n) : round(n).toLocaleString("en-US") + units[field];
              const delta = mean === null || before === null ? null : field === "Sleep"
                ? Math.round(mean * 60) - Math.round(before * 60) : round(round(mean) - round(before));
              return <tr key={field} className="border-t border-[var(--field-border)]">
                <th scope="row" className="py-2.5 text-left font-medium">
                  <span className="flex items-center gap-1"><Icon size={14} className="hidden sm:block"/>{labels[field]}</span>
                  <span className="text-[11px] font-normal opacity-75">{count} {count === 1 ? "day" : "days"}</span>
                </th>
                <td className="font-bold">{value(mean)}</td><td>{value(before)}</td>
                <td>{delta === null ? "—" : (delta > 0 ? "+" : "") + delta.toLocaleString("en-US") + (field === "Sleep" ? "m" : "")}</td>
              </tr>;
            })}</tbody>
          </table>
          <p className="text-xs leading-relaxed opacity-75">Each average uses logged days only. A dash means no data. Ratings are out of five.</p>
        </>}
    </div>}
  </section>;
}
