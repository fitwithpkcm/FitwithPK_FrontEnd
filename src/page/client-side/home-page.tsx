import SleepEntry from "../../components/checkins/SleepEntry";
import { type SleepLog } from "../../lib/sleep";
import MetricEntry from "../../components/checkins/MetricEntry";
import { dashboardTargets, previousWeight } from "../../lib/dashboard";
"use client"

import React, { useEffect, useRef, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ArrowUpRight, Sun, Moon, Dumbbell, Flame, X, CreditCard, Pill, Check, Clock, Pencil, Bell, MessageCircle, Send, Loader2, RefreshCw, ChevronLeft, UtensilsCrossed, Scale, Play } from "lucide-react";
import { AreaChart, Area, YAxis, ResponsiveContainer } from "recharts";
import { formatDate, calculatePercentage } from "../../lib/utils";
import { Link, useLocation } from "wouter";
import { HomeHealth } from "../../components/health/HomeHealth";
import { MobileNav } from "../../components/layout/mobile-nav";
import { HabitTodayCard, habitToday } from "../../components/habits/habit-today-card";
import { getMyHabitsForDay } from "../../services/HabitService";
import { IHabitDayResponse } from "../../interface/IHabit";
import { Progress } from "../../components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { useAuth } from "../../hooks/use-auth";
import DailyRings from "../../components/checkins/DailyRings";
import "./home.css";
import { useTheme } from "next-themes";
import { Input } from "../../components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "../../components/ui/dialog";
import { queryClient } from "../../lib/queryClient";
import { dailyUpdate, getDailyUpdateForAWeek, getDietPlan, getSingleDayUpdate } from "../../services/UpdateServices";
import { setBaseUrl } from "../../services/HttpService"
import { ACCESS_STATUS, BASE_URL, USER_TARGET } from "../../common/Constant";
import { IDailyStats } from "../../interface/IDailyUpdates";
import moment from 'moment';
import { RENDER_URL } from "../../common/Urls";
import { IdDietPlan } from "../../interface/IDietPlan";
import { IUser } from "@/interface/models/User";
import { getLoggedUserDetails } from "@/services/ProfileService";
import { useFcmNotification } from "@/hooks/use-fcm-notification";
import { useNotifications } from "@/hooks/use-notifications";
import { getMySupplements, getMySupplementLogs, logSupplement, updateSupplementReminderTime } from "@/services/SupplementService";
import { ISupplement, ISupplementLog, SUPPLEMENT_TIMINGS, TIMING_ICONS } from "@/interface/ISupplement";
import { IMealQuery, getMyMealQueries, askMealQuery, notifyCoachQuery } from "../../services/MealQueryService";
import { getMyMealPlans, getMyMealLogs } from "../../services/MealPlanService";
import { IMealPlan, IMealLog, mergePlanWithLogs } from "../../interface/IMealPlan";
import { getMyWorkouts, getSetLogsForDate } from "../../services/WorkoutService";
import { IWorkout, ISetLog } from "../../interface/IWorkout";
import CheckinSummaryCard from "@/components/checkins/CheckinSummaryCard";
import { CHECKIN_SUMMARY_KEY_PREFIX, LOGGED_USER_DETAILS_QUERY_KEY } from "@/hooks/use-checkin-summary";

import toast from 'react-hot-toast';


export interface WeeklyDay {
  WeekDay: string;
  Day?: string;
  Steps?: number;
  Sleep?: number;
  Water?: number;
  Steps_Percent: number;
  Water_Percent: number;
  Sleep_Percent: number;
  [key: string]: unknown; // Still allow other dynamic properties
}


// function starts

export default function HomePage() {
  const { user, logoutMutation } = useAuth();
  const [, setLocation] = useLocation();
  const currentDate = new Date();

  // Register Web Push subscription so coach can send reminders to this client
  const { status: pushStatus, requestPermission: enablePush } = useFcmNotification();
  const { unreadCount } = useNotifications();

  if (user?.info.EmailID == "devumani10@gmail.com" || user?.info.EmailID == "devumani3@gmail.com") {
    alert("Odikko Nee");
  }

  const { theme, setTheme } = useTheme();
  const [waterInputOpen, setWaterInputOpen] = useState(false);
  const [stepsInputOpen, setStepsInputOpen] = useState(false);
  const [sleepInputOpen, setSleepInputOpen] = useState(false);
  const [weightInputOpen, setWeightInputOpen] = useState(false);
  const [paymentFailedAlert, setPaymentFailedAlert] = useState(false);

  const [waterAmount, setWaterAmount] = useState<string | number | undefined>("");
  const [stepsAmount, setStepsAmount] = useState<string | number | undefined>("");
  const bedtimeKey = "fitwithpk:bedtime:" + user?.info?.IdUser;
  const [weightAmount, setWeightAmount] = useState<string | number | undefined>("");
  const [viewFeedback, setViewFeedback] = useState(false);

  const [chartDataType, setChartDataType] = useState<'Steps_Percent' | 'Water_Percent' | 'Sleep_Percent'>('Steps_Percent');
  const [chartInfoVisible, setChartInfoVisible] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [showExpiredBanner, setShowExpiredBanner] = useState(false);
  const [suppDrawerOpen, setSuppDrawerOpen] = useState(false);
  const [editingTimeId, setEditingTimeId] = useState<number | null>(null);
  const [editingTimeValue, setEditingTimeValue] = useState("");

  // Coach chat
  const [chatOpen, setChatOpen] = useState(false);
  const [chatQuestion, setChatQuestion] = useState("");
  const chatEndRef = useRef<HTMLDivElement | null>(null);







  const todayStr = moment().format("DD-MM-YYYY");

  // ── Today's workout — powers the "Resume Workout" card ────────────
  const { data: todayWorkoutsRes } = useQuery({
    queryKey: ["home-today-workouts", todayStr],
    queryFn: () => getMyWorkouts({ ScheduledDate: todayStr }),
    enabled: !!user,
    staleTime: 30_000,
  });
  const todayWorkouts: IWorkout[] = Array.isArray(todayWorkoutsRes?.data?.data) ? todayWorkoutsRes.data.data : [];

  const { data: todaySetLogsRes } = useQuery({
    queryKey: ["home-today-set-logs", todayStr],
    queryFn: () => getSetLogsForDate({ LogDate: todayStr }),
    enabled: !!user,
    staleTime: 30_000,
  });
  const todaySetLogs: ISetLog[] = Array.isArray(todaySetLogsRes?.data?.data) ? todaySetLogsRes.data.data : [];

  // First workout today that isn't fully logged yet — once complete, the
  // card switches to a "completed" state instead of disappearing.
  const resumeWorkout = todayWorkouts.find(w => {
    const totalSets = w.Exercises.reduce((s, ex) => s + ex.Sets, 0);
    const loggedSets = todaySetLogs.filter(l => w.Exercises.some(ex => ex.IdExercise === l.IdExercise)).length;
    return totalSets > 0 && loggedSets < totalSets;
  });
  const completedWorkout = !resumeWorkout ? todayWorkouts.find(w => {
    const totalSets = w.Exercises.reduce((s, ex) => s + ex.Sets, 0);
    const loggedSets = todaySetLogs.filter(l => w.Exercises.some(ex => ex.IdExercise === l.IdExercise)).length;
    return totalSets > 0 && loggedSets >= totalSets;
  }) : undefined;
  const resumeTotalSets = resumeWorkout ? resumeWorkout.Exercises.reduce((s, ex) => s + ex.Sets, 0) : 0;
  const resumeLoggedSets = resumeWorkout
    ? todaySetLogs.filter(l => resumeWorkout.Exercises.some(ex => ex.IdExercise === l.IdExercise)).length
    : 0;
  const resumeDoneExercises = resumeWorkout
    ? resumeWorkout.Exercises.filter(ex => todaySetLogs.filter(l => l.IdExercise === ex.IdExercise).length >= ex.Sets).length
    : 0;
  const resumeStarted = resumeLoggedSets > 0;
  const resumePct = resumeTotalSets > 0 ? Math.min(100, Math.round((resumeLoggedSets / resumeTotalSets) * 100)) : 0;

  const { data: suppRes } = useQuery({
    queryKey: ["my-supplements"],
    queryFn: () => getMySupplements(),
    enabled: !!user,
    staleTime: 60_000,
  });
  const supplements: ISupplement[] = Array.isArray(suppRes?.data?.data) ? suppRes.data.data : [];

  const { data: suppLogRes, refetch: refetchSuppLogs } = useQuery({
    queryKey: ["my-supplement-logs-home", todayStr],
    queryFn: () => getMySupplementLogs(todayStr),
    enabled: !!user,
    staleTime: 30_000,
  });
  const suppLogs: ISupplementLog[] = Array.isArray(suppLogRes?.data?.data) ? suppLogRes.data.data : [];

  // Same query keys as meal-tracking-page.tsx's queries — the queryFn shapes
  // below must match exactly (already-unwrapped plan / logs array), otherwise
  // whichever page populates the shared cache first breaks the other.
  const { data: todayMealPlan } = useQuery<IMealPlan | null>({
    queryKey: ["my-meal-plan", todayStr],
    queryFn: async () => {
      const res = await getMyMealPlans({ AssignedDate: todayStr }) as {
        data: { data: IMealPlan[] };
      };
      const plans = res.data?.data ?? [];
      return plans.length > 0 ? plans[0] : null;
    },
    enabled: !!user,
    staleTime: 30_000,
  });

  const { data: todayMealLogs = [] } = useQuery<IMealLog[]>({
    queryKey: ["my-meal-logs", todayStr],
    queryFn: async () => {
      const res = await getMyMealLogs({ LogDate: todayStr }) as {
        data: { data: IMealLog[] };
      };
      return res.data?.data ?? [];
    },
    enabled: !!user && !!todayMealPlan,
    staleTime: 30_000,
  });

  const todayMealSummary = todayMealPlan ? mergePlanWithLogs(todayMealPlan, todayMealLogs) : null;
  const foodCompletedCount = todayMealSummary?.mealsWithLogs.reduce((s, m) => s + m.completedCount, 0) ?? 0;
  const foodTotalCount = todayMealSummary?.mealsWithLogs.reduce((s, m) => s + m.totalCount, 0) ?? 0;

  const { mutate: toggleSupp } = useMutation({
    mutationFn: logSupplement,
    onSuccess: () => refetchSuppLogs(),
    onError: () => toast.error("Failed to log supplement"),
  });

  const { mutate: saveReminderTime, isPending: savingTime } = useMutation({
    mutationFn: ({ id, time }: { id: number; time: string }) => updateSupplementReminderTime(id, time),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-supplements"] });
      setEditingTimeId(null);
      toast.success("Reminder time updated");
    },
    onError: () => toast.error("Failed to update time"),
  });

  const suppTakenCount = suppLogs.filter(l => l.IsTaken === 1).length;

  const { data: allMyQueries = [], refetch: refetchChat, isFetching: chatFetching } = useQuery<IMealQuery[]>({
    queryKey: ["all-my-queries"],
    queryFn: async () => {
      const res = await getMyMealQueries({}) as any;
      const d = res.data?.data;
      return Array.isArray(d) ? d : [];
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: chatOpen ? 15000 : 60000,
  });

  const chatUnread = allMyQueries.filter(q => q.Answer).length;

  const askCoachMutation = useMutation({
    mutationFn: (question: string) =>
      askMealQuery({ QueryDate: moment().format("DD-MM-YYYY"), Question: question }),
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ["all-my-queries"] });
      setChatQuestion("");
      toast.success("Question sent to your coach!");
      const idQuery = res?.data?.data?.IdQuery;
      if (idQuery) notifyCoachQuery({ IdQuery: idQuery }).catch(() => {});
    },
    onError: () => toast.error("Failed to send question"),
  });

  //constructor basil
  useEffect(() => {
    setBaseUrl(BASE_URL);
  }, []);


  /**
   * author : basil1112
   * Fetch daily updates
   */
  const { data: singleDayUpdates = [], isLoading: loadingToday, isError: todayError, refetch: refreshToday } = useQuery<IDailyStats[]>({
    queryKey: ["singleday-updates", user?.info?.IdUser, todayStr],
    staleTime: 60000, refetchOnWindowFocus: true,
    queryFn: () => getSingleDayUpdate({ Day: moment(currentDate).format("DD-MM-YYYY") }).then(res => {
      if (!res.data.success) throw new Error("Unable to load entries");
      return res.data.data;
    })
  });

  /**
   * author : basil1112
   * Get latest daily stats
   */
  const latestUpdate: IDailyStats | null = singleDayUpdates && singleDayUpdates.length > 0
    ? singleDayUpdates[singleDayUpdates.length - 1]
    : null;



  /**
 * author : basil1112
 * fetch daily updates for this weeek 
 */
  const { data: dailyUpdatesForWeek = [] } = useQuery<IDailyStats[]>({
    queryKey: ["daily-updates-forweek", user?.info?.IdUser, todayStr],
    staleTime: 60000, refetchOnWindowFocus: true,
    queryFn: () => getDailyUpdateForAWeek({ Day: moment(currentDate).format("DD-MM-YYYY") }).then(res => {
      if (!res.data.success) throw new Error("Unable to load entries");
      return res.data.data;
    })
  });


  const { data: plans = [], isError: planError, refetch: refreshPlans } = useQuery<IdDietPlan[]>({
    queryKey: ['dietPlan', 'dashboard', user?.info?.IdUser],
    staleTime: 60000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      try {
        const res = await getDietPlan(null);
        return res.data.data;
      } catch (error) {
        if ((error as { response?: { status?: number } }).response?.status === 404) return [];
        throw error;
      }
    },
  });
  const targets = dashboardTargets(plans[0]?.Targets, USER_TARGET.DAILY_TARGET);
  const feedback = plans.filter(plan => plan.FeedBack?.trim());
  const checkins = [
    { label: 'Steps', value: latestUpdate?.Steps, open: () => { setStepsAmount(latestUpdate?.Steps ?? ""); setStepsInputOpen(true); } },
    { label: 'Water', value: latestUpdate?.Water, open: () => { setWaterAmount(latestUpdate?.Water ?? ""); setWaterInputOpen(true); } },
    { label: 'Sleep', value: latestUpdate?.Sleep, open: () => { setSleepInputOpen(true); } },
  ];

  const { data: loggedUserDetails, isLoading: profileLoading } = useQuery<Partial<IUser> | null | undefined>({
    queryKey: LOGGED_USER_DETAILS_QUERY_KEY,
    queryFn: async () => {
      try {
        const res = await getLoggedUserDetails(0) as ApiResponse<Partial<IUser[]>>;
        if (Array.isArray(res.data.data) && res.data.data.length > 0) {
          return res.data.data[0];
        }
        return null;
      } catch (error) {
        console.log("error handling", error);
        return undefined; // Now matches the type
      }
    }
  });


  useEffect(() => {
    if (!loggedUserDetails) return;
    const isExpired = loggedUserDetails.EndDate
      ? moment(loggedUserDetails.EndDate).isBefore(moment(), 'day')
      : false;
    if (isExpired) {
      setShowExpiredBanner(true);
    }
  }, [loggedUserDetails]);



  //useEffect
  useEffect(() => {
    if (latestUpdate != null) {
      setWeightAmount(latestUpdate?.Weight);
    }
  }, [latestUpdate])

  // Most recent logged weight and the entry before it, used for the trend arrow on the home tile
  const previousWeightEntry = previousWeight(dailyUpdatesForWeek, todayStr);
  // Prefill the weight dialog with today's entry if already logged, otherwise the last known
  // (typically yesterday's) weight, so the user isn't starting from a blank field.
  const openWeightDialog = () => {
    setWeightAmount(Number(latestUpdate?.Weight) > 0 ? latestUpdate?.Weight : previousWeightEntry?.Weight ?? "");
    setWeightInputOpen(true);
  };


  /**
   * author : basil1112
   * setting up daily status for one week from monday - sunday
   */
  let weeklyData: WeeklyDay[] = [
    {
      WeekDay: "Mon",
      Steps_Percent: 0,
      Water_Percent: 0,
      Sleep_Percent: 0
    },
    {
      WeekDay: "Tue",
      Steps_Percent: 0,
      Water_Percent: 0,
      Sleep_Percent: 0
    },
    {
      WeekDay: "Wed",
      Steps_Percent: 0,
      Water_Percent: 0,
      Sleep_Percent: 0
    },
    {
      WeekDay: "Thu",
      Steps_Percent: 0,
      Water_Percent: 0,
      Sleep_Percent: 0
    },
    {
      WeekDay: "Fri",
      Steps_Percent: 0,
      Water_Percent: 0,
      Sleep_Percent: 0
    },
    {
      WeekDay: "Sat",
      Steps_Percent: 0,
      Water_Percent: 0,
      Sleep_Percent: 0
    },
    {
      WeekDay: "Sun",
      Steps_Percent: 0,
      Water_Percent: 0,
      Sleep_Percent: 0
    },
  ];

  if (dailyUpdatesForWeek?.length) {
    weeklyData = dailyUpdatesForWeek?.map((element: IDailyStats, index: number) => {
      return {
        ...weeklyData[index],
        ...element,
        Steps_Percent: calculatePercentage(element.Steps, targets.steps),
        Sleep_Percent: calculatePercentage(element.Sleep, targets.sleep),
        Water_Percent: calculatePercentage(element.Water, targets.water)
      };
    });
  }



  // Water intake update mutation
  const updateWaterMutation = useMutation({
    mutationFn: async (amount: number) => {
      const transformedData = {
        Water: amount,
        Day: moment(currentDate).format("DD-MM-YYYY")
      };

      const res = await dailyUpdate(transformedData);
      if (!res.data.success) throw new Error(res.data.message || "Could not save your entry");
      return res;
    },
    onSuccess: (_, amount) => {
      // Immediately update the cached daily stats so the home card bottle reflects the new value
      // without waiting for the async refetch to complete
      queryClient.setQueryData<IDailyStats[]>(["singleday-updates", user?.info?.IdUser, todayStr], (old = []) => {
        if (old.length === 0) return old;
        return old.map((item, idx) => idx === old.length - 1 ? { ...item, Water: amount } : item);
      });
      queryClient.invalidateQueries({ queryKey: ["singleday-updates"] });
      queryClient.invalidateQueries({ queryKey: ['daily-updates-forweek'] });
      queryClient.invalidateQueries({ queryKey: CHECKIN_SUMMARY_KEY_PREFIX });
      toast.success('Your water intake has been recorded successfully', {
        id: 'water-log',
        position: 'bottom-center',
        duration: 2500,
      });
      setWaterInputOpen(false);
      setWaterAmount("");
    },
    onError: (error) => {
      toast.error(`Failed ${error.message}`, {
        position: 'bottom-center'
      });
    },
  });

  // Steps update mutation
  const updateStepsMutation = useMutation({
    mutationFn: async (steps: number) => {
      const transformedData = {
        Steps: steps || null,
        Day: moment(currentDate).format("DD-MM-YYYY")
      };

      const res = await dailyUpdate(transformedData);
      if (!res.data.success) throw new Error(res.data.message || "Could not save your entry");
      return res;

    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["singleday-updates"] });
      queryClient.invalidateQueries({ queryKey: ['daily-updates-forweek'] })
      queryClient.invalidateQueries({ queryKey: CHECKIN_SUMMARY_KEY_PREFIX });
      toast.success('Your steps count has been recorded successfully', {
        position: 'bottom-center'
      })

      setStepsInputOpen(false);
      setStepsAmount("");
    },
    onError: (error) => {
      toast.error(`Failed to update steps ${error.message}`, {
        position: 'bottom-center'
      })
    },
  });

  // Sleep update mutation
  const updateSleepMutation = useMutation({
    mutationFn: async (log: SleepLog) => {
      const transformedData = {
        ...log,
        Day: moment(currentDate).format("DD-MM-YYYY")
      };

      const res = await dailyUpdate(transformedData);
      if (!res.data.success) throw new Error(res.data.message || "Could not save your entry");
      return res;
    },
    onSuccess: (_, log) => {
      localStorage.setItem("sleepAmount", String(log.Sleep));
      if (user?.info?.IdUser && log.SleepDetails.bedtime) localStorage.setItem(bedtimeKey, log.SleepDetails.bedtime);
      queryClient.invalidateQueries({ queryKey: ["daily-updates"] });
      queryClient.invalidateQueries({ queryKey: ["currentday-updates"] });
      queryClient.invalidateQueries({ queryKey: ["singleday-updates"] });
      queryClient.invalidateQueries({ queryKey: ['daily-updates-forweek'] })
      queryClient.invalidateQueries({ queryKey: CHECKIN_SUMMARY_KEY_PREFIX });
      toast.success('Sleep saved', {
        position: 'bottom-center'
      })

      setSleepInputOpen(false);

    },
    onError: (error) => {

      toast.error('Failed to update sleep hours', {
        position: 'bottom-center'
      })


    },
  });

  // Weight update mutation
  const updateWeightMutation = useMutation({
    mutationFn: async (weight: number) => {
      const transformedData = {
        Weight: weight,
        Day: moment(currentDate).format("DD-MM-YYYY")
      };

      const res = await dailyUpdate(transformedData);
      if (!res.data.success) throw new Error(res.data.message || "Could not save your entry");
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["singleday-updates"] });
      queryClient.invalidateQueries({ queryKey: ['daily-updates-forweek'] })
      queryClient.invalidateQueries({ queryKey: CHECKIN_SUMMARY_KEY_PREFIX });
      toast.success('Your weight has been recorded successfully', {
        position: 'bottom-center'
      })

      setWeightInputOpen(false);
    },
    onError: (error) => {
      toast.error(`Failed to update weight ${error.message}`, {
        position: 'bottom-center'
      })
    },
  });

  const handleWeightSubmit = () => {
    const weight = parseFloat("" + weightAmount);
    if (isNaN(weight) || weight <= 0) {
      toast.error('Please enter a valid weight', {
        position: 'bottom-center'
      })
      return;
    }
    updateWeightMutation.mutate(weight);
  };

  const handleWaterSubmit = () => {
    const amount = parseFloat("" + waterAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error('Please enter a valid water amount', {
        position: 'bottom-center'
      })

      return;
    }
    // Save to localStorage for auto-fill in updates page
    localStorage.setItem('waterAmount', amount.toString());
    updateWaterMutation.mutate(amount);
  };

  const handleStepsSubmit = () => {
    const steps = Number(stepsAmount);
    if (!Number.isSafeInteger(steps) || steps <= 0) {
      toast.error('Please enter a valid number of steps', {
        position: 'bottom-center'
      })

      return;
    }
    // Save to localStorage for auto-fill in updates page
    //localStorage.setItem('stepsAmount', steps.toString());

    updateStepsMutation.mutate(steps);
  };

  const handleLogout = () => {
    logoutMutation.mutate();
  };

  {/* Streak + motivational helpers */}
  // Same query key as HabitTodayCard, so React Query shares one fetch between them.
  const { data: habitDay } = useQuery<IHabitDayResponse>({
    queryKey: ["my-habits-today", habitToday()],
    queryFn: () =>
      getMyHabitsForDay({ Day: habitToday() }).then(res => res.data.data),
  });
  const habitStreak = habitDay?.Stats?.CurrentStreak ?? 0;
  const hasHabits = (habitDay?.Habits?.length ?? 0) > 0;

  // Days this week with steps, water and sleep all logged. Only a fallback now —
  // once habits are assigned the header shows the real consecutive-day streak.
  const loggedDaysThisWeek = Array.isArray(dailyUpdatesForWeek)
    ? dailyUpdatesForWeek.filter((d: IDailyStats) =>
        Number(d.Steps) > 0 && Number(d.Water) > 0 && Number(d.Sleep) > 0
      ).length
    : 0;
  const streakDays = hasHabits ? habitStreak : loggedDaysThisWeek;
  const hour = currentDate.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const weight = Number(latestUpdate?.Weight) || null;
  const delta = weight && previousWeightEntry ? weight - previousWeightEntry.Weight : null;

  return (
    <div className="pk-home flex-1 flex flex-col h-full overflow-hidden">
      <main className="flex-1 overflow-y-auto">
      <header className="pk-hero">
        <div className="pk-wrap">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="pk-date">{formatDate(currentDate)}</p>
            <h1 className="truncate">{greeting}, {user?.info?.FirstName}</h1>
          </div>
          <div className="pk-tools">
            <button aria-label="Toggle theme" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
              {theme === "dark" ? <Sun size={18}/> : <Moon size={18}/>}
            </button>
            <Link aria-label="Notifications" href={RENDER_URL.STUDENT_NOTIFICATIONS}>
              <Bell size={18}/>{unreadCount > 0 && <span>{unreadCount}</span>}
            </Link>
            <Link aria-label="Edit profile" href={RENDER_URL.STUDENT_ONBOARD}>
              {user?.info?.FirstName?.[0]}{user?.info?.LastName?.[0]}
            </Link>
          </div>
        </div>
        {streakDays > 0 && (
          <div className="mt-3 inline-flex items-center gap-1.5 bg-white/10 rounded-full px-3 py-1.5">
            <Flame className="h-3.5 w-3.5 text-amber-400" />
            <span className="text-xs font-medium text-white">
              {hasHabits ? `${streakDays}-day streak` : `${streakDays} full days this week`}
            </span>
          </div>
        )}
        {todayError ? <button className="py-12" onClick={() => refreshToday()}>Unable to load today. Retry</button>
          : loadingToday ? <p className="py-12">Loading your day...</p>
          : <DailyRings items={checkins} targets={targets} />}
        </div>
      </header>
      <div className="pk-wrap pk-content">
        {user?.info.IdUser && <HomeHealth key={user.info.IdUser} userId={user.info.IdUser}
          profile={loggedUserDetails} profileLoading={profileLoading} retryProfile={() => queryClient.invalidateQueries({ queryKey: LOGGED_USER_DETAILS_QUERY_KEY })} />}
        {/* Payment expired banner */}
        {showExpiredBanner && (
          <div className="flex items-start justify-between gap-3 rounded-xl px-4 py-3 mb-4 border border-red-200 bg-white shadow-sm border-l-4 border-l-red-500">
            <div className="flex items-start gap-3 flex-1">
              <CreditCard className="h-5 w-5 text-red-500 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-gray-900">Payment Required</p>
                <p className="text-sm text-blue-600 mt-0.5">Your subscription payment is overdue. Please update your payment.</p>
                <button
                  onClick={() => setShowExpiredBanner(false)}
                  className="mt-2 px-4 py-1.5 bg-gray-100 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-200 active:bg-gray-300 transition-colors"
                >
                  Remind Me Later
                </button>
              </div>
            </div>
            <button
              onClick={() => setShowExpiredBanner(false)}
              className="text-gray-400 hover:text-gray-600 flex-shrink-0 mt-0.5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Notification banner — visible until subscribed or dismissed */}
        {pushStatus !== 'unsupported' && pushStatus !== 'granted' && !bannerDismissed && (
          <div className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 mb-4 border ${
            pushStatus === 'denied'
              ? 'bg-red-50 border-red-200'
              : pushStatus === 'requesting'
              ? 'bg-blue-50 border-blue-200'
              : 'bg-orange-50 border-orange-200'
          }`}>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-lg">
                {pushStatus === 'denied' ? '🚫' : pushStatus === 'requesting' ? '⏳' : '🔔'}
              </span>
              <span className={
                pushStatus === 'denied' ? 'text-red-800'
                : pushStatus === 'requesting' ? 'text-blue-700'
                : 'text-orange-800'
              }>
                {pushStatus === 'denied' ? (
                  <span>
                    Notifications blocked.{' '}
                    <strong>To fix:</strong> open your browser Settings → Site Settings → Notifications → find this site → set to <strong>Allow</strong>, then reload the app.
                  </span>
                ) : pushStatus === 'requesting' ? (
                  'Enabling notifications…'
                ) : (
                  'Enable notifications so your coach can send you reminders.'
                )}
              </span>
            </div>
            {(pushStatus === 'idle' || pushStatus === 'error') && (
              <button
                onClick={enablePush}
                className="text-xs font-semibold text-white bg-orange-500 hover:bg-orange-600 active:bg-orange-700 px-4 py-2 rounded-lg flex-shrink-0"
              >
                Enable
              </button>
            )}
            <button
              onClick={() => setBannerDismissed(true)}
              className="flex-shrink-0 p-1 rounded-full text-gray-400 hover:text-gray-600 hover:bg-black/10 transition-colors"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="pk-section">
          <h2>Today</h2>
          <Link href={RENDER_URL.STUDENT_UPDATES}>
            {Number(dailyUpdatesForWeek?.find(d => d.Day === todayStr)?.SeenByCoach) === 1 ? 'Reviewed by coach' : 'All updates'} <ArrowUpRight size={15}/>
          </Link>
        </div>
        <div className="pk-actions">
          <button onClick={() => setLocation(RENDER_URL.STUDENT_WORKOUT)}>
            <Dumbbell/><strong>Workout</strong>
            <span>{latestUpdate?.WorkOut ? latestUpdate.WorkOut + '/5 logged' : completedWorkout ? 'Completed' : resumeWorkout ? 'View session' : 'View workouts'}</span>
          </button>
          <button onClick={() => setLocation(RENDER_URL.STUDENT_MEAL_TRACKING)}>
            <UtensilsCrossed/><strong>Meals</strong>
            <span>{foodTotalCount ? foodCompletedCount + ' of ' + foodTotalCount + ' logged' : 'Log food'}</span>
          </button>
          <button onClick={openWeightDialog}>
            <Scale/><strong>{weight ? weight + ' kg' : 'Weight'}</strong>
            <span>{delta === null ? weight ? 'Logged today' : 'Log weight' : (delta > 0 ? '+' : '') + delta.toFixed(1) + ' kg'}</span>
            {weeklyData.filter(d => Number(d.Weight) > 0).length > 1 && (
              <div className="h-6 mt-1">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={weeklyData.map(d => ({weight: Number(d.Weight) || null}))}>
                    <YAxis hide domain={['dataMin - 1', 'dataMax + 1']} />
                    <Area dataKey="weight" stroke="#ae86ff" fill="#ae86ff" connectNulls dot={false} isAnimationActive={false}/>
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </button>
        </div>
        <div className="pk-check"><CheckinSummaryCard /></div>
        <HabitTodayCard />

        {resumeWorkout && (
          <Link href={`${RENDER_URL.STUDENT_WORKOUT}?resume=${resumeWorkout.IdWorkout}`}>
            <Card className="mb-4 cursor-pointer border border-blue-100 dark:border-blue-900/50 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/60 dark:to-gray-900 shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-wide text-blue-600 dark:text-sky-400 uppercase">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-sky-400" />
                    Today
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-sky-400/10 dark:text-sky-300">
                    {resumeStarted ? "In Progress" : "Not Started"}
                  </span>
                </div>
                <p className="text-lg font-bold text-gray-900 dark:text-white mb-0.5">{resumeWorkout.WorkoutName}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
                  {resumeDoneExercises} of {resumeWorkout.Exercises.length} exercises done · {resumeLoggedSets} sets logged
                </p>
                {resumeStarted && <Progress value={resumePct} className="h-1 mb-3" />}
                <div className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-bold text-sm bg-blue-600 hover:bg-blue-700 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-blue-950 transition-colors">
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {resumeStarted ? "Resume Workout" : "Start Workout"}
                </div>
              </CardContent>
            </Card>
          </Link>
        )}
        {completedWorkout && (
          <Card className="mb-4 border border-green-100 dark:border-green-900/50 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/40 dark:to-gray-900 shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-wide text-green-600 dark:text-green-400 uppercase">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-600 dark:bg-green-400" />
                  Today
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-400/10 dark:text-green-300">
                  Completed
                </span>
              </div>
              <p className="text-lg font-bold text-gray-900 dark:text-white mb-0.5">{completedWorkout.WorkoutName}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
                {completedWorkout.Exercises.length} of {completedWorkout.Exercises.length} exercises done
              </p>
              <div className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-bold text-sm bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300">
                <Check className="h-3.5 w-3.5" strokeWidth={3} />
                Workout Completed
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Today's Supplements ── */}
        {supplements.length > 0 && (
          <>
            <p className="text-[11px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">Today's supplements</p>
            <Card
              className="shadow-sm border border-violet-100 dark:border-violet-900/40 dark:bg-gray-900 mb-5 cursor-pointer active:scale-[0.99] transition-transform"
              onClick={() => setSuppDrawerOpen(true)}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-violet-50 dark:bg-violet-950/40 flex items-center justify-center">
                      <Pill className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">Supplements</p>
                      <p className="text-xs text-gray-400 dark:text-gray-500">
                        {suppTakenCount}/{supplements.length} taken today
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {suppTakenCount === supplements.length ? (
                      <span className="text-xs font-medium text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20 px-2.5 py-1 rounded-full">All done ✅</span>
                    ) : (
                      <span className="text-xs font-medium text-violet-600 bg-violet-50 dark:bg-violet-900/20 px-2.5 py-1 rounded-full">
                        {supplements.length - suppTakenCount} remaining
                      </span>
                    )}
                  </div>
                </div>
                {/* mini progress bar */}
                <div className="mt-3 bg-gray-100 dark:bg-gray-800 rounded-full h-1.5">
                  <div
                    className="bg-violet-500 h-1.5 rounded-full transition-all duration-500"
                    style={{ width: `${supplements.length ? Math.round((suppTakenCount / supplements.length) * 100) : 0}%` }}
                  />
                </div>
                {/* upcoming due */}
                {(() => {
                  const due = supplements.filter(s => {
                    if (!s.ReminderTime) return false;
                    const log = suppLogs.find(l => l.IdSupplement === s.IdSupplement);
                    if (log?.IsTaken === 1) return false;
                    const [h, m] = s.ReminderTime.split(":").map(Number);
                    const diff = moment().hours(h).minutes(m).seconds(0).diff(moment(), "minutes");
                    return diff >= 0 && diff <= 60;
                  });
                  if (!due.length) return null;
                  return (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {due.map(s => (
                        <span key={s.IdSupplement} className="text-[10px] bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-700 px-2 py-0.5 rounded-full animate-pulse">
                          {TIMING_ICONS[s.Timing]} {s.Name} · {s.ReminderTime}
                        </span>
                      ))}
                    </div>
                  );
                })()}
              </CardContent>
            </Card>
          </>
        )}

        <div className="pk-section"><h2>This week</h2></div>
        <Card className="pk-week mb-5">
          <CardContent className="p-4">
            {/* Pill tabs */}
            <div className="flex gap-2 mb-4">
              {([
                { key: 'Steps_Percent' as const, label: 'Steps', active: 'bg-blue-600 text-white border-blue-600', inactive: 'text-gray-400 border-gray-200 dark:border-gray-700' },
                { key: 'Water_Percent' as const, label: 'Water', active: 'bg-sky-500 text-white border-sky-500', inactive: 'text-gray-400 border-gray-200 dark:border-gray-700' },
                { key: 'Sleep_Percent' as const, label: 'Sleep', active: 'bg-purple-500 text-white border-purple-500', inactive: 'text-gray-400 border-gray-200 dark:border-gray-700' },
              ]).map(({ key, label, active, inactive }) => (
                <button
                  key={key}
                  aria-pressed={chartDataType === key} onClick={() => setChartDataType(key)}
                  className={`text-xs font-medium px-3 py-1 rounded-full border transition-colors ${chartDataType === key ? active : inactive}`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Bars */}
            <div className="flex items-end gap-1.5" style={{ height: 100 }}>
              {weeklyData.map((data, index) => {
                const metric = chartDataType.split('_')[0];
                const hasEntry = Number(data['Has' + metric] ?? (Number(data[metric]) > 0)) === 1;
                const h = Math.round(Number(data[chartDataType]));
                const barCls = chartDataType === 'Steps_Percent' ? 'bg-blue-500'
                  : chartDataType === 'Water_Percent' ? 'bg-sky-400' : 'bg-purple-500';
                return (
                  <div key={index} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[9px] text-gray-400 dark:text-gray-500">{hasEntry ? h + '%' : '–'}</span>
                    <div className={`w-full rounded-t-sm ${barCls}`} style={{ height: hasEntry ? Math.max(2, h * 0.62) : 2, opacity: hasEntry ? 1 : 0.2 }} />
                    <span className="text-[10px] text-gray-400 dark:text-gray-500">{data.WeekDay}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* ── Coach's feedback ── */}
        <p className="text-[11px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">Coach's feedback</p>
        <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900 mb-5">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center text-sm font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300">
                PK
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                  {feedback[0]?.FeedBack || 'No feedback yet from your coach.'}
                </p>
                <button
                  className="mt-2 text-xs font-medium text-blue-600 dark:text-blue-400"
                  onClick={() => planError ? refreshPlans() : setViewFeedback(true)}
                >
                  {planError ? 'Retry loading feedback' : 'Feedback history (' + feedback.length + ') →'}
                </button>
              </div>
            </div>
          </CardContent>
        </Card>

      </div>
      </main>

      <MobileNav />

      {/* ── Ask Coach FAB ── */}
      <button
        aria-label="Ask coach" onClick={() => setChatOpen(true)}
        className="pk-chat fixed bottom-20 right-4 z-20 flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-200 dark:shadow-blue-900 transition-all active:scale-95"
      >
        <MessageCircle className="h-6 w-6 text-white" />
        {chatUnread > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
            {chatUnread}
          </span>
        )}
      </button>

      {/* ── Coach Chat ── */}
      {chatOpen && (
        <>
          {/* backdrop */}
          <div
            className="fixed inset-0 z-30 bg-black/40"
            onClick={() => setChatOpen(false)}
          />
          {/* floating chat panel — anchored to the bottom, like a Messenger chat head */}
          <div className="fixed bottom-0 left-0 right-0 z-40 rounded-t-2xl bg-white dark:bg-gray-900 shadow-2xl flex flex-col h-[70vh] max-h-[600px]">
          {/* header */}
          <div className="flex items-center gap-3 px-4 py-3 bg-blue-600 flex-shrink-0 rounded-t-2xl">
            <button onClick={() => setChatOpen(false)} className="p-1.5 text-white/80 hover:text-white">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
              <span className="text-white font-bold text-sm">PK</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white font-semibold text-sm">Your Coach</p>
              <p className="text-blue-200 text-[10px]">Ask anything about your fitness or meals</p>
            </div>
            <button onClick={() => refetchChat()} className="p-2 text-white/70 hover:text-white">
              <RefreshCw className={`h-4 w-4 ${chatFetching ? "animate-spin" : ""}`} />
            </button>
          </div>

          {/* messages — flat bubbles */}
          <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1 bg-gray-50 dark:bg-gray-950">
            {allMyQueries.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center gap-3">
                <MessageCircle className="h-14 w-14 text-gray-200 dark:text-gray-700" />
                <p className="text-sm font-semibold text-gray-400 dark:text-gray-500">No messages yet</p>
                <p className="text-xs text-gray-400 dark:text-gray-600">Send your first message below</p>
              </div>
            )}
            {allMyQueries.flatMap(q => {
              const msgs = [];
              if (q.Question) msgs.push({ key: `q-${q.IdQuery}`, text: q.Question, sender: 'me' as const, time: q.CreatedAt ?? '' });
              if (q.Answer)   msgs.push({ key: `a-${q.IdQuery}`, text: q.Answer,   sender: 'coach' as const, time: q.AnsweredAt ?? '' });
              return msgs;
            }).sort((a, b) => a.time.localeCompare(b.time)).map((msg, i, arr) => {
              const isMe = msg.sender === 'me';
              const prev = arr[i - 1];
              const showDate = !prev || moment(msg.time).format('YYYY-MM-DD') !== moment(prev.time).format('YYYY-MM-DD');
              return (
                <React.Fragment key={msg.key}>
                  {showDate && msg.time && (
                    <div className="flex justify-center py-2">
                      <span className="text-[10px] bg-gray-200 dark:bg-gray-800 text-gray-500 px-3 py-0.5 rounded-full">
                        {moment(msg.time).calendar(null, { sameDay: '[Today]', lastDay: '[Yesterday]', other: 'ddd, MMM D' })}
                      </span>
                    </div>
                  )}
                  <div className={`flex ${isMe ? "justify-end" : "justify-start"} items-end gap-1.5`}>
                    {!isMe && (
                      <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center flex-shrink-0 mb-0.5">
                        <span className="text-[9px] font-bold text-blue-600">PK</span>
                      </div>
                    )}
                    <div className={`max-w-[75%] px-3.5 py-2.5 text-sm shadow-sm ${
                      isMe
                        ? "bg-blue-600 text-white rounded-2xl rounded-br-sm"
                        : "bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 border border-gray-100 dark:border-gray-700 rounded-2xl rounded-bl-sm"
                    }`}>
                      <p className="leading-relaxed">{msg.text}</p>
                      {msg.time && (
                        <p className={`text-[10px] mt-0.5 ${isMe ? "opacity-60 text-right" : "text-gray-400"}`}>
                          {moment(msg.time).format("h:mm a")}
                        </p>
                      )}
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
            <div ref={chatEndRef} />
          </div>

          {/* input */}
          <div className="flex-shrink-0 border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 px-3 py-3 flex items-end gap-2">
            <textarea
              className="flex-1 min-h-[44px] max-h-[120px] px-3.5 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-2xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 resize-none focus:ring-2 focus:ring-blue-300 outline-none"
              placeholder="Type a message…"
              value={chatQuestion}
              onChange={e => setChatQuestion(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (chatQuestion.trim()) askCoachMutation.mutate(chatQuestion); } }}
            />
            <button
              disabled={!chatQuestion.trim() || askCoachMutation.isPending}
              onClick={() => askCoachMutation.mutate(chatQuestion)}
              className="flex-shrink-0 flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white transition-all active:scale-95"
            >
              {askCoachMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </div>
          </div>
        </>
      )}

      {/* ── Supplement Drawer ── */}
      {suppDrawerOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          {/* backdrop */}
          <div className="absolute inset-0 bg-black/40" onClick={() => { setSuppDrawerOpen(false); setEditingTimeId(null); }} />
          <div className="relative bg-white dark:bg-gray-900 rounded-t-2xl max-h-[80vh] flex flex-col shadow-2xl">
            {/* handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-gray-200 dark:bg-gray-700" />
            </div>
            {/* header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-800">
              <div>
                <p className="font-semibold text-gray-800 dark:text-gray-100">Today's Supplements</p>
                <p className="text-xs text-gray-400">{suppTakenCount}/{supplements.length} taken</p>
              </div>
              <button onClick={() => { setSuppDrawerOpen(false); setEditingTimeId(null); }}
                className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800">
                <X className="h-4 w-4 text-gray-500" />
              </button>
            </div>
            {/* list */}
            <div className="overflow-y-auto px-4 py-3 space-y-3 pb-8">
              {SUPPLEMENT_TIMINGS.map(timing => {
                const group = supplements.filter(s => s.Timing === timing);
                if (!group.length) return null;
                return (
                  <div key={timing}>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-1.5">
                      {TIMING_ICONS[timing]} {timing}
                    </p>
                    <div className="space-y-2">
                      {group.map(s => {
                        const log = suppLogs.find(l => l.IdSupplement === s.IdSupplement);
                        const taken = log?.IsTaken === 1;
                        const isEditing = editingTimeId === s.IdSupplement;
                        return (
                          <div key={s.IdSupplement}
                            className={`rounded-xl border px-3 py-2.5 flex items-center gap-3 transition-colors ${
                              taken ? "bg-green-50 dark:bg-green-900/10 border-green-200 dark:border-green-800/50"
                                    : "bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700"
                            }`}>
                            {/* check button */}
                            <button
                              onClick={() => toggleSupp({ IdSupplement: s.IdSupplement!, LogDate: todayStr, IsTaken: taken ? 0 : 1 })}
                              className={`flex-shrink-0 w-8 h-8 rounded-full border-2 flex items-center justify-center transition-all ${
                                taken ? "border-green-500 bg-green-500 text-white"
                                       : "border-gray-300 dark:border-gray-500 bg-white dark:bg-gray-700"
                              }`}>
                              {taken && <Check className="h-4 w-4" />}
                            </button>
                            {/* info */}
                            <div className="flex-1 min-w-0">
                              <p className={`text-sm font-semibold truncate ${taken ? "line-through text-gray-400" : "text-gray-800 dark:text-gray-100"}`}>
                                {s.Name}
                              </p>
                              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                                {s.Dose && <span className="text-[10px] text-violet-500">{s.Dose}</span>}
                                {s.Duration && <span className="text-[10px] text-gray-400">⏱ {s.Duration}</span>}
                                {taken && log?.TakenAt && (
                                  <span className="text-[10px] text-green-500">✓ {moment(log.TakenAt).format("h:mm a")}</span>
                                )}
                              </div>
                              {/* reminder time — always visible, tap pencil to edit */}
                              <div className="mt-1.5">
                                {isEditing ? (
                                  <div className="flex items-center gap-2">
                                    <div className="flex items-center gap-1.5 bg-violet-50 dark:bg-violet-900/20 border border-violet-300 dark:border-violet-600 rounded-lg px-2.5 py-1.5">
                                      <Clock className="h-3.5 w-3.5 text-violet-500 flex-shrink-0" />
                                      <input
                                        type="time"
                                        value={editingTimeValue}
                                        onChange={e => setEditingTimeValue(e.target.value)}
                                        className="text-xs bg-transparent text-violet-700 dark:text-violet-300 font-medium outline-none w-24"
                                        autoFocus
                                      />
                                    </div>
                                    <button
                                      onClick={() => saveReminderTime({ id: s.IdSupplement!, time: editingTimeValue })}
                                      disabled={savingTime}
                                      className="text-xs font-semibold text-white bg-violet-600 hover:bg-violet-700 px-3 py-1.5 rounded-lg disabled:opacity-50 transition-colors">
                                      Save
                                    </button>
                                    <button onClick={() => setEditingTimeId(null)}
                                      className="text-xs text-gray-400 hover:text-gray-600">✕</button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => { setEditingTimeId(s.IdSupplement!); setEditingTimeValue(s.ReminderTime ?? ""); }}
                                    className="flex items-center gap-1.5 bg-gray-100 dark:bg-gray-700 hover:bg-violet-50 dark:hover:bg-violet-900/20 hover:border-violet-300 border border-gray-200 dark:border-gray-600 rounded-lg px-2.5 py-1.5 transition-colors group"
                                  >
                                    <Clock className="h-3.5 w-3.5 text-gray-400 group-hover:text-violet-500" />
                                    <span className="text-xs font-medium text-gray-600 dark:text-gray-300 group-hover:text-violet-600">
                                      {s.ReminderTime ? s.ReminderTime : "Set reminder time"}
                                    </span>
                                    <Pencil className="h-3 w-3 text-gray-400 group-hover:text-violet-500 ml-0.5" />
                                  </button>
                                )}
                                {!isEditing && (
                                  <p className="text-[9px] text-gray-400 mt-0.5 ml-0.5">Applies to all scheduled days</p>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* alert message dialog */}

      <Dialog open={paymentFailedAlert}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Payment Failed</DialogTitle>
            <DialogDescription>
              Feature are not accessible due to payment failure, please update your payment.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={handleLogout}>
              Logout
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>



      <MetricEntry kind="water" open={waterInputOpen} goal={targets.water}
        value={waterAmount} change={setWaterAmount} close={() => setWaterInputOpen(false)}
        save={handleWaterSubmit} saving={updateWaterMutation.isPending} />
      <MetricEntry kind="steps" open={stepsInputOpen} goal={targets.steps}
        value={stepsAmount} change={setStepsAmount} close={() => setStepsInputOpen(false)}
        save={handleStepsSubmit} saving={updateStepsMutation.isPending} />
      {sleepInputOpen && <SleepEntry goal={targets.sleep} hours={Number(latestUpdate?.Sleep) || 0}
        details={latestUpdate?.SleepDetails} remembered={localStorage.getItem(bedtimeKey) ?? undefined}
        close={() => setSleepInputOpen(false)} save={log => updateSleepMutation.mutate(log)}
        saving={updateSleepMutation.isPending} />}

      {/* ── Weight Dialog ── */}
      <Dialog open={weightInputOpen} onOpenChange={(open) => { setWeightInputOpen(open); if (!open) setWeightAmount(latestUpdate?.Weight ?? ""); }}>
        <DialogContent className="sm:max-w-[360px] p-0 overflow-hidden rounded-3xl border-0">
          {(() => {
            const w = parseFloat("" + weightAmount) || 0;
            return (
              <div className="relative bg-gradient-to-b from-rose-400 to-pink-600 px-6 pt-6 pb-5 text-white text-center overflow-hidden">
                <h2 className="text-xl font-bold">Body Weight</h2>
                <p className="text-rose-100 text-xs mt-0.5">Track your progress</p>
                <div className="flex justify-center mt-4">
                  <div className="w-20 h-20 rounded-full bg-white/15 border-2 border-white/40 flex items-center justify-center">
                    <Scale className="h-9 w-9" />
                  </div>
                </div>
                <div className="mt-3 inline-flex items-baseline gap-1 bg-white/20 rounded-2xl px-5 py-2">
                  <span className="text-4xl font-bold">{w.toFixed(1)}</span>
                  <span className="text-base font-medium">kg</span>
                </div>
              </div>
            );
          })()}
          <div className="bg-white px-6 pt-4 pb-6 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setWeightAmount(Math.max(0, (parseFloat("" + weightAmount) || 0) - 0.5).toFixed(1))}
                className="py-2 rounded-xl text-sm font-semibold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 active:scale-95 transition-all">
                − 0.5 kg
              </button>
              <button
                onClick={() => setWeightAmount(((parseFloat("" + weightAmount) || 0) + 0.5).toFixed(1))}
                className="py-2 rounded-xl text-sm font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 active:scale-95 transition-all">
                + 0.5 kg
              </button>
            </div>
            <div className="flex items-center gap-3 bg-gray-50 rounded-2xl px-4 py-2 border border-gray-200">
              <span className="text-gray-400 text-sm">Custom (kg)</span>
              <Input type="number" placeholder="0.0" step="0.1" value={weightAmount}
                onChange={(e) => setWeightAmount(e.target.value)}
                onFocus={(e) => e.target.select()}
                className="border-0 bg-transparent p-0 text-right font-semibold text-gray-800 focus-visible:ring-0 text-lg" />
            </div>
            <div className="flex gap-3 pt-1">
              <button onClick={() => { setWeightInputOpen(false); setWeightAmount(latestUpdate?.Weight ?? ""); }}
                className="flex-1 py-3 rounded-2xl border border-gray-200 text-gray-600 font-semibold text-sm hover:bg-gray-50">
                Cancel
              </button>
              <button onClick={handleWeightSubmit} disabled={updateWeightMutation.isPending}
                className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-rose-400 to-pink-500 text-white font-semibold text-sm hover:opacity-90 disabled:opacity-60">
                {updateWeightMutation.isPending ? "Saving…" : "Log Weight ⚖️"}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* View All Feedback Dialog */}
      <Dialog open={viewFeedback} onOpenChange={setViewFeedback}>
        <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Coach's Feedback History</DialogTitle>
            <DialogDescription>
              Messages from your coach, newest first.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 mt-2">
            {feedback.length === 0 && <p>No feedback yet from your coach.</p>}
            {feedback.map((plan, index) => (
              <article key={plan.IdDiet} className="border-b pb-4">
                <h3 className="mb-2 text-sm font-semibold">{index === 0 ? 'Latest feedback' : 'Earlier feedback'}</h3>
                <p className="whitespace-pre-wrap break-words text-sm">{plan.FeedBack}</p>
              </article>
            ))}
          </div>

          <DialogFooter>
            <Button onClick={() => setViewFeedback(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


    </div>
  );
}
