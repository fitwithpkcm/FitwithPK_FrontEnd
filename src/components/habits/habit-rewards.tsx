import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Award, Bell, Check, ChevronDown, Flame, ShieldCheck, Share2, Timer, Trophy } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import toast from "react-hot-toast";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { HabitMedal, HabitProgress, IHabitDayResponse } from "../../interface/IHabit";
import { habitAlerts, HabitPreferences } from "../../services/HabitService";
import { ConfettiFall } from "./habit-celebration";

export async function snoozeHabit(IdAssignment: number, Day: string) {
  try {
    const { time } = await habitAlerts({ IdAssignment, Day });
    toast.success("Reminder set for " + time + " Dublin time");
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Could not snooze reminder");
  }
}

export function HabitSettings() {
  const { data, refetch, isError } = useQuery<HabitPreferences>({
    queryKey: ["habit-alerts"], queryFn: () => habitAlerts(),
  });
  const [draft, setDraft] = useState<HabitPreferences>();
  const [saving, setSaving] = useState(false);
  const prefs = draft ?? data;
  return <details className="mb-5 rounded-2xl border border-[var(--line)] bg-[var(--paper)] px-4">
    <summary className="flex items-center gap-2 cursor-pointer py-4 font-semibold">
      <Bell size={17} /> Habit reminders
      <span className="ml-auto text-xs font-normal text-[var(--muted)]">{prefs ? prefs.Enabled ? "On" : "Off" : ""}</span>
      <ChevronDown size={16} />
    </summary>
    {isError && <button className="pb-4" onClick={() => refetch()}>Unable to load settings. Retry</button>}
    {prefs && <form className="pb-4 space-y-3" onSubmit={async e => {
      e.preventDefault();
      setSaving(true);
      try {
        await habitAlerts(prefs);
        await refetch();
        setDraft(undefined);
        toast.success("Habit preferences saved");
      } catch { toast.error("Could not save preferences"); }
      finally { setSaving(false); }
    }}>
      <label className="flex items-center gap-2"><input type="checkbox" checked={!!prefs.Enabled}
        onChange={e => setDraft({ ...prefs, Enabled: Number(e.target.checked) })} /> Allow habit alerts</label>
      <div className="grid grid-cols-2 gap-3">
        {(["QuietStart", "QuietEnd"] as const).map(key => <label key={key} className="text-xs">
          {key === "QuietStart" ? "Quiet from" : "Until"}
          <input required type="time" value={prefs[key]} className="mt-1 block w-full min-w-0 rounded-lg border p-2 bg-transparent text-base"
            onChange={e => setDraft({ ...prefs, [key]: e.target.value })} />
        </label>)}
      </div>
      <p className="text-xs leading-relaxed text-[var(--muted)]">Dublin time. Set both times equal to allow alerts all day. Device notifications must also be enabled.</p>
      <button disabled={saving} className="bg-teal-700 text-white rounded-xl px-4 py-2 font-semibold">Save preferences</button>
    </form>}
  </details>;
}

export function HabitTrack({ p, day, done }: { p: HabitProgress; day: string; done: boolean }) {
  const reduce = useReducedMotion();
  const risk = !done && p.current > 0 && !p.freezes;
  return <div className="w-full space-y-3 text-xs">
    <div className="flex flex-wrap gap-x-4 gap-y-2 items-center font-semibold tabular-nums">
      <motion.span key={p.current} animate={reduce ? {} : { scale: [1, 1.08, 1] }} className="flex items-center gap-1">
        <Flame size={16} className="text-orange-500" />Streak {p.current}
      </motion.span>
      <span className="flex items-center gap-1"><Trophy size={15} className="text-amber-500" /> Best {p.best}</span>
      <span className="flex items-center gap-1"><ShieldCheck size={16} className="text-sky-500" />{p.freezes} {p.freezes === 1 ? "freeze" : "freezes"}</span>
    </div>
    <div className="flex gap-1.5" aria-label="Recent scheduled days">
      {p.recent.map((status, i) => <span key={i} title={status} aria-label={status}
        className={`grid h-6 flex-1 place-items-center rounded-lg ${status === "done" ? "bg-teal-700 text-white" : status === "protected" ? "bg-sky-100 text-sky-800" : "bg-[var(--soft)]"}`}>
        {status === "done" ? <Check size={14} /> : status === "protected" ? <ShieldCheck size={14} /> : status === "pending" ? "○" : "–"}
      </span>)}
    </div>
    {p.next ? <div>
      <div className="flex justify-between gap-2 mb-1.5">
        <span className="flex items-center gap-1 font-semibold"><Award size={15} />{p.next.name}</span>
        <span>{p.current} / {p.next.count}</span>
      </div>
      <div className="h-1.5 rounded-full bg-[var(--line)] overflow-hidden">
        <motion.div initial={false} animate={{ width: (100 * p.current / p.next.count) + "%" }}
          transition={{ duration: reduce ? 0 : .5 }} className="h-full rounded-full bg-gradient-to-r from-teal-600 to-emerald-400" />
      </div>
    </div> : <strong>All milestones earned</strong>}
    <div className="flex items-center justify-between gap-2 text-[var(--muted)]">
      <span className={risk ? "font-semibold text-amber-700 dark:text-amber-300" : ""}>{done ? "Complete for today" : risk ? "Streak at risk today" : p.missed ? "A fresh start today" : "Ready when you are"}</span>
      {!done && <button onClick={() => snoozeHabit(p.IdAssignment, day)}
        className="flex shrink-0 items-center gap-1 rounded-lg bg-[var(--soft)] px-2 py-2 font-semibold">
        <Timer size={14} /> Snooze 30m
      </button>}
    </div>
  </div>;
}

export type Win = { habit: string; medal: HabitMedal };

async function share({ habit, medal }: Win) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const gradient = ctx.createLinearGradient(0, 0, 1080, 1080);
  gradient.addColorStop(0, "#102329");
  gradient.addColorStop(1, "#086c5b");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.textAlign = "center";
  ctx.fillStyle = "#99f6e4";
  ctx.font = "bold 42px sans-serif";
  ctx.fillText("FITWITHPK   /   HABITS", 540, 130);
  ctx.strokeStyle = "#fcd88e";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(540, 430, 200, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#fcd88e";
  ctx.font = "bold 160px sans-serif";
  ctx.fillText(String(medal.count), 540, 455);
  ctx.font = "bold 32px sans-serif";
  ctx.fillText("STREAK", 540, 530);
  ctx.fillStyle = "white";
  ctx.font = "bold 74px sans-serif";
  ctx.fillText(medal.name, 540, 775, 940);
  ctx.font = "48px sans-serif";
  ctx.fillText(habit, 540, 870, 940);
  ctx.font = "34px sans-serif";
  ctx.fillText("fitwithpk.com", 540, 1000);
  canvas.toBlob(async blob => {
    if (!blob) return toast.error("Couldn't create card");
    const file = new File([blob], "fitwithpk-streak.png", { type: "image/png" });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
    } catch (e) { if (e instanceof Error && e.name === "AbortError") return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
}

export function MedalDialog({ win, close }: { win: Win; close: () => void }) {
  return <Dialog open onOpenChange={open => { if (!open) close(); }}>
    <DialogContent className="max-w-sm w-[92vw] rounded-3xl border-0 bg-gradient-to-b from-teal-900 to-slate-950 text-white text-center p-7">
      <ConfettiFall />
      <p className="text-xs font-bold tracking-[.22em] text-teal-200">FITWITHPK · HABITS</p>
      <div className="mx-auto grid place-items-center w-24 h-24 rounded-full bg-gradient-to-br from-amber-100 to-amber-400 text-amber-950 ring-4 ring-amber-200/20 shadow-xl">
        <Award size={50} />
      </div>
      <DialogTitle className="text-3xl">{win.medal.name}</DialogTitle>
      <DialogDescription className="text-teal-100 break-words">{win.habit} · Streak of {win.medal.count}</DialogDescription>
      <button className="flex justify-center items-center gap-2 bg-white text-teal-950 font-semibold rounded-xl py-3" onClick={() => share(win)}>
        <Share2 size={17} /> Share achievement
      </button>
      <button onClick={close}>Continue</button>
    </DialogContent>
  </Dialog>;
}

export function MedalShelf({ progress }: { progress: IHabitDayResponse["Progress"] }) {
  const [win, setWin] = useState<Win>();
  return <div className="mb-5 space-y-4">
    <h2 className="font-bold text-base">Habit milestones</h2>
    {progress?.map(p => <div key={p.IdAssignment} className="rounded-2xl bg-[var(--paper)] border p-4">
      <p className="font-semibold break-words">{p.Name} · Best {p.best}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {p.earned.map(medal => <button key={medal.count} onClick={() => setWin({ medal, habit: p.Name })}
          className="flex items-center gap-1 rounded-xl bg-amber-100 text-amber-950 px-3 py-2 text-xs font-bold">
          <Award size={16} /> {medal.name} · {medal.count}
        </button>)}
      </div>
      {p.next && <p className="text-xs mt-2">Next up · {p.next.name} at {p.next.count} consecutive completions</p>}
    </div>)}
    {win && <MedalDialog win={win} close={() => setWin(undefined)} />}
    <h2 className="font-bold text-base">Overall achievements</h2>
  </div>;
}
