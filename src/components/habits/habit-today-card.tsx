import React, { useState } from "react";
import { MedalDialog, snoozeHabit, Win } from "./habit-rewards";
import { idbConsumePendingNav } from "../../lib/notif-idb";
import { Link } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronRight, Flame, History, Trophy } from "lucide-react";
import moment from "moment";
import toast from "react-hot-toast";

import { RENDER_URL } from "../../common/Urls";
import { getMyHabitsForDay, markBadgesSeen, toggleHabitLog } from "../../services/HabitService";
import { IHabitBadge, IHabitDayResponse, IHabitForDay } from "../../interface/IHabit";
import { ConfettiFall, ShimmerSweep, haptic } from "./habit-celebration";
import { BadgeUnlockDialog } from "./badge-unlock-dialog";
import { HabitRow } from "./habit-row";
import { HabitDaySheet } from "./habit-day-sheet";

const WIRE = "DD-MM-YYYY";
export const habitToday = () => new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Dublin", day: "2-digit", month: "2-digit", year: "numeric"
}).format(new Date()).replace(/\//g, "-");

/**
 * "Today's habits" section for the student home page.
 *
 * Renders nothing at all when the coach hasn't assigned any habits, so the
 * home page is unchanged for students who aren't using the feature.
 */
export function HabitTodayCard({showHistory=true}:{showHistory?:boolean}={}) {
  const queryClient = useQueryClient();
  const reduce = useReducedMotion();
  const today = habitToday();
  const [win, setWin] = useState<Win>();

  const yesterday = moment(today, WIRE).subtract(1, "day").format(WIRE);

  const [badgeQueue, setBadgeQueue] = useState<IHabitBadge[]>([]);
  const [celebrating, setCelebrating] = useState(false);
  const [sheetDay, setSheetDay] = useState<string | null>(null);

  const { data, isLoading } = useQuery<IHabitDayResponse>({
    queryKey: ["my-habits-today", today],
    queryFn: () => getMyHabitsForDay({ Day: today }).then((res) => res.data.data),
  });

  // Yesterday is still inside the log window, so offer a way back to it —
  // otherwise a late-night tick is lost and the streak breaks unfairly.
  const { data: yesterdayData } = useQuery<IHabitDayResponse>({
    queryKey: ["my-habits-day", yesterday],
    queryFn: () => getMyHabitsForDay({ Day: yesterday }).then((res) => res.data.data),
  });
  const yesterdayMissed = (() => {
    const s = yesterdayData?.Summary;
    if (!s || s.TotalHabits === 0) return 0;
    return s.TotalHabits - s.CompletedHabits;
  })();

  // Badges earned while the app was closed (e.g. by a linked-metric auto-tick)
  // still get their celebration the next time the home page opens.
  React.useEffect(() => {
    if (data?.UnseenBadges?.length && badgeQueue.length === 0) setBadgeQueue(data.UnseenBadges);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.UnseenBadges]);

  const toggle = useMutation({
    mutationFn: toggleHabitLog,
    onSuccess: (res, variables) => {
      const payload: IHabitDayResponse | undefined = res.data?.data;
      if (!res.data?.success) {
        toast.error(res.data?.message ?? "Couldn't save that");
        return;
      }
      queryClient.setQueryData(["my-habits-today", today], payload);
      queryClient.invalidateQueries({ queryKey: ["my-habit-badges"] });
      const p = payload?.Progress?.find(item => item.IdAssignment === variables.IdAssignment);
      const old = data?.Progress?.find(item => item.IdAssignment === variables.IdAssignment);
      if (p && old && p.total > old.total) {
        const medal = p.earned.find(item => item.count > old.best);
        if (medal) setWin({ habit: p.Name, medal });
        else toast.success(p.best > old.best && old.best
          ? p.Name + " · Personal best of " + p.best + "!"
          : p.Name + (p.total % 7 === 0 ? " · Freeze earned!" : " · Nicely done!"));
      }
      // Keep the home page's other cards honest — the streak pill and any
      // linked tracker may have moved.
      queryClient.invalidateQueries({ queryKey: ["my-habit-stats"] });
      queryClient.invalidateQueries({ queryKey: ["my-habit-history"] });

      if (payload?.Summary?.IsPerfectDay === 1) {
        setCelebrating(true);
        haptic([18, 60, 28]);
        window.setTimeout(() => setCelebrating(false), 3600);
      }
      if (payload?.NewBadges?.length) {
        window.setTimeout(() => setBadgeQueue((q) => [...q, ...payload.NewBadges!]), 850);
      }
    },
    onError: () => toast.error("Couldn't save that — try again"),
  });

  React.useEffect(() => {
    if (showHistory || !data?.Habits) return;
    const consume = async () => {
      const raw = await idbConsumePendingNav("habit-action");
      if (!raw) return;
      const { action, day, id } = JSON.parse(raw);
      const row = data.Habits.find(h => h.IdAssignment === id);
      if (!row || day !== today || day !== habitToday() || row.IsCompleted) {
        toast("This reminder is no longer active.");
        return;
      }
      if (action === "snooze") await snoozeHabit(id, day);
      if (action === "done" && !row.LinkedMetric)
        toggle.mutate({ IdAssignment: id, Day: day, CompletedCount: row.TargetCount });
    };
    const check = () => { consume().catch(() => toast.error("Open the habit to update it.")); };
    const listener = (event: MessageEvent) => { if (event.data?.type === "HABIT_ACTION") check(); };
    check();
    navigator.serviceWorker?.addEventListener("message", listener);
    window.addEventListener("focus", check);
    return () => {
      navigator.serviceWorker?.removeEventListener("message", listener);
      window.removeEventListener("focus", check);
    };
  }, [showHistory, data, today, toggle.mutate]);

  const seen = useMutation({ mutationFn: markBadgesSeen });

  const dismissBadge = () => {
    const done = badgeQueue[0];
    setBadgeQueue((q) => q.slice(1));
    if (done) seen.mutate([done.BadgeKey]);
  };

  const [expanded, setExpanded] = useState<number>();
  const [view, setView] = useState<"pending" | "done" | "all">("pending");
  const [search, setSearch] = useState("");
  const pageSize = showHistory ? 3 : 6;
  const [limit, setLimit] = useState(pageSize);
  const habits = data?.Habits ?? [];
  if (isLoading || !habits.length) return showHistory ? null :
    <div role="status" className="mb-4 rounded-2xl bg-[var(--paper)] p-5 text-center">
      {isLoading ? "Loading habits…" : data ? "No habits scheduled today" : "Could not load today’s habits"}
    </div>;

  const completed = habits.filter((h) => h.IsCompleted === 1).length;
  const total = habits.length;
  const perfect = completed === total;
  const progress = new Map(data?.Progress?.map(p => [p.IdAssignment, p]));
  const filter = perfect && view === "pending" ? "done" : view;
  const filtered = habits.filter(h =>
    (filter === "all" || (filter === "done") === (h.IsCompleted === 1)) &&
    h.Name.toLowerCase().includes(search.trim().toLowerCase())
  );
  const stats = data?.Stats;
  const pct = total === 0 ? 0 : completed / total;

  const onToggle = (h: IHabitForDay) => {
    if (h.LinkedMetric) {
      toast(`"${h.Name}" ticks itself when you log your ${h.LinkedMetric.toLowerCase()}.`, { icon: "⚡" });
      return;
    }
    haptic(h.IsCompleted === 1 ? 8 : 15);
    toggle.mutate({ IdAssignment: h.IdAssignment, Day: today });
  };

  const onStep = (h: IHabitForDay, delta: number) => {
    const next = Math.max(0, Math.min(h.TargetCount, h.CompletedCount + delta));
    if (next === h.CompletedCount) return;
    haptic(10);
    toggle.mutate({ IdAssignment: h.IdAssignment, Day: today, CompletedCount: next });
  };

  return (
    <>
      {celebrating && <ConfettiFall />}
      {win ? <MedalDialog win={win} close={() => setWin(undefined)} />
        : <BadgeUnlockDialog badges={badgeQueue} onDismiss={dismissBadge} />}

      <motion.section
        className="relative mb-5 overflow-hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900"
        animate={perfect && !reduce ? { scale: [1, 1.02, 1] } : {}}
        transition={{ duration: 0.5 }}
        aria-labelledby="habits-today-heading"
      >
        {perfect && <ShimmerSweep />}

        <div className="relative flex items-center gap-3">
          <ProgressRing pct={pct} label={`${completed}/${total}`} perfect={perfect} />

          <div className="min-w-0 flex-1">
            <h2 id="habits-today-heading" className="text-base font-bold text-gray-900 dark:text-white">
              Today's habits
            </h2>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              {perfect
                ? "Every habit complete"
                : `${total - completed} to go — you've got this`}
            </p>
          </div>

          {!!stats?.CurrentStreak && (
            <motion.div
              key={stats.CurrentStreak}
              initial={reduce ? {} : { scale: 0.7 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 15 }}
              className="flex shrink-0 items-center gap-1 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-bold text-orange-600 dark:bg-orange-950/50 dark:text-orange-400"
            >
              <Flame className="h-3.5 w-3.5" />
              {stats.CurrentStreak}
            </motion.div>
          )}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {perfect ? (
            <motion.div
              key="banner"
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 240, damping: 18 }}
              className="mt-3 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 p-4 text-center text-white"
            >
              <Trophy className="mx-auto h-7 w-7" />
              <p className="mt-1.5 text-lg font-bold">Perfect day!</p>
              <p className="mt-0.5 text-xs text-white/90">
                All {total} habits done.
                {!!stats?.CurrentStreak && ` Streak now ${stats.CurrentStreak} day${stats.CurrentStreak === 1 ? "" : "s"}.`}
              </p>
            </motion.div>
          ) : null}
        </AnimatePresence>
        <div className="mt-4 flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800" role="group" aria-label="Filter habits">
          {([["pending", "To do", total - completed], ["done", "Done", completed], ["all", "All", total]] as const).map(([key, label, count]) => (
            <button type="button" key={key} aria-pressed={key === filter} disabled={!count}
              onClick={() => { setView(key); setLimit(pageSize); setExpanded(undefined); setSearch(""); }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold disabled:opacity-50 ${key === filter
                ? "bg-white text-teal-800 shadow-sm dark:bg-teal-800 dark:text-white"
                : "text-slate-600 dark:text-slate-300"}`}>
              {label} {count}
            </button>
          ))}
        </div>
        {total > 6 && <input type="search" aria-label="Find a habit" placeholder="Find a habit"
          value={search} onChange={e => { setSearch(e.target.value); setLimit(pageSize); }}
          className="mt-3 w-full rounded-xl border bg-transparent px-3 py-2 text-sm" />}
        {!filtered.length && <p className="py-4 text-center text-sm">No matching habits in this view.</p>}
        <ul>
          {filtered.slice(0, limit).map(h => (
            <HabitRow key={h.IdAssignment} habit={h} day={today}
              expanded={expanded === h.IdAssignment}
              onExpand={() => setExpanded(expanded === h.IdAssignment ? undefined : h.IdAssignment)}
              progress={progress.get(h.IdAssignment)} onToggle={onToggle} onStep={onStep} busy={toggle.isPending} />
          ))}
        </ul>
        {(filtered.length > limit || limit > pageSize) && (
          <button type="button" className="w-full rounded-xl bg-teal-50 py-2.5 text-xs font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-200"
            onClick={() => setLimit(filtered.length > limit ? limit + pageSize : pageSize)}>
            {filtered.length > limit ? `Show ${Math.min(pageSize, filtered.length - limit)} more` : "Show fewer"}
          </button>
        )}

        {yesterdayMissed > 0 && (
          <button
            type="button"
            onClick={() => setSheetDay(yesterday)}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-50 py-2 text-xs font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"
          >
            <History className="h-3.5 w-3.5" />
            Forgot yesterday? {yesterdayMissed} still open
          </button>
        )}

        {showHistory&&<Link
          href={RENDER_URL.STUDENT_HABITS}
          className="mt-3 flex items-center justify-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400"
        >
          Progress, badges &amp; reminders <ChevronRight className="h-3.5 w-3.5" />
        </Link>}
      </motion.section>

      <HabitDaySheet day={sheetDay} onClose={() => setSheetDay(null)} />
    </>
  );
}

// ── Pieces ────────────────────────────────────────────────────────

function ProgressRing({ pct, label, perfect }: { pct: number; label: string; perfect: boolean }) {
  const R = 16;
  const CIRC = 2 * Math.PI * R;
  return (
    <div className="relative h-14 w-14 shrink-0">
      <svg viewBox="0 0 40 40" className="h-14 w-14 -rotate-90">
        <circle cx="20" cy="20" r={R} fill="none" strokeWidth="4" className="stroke-gray-200 dark:stroke-gray-700" />
        <motion.circle
          cx="20"
          cy="20"
          r={R}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          className={perfect ? "stroke-amber-400" : "stroke-blue-500"}
          strokeDasharray={CIRC}
          animate={{ strokeDashoffset: CIRC * (1 - pct) }}
          transition={{ type: "spring", stiffness: 120, damping: 18 }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-gray-900 dark:text-white">
        {label}
      </div>
    </div>
  );
}
