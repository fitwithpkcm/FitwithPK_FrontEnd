import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import "../routine.css";
import { HabitSettings, MedalShelf } from "../../components/habits/habit-rewards";
import {HabitTodayCard, habitToday} from "../../components/habits/habit-today-card";
import { Award, Check, Flame, Loader2, Trophy } from "lucide-react";
import moment from "moment";

import { BASE_URL } from "../../common/Constant";
import { setBaseUrl } from "../../services/HttpService";
import { MobileNav } from "../../components/layout/mobile-nav";
import { HabitHeatmap } from "../../components/habits/habit-heatmap";
import { HabitMonthCalendar } from "../../components/habits/habit-month-calendar";
import { HabitTrendBars } from "../../components/habits/habit-trend-bars";
import { BadgeShelf } from "../../components/habits/badge-shelf";
import { HabitDaySheet } from "../../components/habits/habit-day-sheet";
import {
  getMyHabitsForDay, getMyHabitBadges, getMyHabitHistory, getMyHabitStats,
} from "../../services/HabitService";
import {
  IHabitDayResponse, IHabitBadgesResponse, IHabitDaySummary, IHabitStats, IHabitTrend,
} from "../../interface/IHabit";

const WIRE = "DD-MM-YYYY";
const TREND_DAYS = 30;

type Tab = "progress" | "overview" | "calendar" | "badges";

export default function HabitsPage() {
  const [tab, setTab] = useState<Tab>("overview");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  useEffect(() => {
    setBaseUrl(BASE_URL);
  }, []);

  // A year of history covers the heatmap, the calendar's back-paging and the
  // best-streak figure in one fetch.
  const { data: historyRes, isLoading: historyLoading,isError:historyError,refetch:retryHistory } = useQuery<{ History: IHabitDaySummary[] }>({
    queryKey: ["my-habit-history"],
    queryFn: () =>
      getMyHabitHistory({
        FromDate: moment().subtract(365, "days").format(WIRE),
        ToDate: moment().format(WIRE),
      }).then((res) => res.data.data),
  });

  const { data: statsRes, isLoading: statsLoading,isError:statsError,refetch:retryStats } = useQuery<{ Stats: IHabitStats; Trends: IHabitTrend[] }>({
    queryKey: ["my-habit-stats", TREND_DAYS],
    queryFn: () => getMyHabitStats({ days: TREND_DAYS }).then((res) => res.data.data),
  });

  const { data: badgesRes } = useQuery<IHabitBadgesResponse>({
    queryKey: ["my-habit-badges"],
    queryFn: () => getMyHabitBadges().then((res) => res.data.data),
  });

  const today = habitToday();
  const { data: day } = useQuery<IHabitDayResponse>({
    queryKey: ["my-habits-today", today],
    queryFn: () => getMyHabitsForDay({ Day: today }).then(res => res.data.data),
    enabled: tab === "badges",
  });
  useEffect(() => {
    const onAction = (e: MessageEvent) => { if (e.data?.type === "HABIT_ACTION") setTab("overview"); };
    navigator.serviceWorker?.addEventListener("message", onAction);
    return () => navigator.serviceWorker?.removeEventListener("message", onAction);
  }, []);

  const history = historyRes?.History ?? [];
  const stats = statsRes?.Stats;
  const trends = statsRes?.Trends ?? [];
  const loading = historyLoading || statsLoading;

  return (

    <div className="rt-page rt-habits">
      <header className="rt-head"><div className="rt-wrap">
        <small>{moment().format("dddd, D MMMM")}</small><h1>My habits</h1>
        <nav className="rt-switch" aria-label="Habit views">
        {([["overview", "Today"], ["progress", "Progress"], ["calendar", "Calendar"], ["badges", "Badges"]] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"

            aria-pressed={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>

      </div></header>
      <main key={tab}><div className="rt-wrap">
        {tab==="overview"&&<><HabitTodayCard showHistory={false}/><HabitSettings /></>}
        {tab === "progress" && (
        <div className="rt-stats mb-4 rounded-2xl bg-[#102329] p-3 text-white">
          <StatTile icon={<Flame className="h-4 w-4" />} label="Perfect streak" value={stats ? `${stats.CurrentStreak}` : "—"} suffix="days" />
          <StatTile icon={<Trophy className="h-4 w-4" />} label="Best perfect run" value={stats ? `${stats.BestStreak}` : "—"} suffix="days" />
          <StatTile icon={<Check className="h-4 w-4" />} label="Perfect days" value={stats ? `${stats.PerfectDays}` : "—"} />
          <StatTile icon={<Award className="h-4 w-4" />} label="Last 30 days" value={stats ? `${stats.Last30Percent}` : "—"} suffix="%" />
        </div>

        )}
        {tab === "overview" ? null : historyError||statsError?<button className="rt-card" onClick={()=>{retryHistory();retryStats()}}>Unable to load habit history. Retry</button>:loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
          </div>
        ) : tab==="progress" && trends.length === 0 && history.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center dark:bg-gray-900">
            <Trophy className="mx-auto h-9 w-9 text-gray-300 dark:text-gray-600" />
            <p className="mt-3 font-semibold text-gray-900 dark:text-white">No history yet</p>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Your trends will appear after your first check-in.
            </p>
          </div>
        ) : (
          <>
            {tab === "progress" && (
              <div className="rt-grid">
                <Card title="Last 12 weeks">
                  <HabitHeatmap history={history} weeks={12} onSelectDay={setSelectedDay} selectedDay={selectedDay} />
                </Card>
                <Card title="Habit by habit">
                  <HabitTrendBars trends={trends} days={TREND_DAYS} />
                </Card>
              </div>
            )}

            {tab === "calendar" && (
              <Card>
                <HabitMonthCalendar history={history} onSelectDay={setSelectedDay} selectedDay={selectedDay} />
                <p className="mt-3 text-center text-[11px] text-gray-400">Tap a day to see the breakdown</p>
              </Card>
            )}

            {tab === "badges" && (
              <Card>
                <MedalShelf progress={day?.Progress} />
                <BadgeShelf earned={badgesRes?.Earned ?? []} locked={badgesRes?.Locked ?? []} />
              </Card>
            )}
          </>
        )}
</div>
      </main>

      <HabitDaySheet day={selectedDay} onClose={() => setSelectedDay(null)} />
      <MobileNav />
    </div>
  );
}

// ── Pieces ────────────────────────────────────────────────────────

function StatTile({ icon, label, value, suffix }: { icon: React.ReactNode; label: string; value: string; suffix?: string }) {
  return (
    <div className="rounded-xl bg-white/15 px-3 py-2 backdrop-blur-sm">
      <div className="flex items-center gap-1.5 text-blue-100">
        {icon}
        <span className="text-[10px] font-semibold uppercase tracking-wide">{label}</span>
      </div>
      <p className="mt-0.5 text-xl font-bold">
        {value}
        {!!suffix && <span className="ml-1 text-xs font-normal text-blue-100">{suffix}</span>}
      </p>
    </div>
  );
}

function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-100 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
      {!!title && <h2 className="mb-3 text-sm font-bold text-gray-900 dark:text-white">{title}</h2>}
      {children}
    </section>
  );
}
