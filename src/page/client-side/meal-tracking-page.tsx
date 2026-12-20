import { usePendingLogs } from "../../hooks/use-pending-logs";
import { mergeEntries, requireSaved } from "../../lib/tracking";
"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  ChevronLeft, ChevronRight, Check, MessageSquare, X,
  Loader2, UtensilsCrossed, TrendingUp, Save, HelpCircle, Send, ChevronDown, ChevronUp, RefreshCw, MessageCircle, CalendarDays,
  Plus, Image as ImageIcon, Pencil, Trash2, Repeat2,
} from "lucide-react";
import moment from "moment";
import toast from "react-hot-toast";

import { Card, CardContent } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Badge } from "../../components/ui/badge";
import { Progress } from "../../components/ui/progress";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/popover";
import { Calendar } from "../../components/ui/calendar";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogDescription, DialogFooter,
} from "../../components/ui/dialog";
import { MobileNav } from "../../components/layout/mobile-nav";
import { PageHeader } from "../../components/layout/page-header";
import { useAuth } from "../../hooks/use-auth";
import { queryClient } from "../../lib/queryClient";
import { BASE_URL } from "../../common/Constant";
import { setBaseUrl } from "../../services/HttpService";
import {
  getMyMealPlans, getMyMealLogs,
  logFoodConsumption, batchLogFoodConsumption,
  logExtraFood, getMyExtraFoodLogs, updateExtraFoodLog, deleteExtraFoodLog,
} from "../../services/MealPlanService";
import {
  IMealQuery, askMealQuery, getMyMealQueries, notifyCoachQuery,
} from "../../services/MealQueryService";
import {
  IMealPlan, IMealLog, IMealFoodItemWithLog, MealType,
  MEAL_TYPES, MEAL_META, mergePlanWithLogs, IMealPlanWithLogs, IExtraFoodLog,
} from "../../interface/IMealPlan";
import { getFoodBasedOnCatergoryApi } from "../../services/FoodService";
import { IFoodCatergory } from "../../interface/IFoodAlternative";
import { dailyUpdate, getDietPlan } from "../../services/UpdateServices";
import { IdDietPlan } from "../../interface/IDietPlan";
import { NutritionTarget, macroGrams, targetStatus } from "../../lib/nutrition";

// ── helpers ──────────────────────────────────────────────────────

function fmtDate(d: string) {
  return moment(d, "DD-MM-YYYY").format("ddd, MMM D");
}

// Scales per-100g macro values by planned quantity and formats them for display.
function macroSummary(qty: number | undefined, cal?: number, protein?: number, carbs?: number, fat?: number): string | null {
  const q = qty ?? 0;
  const parts: string[] = [];
  if (cal != null) parts.push(`${Math.round(cal * q / 100)} kcal`);
  if (protein != null) parts.push(`P ${Math.round(protein * q / 100)}g`);
  if (carbs != null) parts.push(`C ${Math.round(carbs * q / 100)}g`);
  if (fat != null) parts.push(`F ${Math.round(fat * q / 100)}g`);
  return parts.length > 0 ? parts.join(" · ") : null;
}

// ── AdherenceBadge ────────────────────────────────────────────────

function AdherenceBadge({ pct }: { pct: number }) {
  const color =
    pct >= 80 ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
    : pct >= 50 ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
    : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300";
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${color}`}>
      <TrendingUp className="h-3 w-3" />
      {pct}% adherence
    </span>
  );
}

// ── FoodItemRow ───────────────────────────────────────────────────

interface FoodItemRowProps {
  item: IMealFoodItemWithLog;
  isSaving: boolean;
  readOnly?: boolean;
  foodNote?: string;
  onToggle: () => void;
  onQtyChange: (qty: number) => void;
  onNotesClick: () => void;
}

function FoodItemRow({ item, isSaving, readOnly, foodNote, onToggle, onQtyChange, onNotesClick }: FoodItemRowProps) {
  const [localQty, setLocalQty] = useState(item.consumedQty.toString());
  const [showAlt, setShowAlt] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alternatives = item.Alternatives ?? [];
  const hasAlt = alternatives.length > 0;

  // sync external changes (e.g. after save)
  useEffect(() => { setLocalQty(item.consumedQty.toString()); }, [item.consumedQty]);

  const handleQtyChange = (val: string) => {
    setLocalQty(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const n = parseFloat(val);
      if (!isNaN(n) && n > 0) onQtyChange(n);
    }, 600);
  };

  return (
    <div className={`py-2.5 px-3 rounded-xl transition-all duration-300 ${
      item.isConsumed
        ? "bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800"
        : "bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700"
    }`}>
    <div className="flex items-center gap-3">
      {/* Food details */}
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium truncate ${
          item.isConsumed
            ? "text-green-800 dark:text-green-200 line-through decoration-green-400"
            : "text-gray-800 dark:text-gray-200"
        }`}>
          {item.FoodName}
        </p>
        <p className="text-[10px] text-gray-400 dark:text-gray-500">
          Planned: {item.PlannedQty} {item.Unit}
        </p>
        {(() => {
          const macros = macroSummary(item.PlannedQty, item.CaloriesPer100g, item.ProteinPer100g, item.CarbsPer100g, item.FatPer100g);
          return macros ? (
            <p className="text-[10px] text-gray-400 dark:text-gray-500">{macros}</p>
          ) : null;
        })()}
        {(foodNote || item.Notes) && (
          <p className="text-[10px] text-gray-400 dark:text-gray-500 italic mt-0.5">{foodNote || item.Notes}</p>
        )}
      </div>

      {/* Consumed qty (visible when checked) */}
      {item.isConsumed && (
        <div className="flex items-center gap-1 flex-shrink-0">
          <Input
            type="number"
            value={localQty}
            onChange={e => handleQtyChange(e.target.value)}
            className="w-14 h-7 text-xs text-center p-1 bg-white dark:bg-gray-800 border-green-200 dark:border-green-700"
            min="0"
            step="any"
            onClick={e => e.stopPropagation()}
          />
          <span className="text-[10px] text-gray-500 dark:text-gray-400">{item.Unit}</span>
        </div>
      )}

      {/* Notes indicator / button */}
      <button
        onClick={onNotesClick}
        className={`flex-shrink-0 p-1 rounded-lg transition-colors ${
          item.logNotes
            ? "text-blue-500 bg-blue-50 dark:bg-blue-900/30"
            : "text-gray-300 dark:text-gray-600 hover:text-gray-500"
        }`}
        title={item.logNotes || "Add note"}
      >
        <MessageSquare className="h-3 w-3" />
      </button>

      {/* Complete toggle — hidden on future dates */}
      {!readOnly && (
        <button
          onClick={onToggle}
          disabled={isSaving}
          className={`flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center transition-all duration-200 ${
            item.isConsumed
              ? "bg-green-500 shadow-sm shadow-green-500/40"
              : "border border-gray-300 dark:border-gray-600 hover:border-green-400"
          }`}
        >
          {isSaving ? (
            <Loader2 className="h-3 w-3 text-white animate-spin" />
          ) : item.isConsumed ? (
            <Check className="h-3 w-3 text-white" strokeWidth={3} />
          ) : null}
        </button>
      )}
    </div>

    {/* Replacement food — optional admin-defined substitute */}
    {hasAlt && (
      <div className="mt-1.5">
        <button
          onClick={() => setShowAlt(s => !s)}
          className="flex items-center gap-1 text-[10px] font-semibold text-blue-500 dark:text-blue-400 hover:text-blue-700"
        >
          <Repeat2 className="h-3 w-3" />
          {alternatives.length === 1 ? "Replacement available" : `${alternatives.length} replacements available`}
          {showAlt ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
        {showAlt && (
          <div className="mt-1 space-y-1">
            {alternatives.map((alt, i) => (
              <div key={i} className="rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900 px-2.5 py-1.5">
                <p className="text-xs font-medium text-blue-800 dark:text-blue-200">{alt.FoodName}</p>
                <p className="text-[10px] text-blue-500 dark:text-blue-400">
                  {alt.PlannedQty} {alt.Unit}
                  {(() => {
                    const macros = macroSummary(alt.PlannedQty, alt.CaloriesPer100g, alt.ProteinPer100g, alt.CarbsPer100g, alt.FatPer100g);
                    return macros ? <> · {macros}</> : null;
                  })()}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    )}
    </div>
  );
}

// ── MealSection ────────────────────────────────────────────────────

interface MealSectionProps {
  mealType: MealType;
  items: IMealFoodItemWithLog[];
  completedCount: number;
  totalCount: number;
  completionPercent: number;
  savingIds: Set<number>;
  readOnly?: boolean;
  foodNoteMap: Map<string, string | undefined>;
  onToggle: (item: IMealFoodItemWithLog) => void;
  onQtyChange: (item: IMealFoodItemWithLog, qty: number) => void;
  onNotesClick: (item: IMealFoodItemWithLog) => void;
}

function MealSection({
  mealType, items, completedCount, totalCount, completionPercent,
  savingIds, readOnly, foodNoteMap, onToggle, onQtyChange, onNotesClick,
}: MealSectionProps) {
  const meta = MEAL_META[mealType];
  const [collapsed, setCollapsed] = useState(false);
  const sectionRef = useRef<HTMLDivElement>(null);
  const isFirstRender = useRef(true);

  // Re-expanding a section reveals its items in-place with no scroll adjustment; without
  // this, re-opening a section near the bottom of the viewport leaves its items hidden
  // behind the fixed bottom nav with no indication there's more to scroll to.
  useEffect(() => {
    if (isFirstRender.current) { isFirstRender.current = false; return; }
    if (!collapsed) {
      const raf = requestAnimationFrame(() => {
        sectionRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [collapsed]);

  if (totalCount === 0) return null;

  return (
    <div ref={sectionRef} className={`rounded-xl overflow-hidden border-2 ${meta.borderColor}`}>
      {/* header */}
      <button
        className={`w-full flex items-center justify-between px-4 py-3 ${meta.headerBg}`}
        onClick={() => setCollapsed(c => !c)}
      >
        <div className="flex items-center gap-2">
          <span className="text-base">{meta.emoji}</span>
          <span className="font-semibold text-sm text-gray-800 dark:text-gray-100">
            {meta.label}
          </span>
          <Badge className={`text-[10px] h-5 ${meta.badgeBg} ${meta.badgeText} border-0`}>
            {completedCount}/{totalCount}
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-16">
            <Progress value={completionPercent} className="h-1.5" />
          </div>
          <span className={`text-[10px] font-semibold ${meta.badgeText}`}>
            {completionPercent}%
          </span>
        </div>
      </button>

      {!collapsed && (
        <div className="p-3 space-y-2 bg-white dark:bg-gray-900">
          {items.map(item => (
            <FoodItemRow
              key={item.IdFoodItem ?? item.SortOrder}
              item={item}
              isSaving={item.IdFoodItem != null && savingIds.has(item.IdFoodItem)}
              readOnly={readOnly}
              foodNote={foodNoteMap.get(item.FoodName)}
              onToggle={() => onToggle(item)}
              onQtyChange={qty => onQtyChange(item, qty)}
              onNotesClick={() => onNotesClick(item)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── ExtraFoodSection ──────────────────────────────────────────────

interface ExtraFoodSectionProps {
  logs: IExtraFoodLog[];
  readOnly?: boolean;
  onAddClick: () => void;
  onEditClick: (log: IExtraFoodLog) => void;
  onDeleteClick: (log: IExtraFoodLog) => void;
}

function ExtraFoodSection({ logs, readOnly, onAddClick, onEditClick, onDeleteClick }: ExtraFoodSectionProps) {
  return (
    <div className="rounded-xl overflow-hidden border-2 border-purple-300 dark:border-purple-700">
      <div className="w-full flex items-center justify-between px-4 py-3 bg-purple-50 dark:bg-purple-950/30">
        <div className="flex items-center gap-2">
          <span className="text-base">🍟</span>
          <span className="font-semibold text-sm text-gray-800 dark:text-gray-100">
            Additional Food
          </span>
          {logs.length > 0 && (
            <Badge className="text-[10px] h-5 bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 border-0">
              {logs.length}
            </Badge>
          )}
        </div>
        {!readOnly && (
          <Button size="sm" variant="ghost" className="h-7 px-2 text-purple-700 dark:text-purple-300" onClick={onAddClick}>
            <Plus className="h-3.5 w-3.5 mr-1" /> Add
          </Button>
        )}
      </div>

      <div className="p-3 space-y-2 bg-white dark:bg-gray-900">
        {logs.length === 0 ? (
          <p className="text-xs text-gray-400 dark:text-gray-500 text-center py-2">
            Anything you ate outside your plan? Log it here.
          </p>
        ) : (
          logs.map(log => {
            const images = log.ImageFileNames
              ? log.ImageFileNames.split(',').map(f => f.trim()).filter(Boolean)
              : [];
            return (
              <div
                key={log.IdExtraFoodLog}
                className="p-2.5 rounded-xl bg-purple-50/50 dark:bg-purple-950/10 border border-purple-100 dark:border-purple-900"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-gray-800 dark:text-gray-200 min-w-0">
                    {log.FoodName}
                    {log.Quantity && (
                      <span className="text-xs font-normal text-gray-400 ml-1.5">({log.Quantity})</span>
                    )}
                  </p>
                  {!readOnly && (
                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      <button
                        onClick={() => onEditClick(log)}
                        className="p-1 text-gray-400 hover:text-purple-600 dark:hover:text-purple-400 transition-colors"
                        title="Edit"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteClick(log)}
                        className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                {log.Notes && (
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{log.Notes}</p>
                )}
                {images.length > 0 && (
                  <div className="flex gap-1.5 mt-2 overflow-x-auto">
                    {images.map((file, i) => (
                      <img
                        key={i}
                        src={`${BASE_URL}/uploads/extrafood/${file}`}
                        alt={`${log.FoodName} photo ${i + 1}`}
                        className="h-16 w-16 rounded-lg object-cover flex-shrink-0 border border-purple-100 dark:border-purple-900"
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────

export default function MealTrackingPage() {
  const { user } = useAuth();
  const [selectedDate, setSelectedDate] = useState(moment().format("DD-MM-YYYY"));
  const [calendarOpen, setCalendarOpen] = useState(false);

  // local log overrides (optimistic + pending changes)
  const [localLogs, setLocalLogs] = useState<Map<number, IMealLog>>(new Map());
  const [savingIds, setSavingIds] = useState<Set<number>>(new Set());

  // notes dialog
  const [notesItem, setNotesItem] = useState<IMealFoodItemWithLog | null>(null);
  const [notesText, setNotesText] = useState("");

  // extra food dialog
  const [extraFoodOpen, setExtraFoodOpen] = useState(false);
  const [editingExtraFoodId, setEditingExtraFoodId] = useState<number | null>(null);
  const [extraFoodName, setExtraFoodName] = useState("");
  const [extraFoodQty, setExtraFoodQty] = useState("");
  const [extraFoodNotes, setExtraFoodNotes] = useState("");
  const [extraFoodFiles, setExtraFoodFiles] = useState<File[]>([]);
  const [extraFoodPreviews, setExtraFoodPreviews] = useState<string[]>([]);
  const [existingExtraFoodImages, setExistingExtraFoodImages] = useState<string[]>([]);
  const [originalExtraFoodImages, setOriginalExtraFoodImages] = useState<string[]>([]);
  const extraFoodFileInputRef = useRef<HTMLInputElement>(null);

  // extra food delete confirm
  const [deleteExtraFoodTarget, setDeleteExtraFoodTarget] = useState<IExtraFoodLog | null>(null);

  // Q&A
  const [questionText, setQuestionText] = useState("");
  const [qaOpen, setQaOpen] = useState(false);

  useEffect(() => { setBaseUrl(BASE_URL); }, []);

  // ── queries ───────────────────────────────────────────────────

  const { data: rawPlan, isLoading: planLoading } = useQuery<IMealPlan | null>({
    queryKey: ["my-meal-plan", selectedDate],
    queryFn: async () => {
      const res = await getMyMealPlans({ AssignedDate: selectedDate }) as {
        data: { data: IMealPlan[] };
      };
      const plans = res.data?.data ?? [];
      return plans.length > 0 ? plans[0] : null;
    },
  });

  const { data: foodCategoryData } = useQuery<IFoodCatergory>({
    queryKey: ["foodcatergory_list"],
    queryFn: () => getFoodBasedOnCatergoryApi(null).then((res: unknown) => {
      const r = res as { data: { data: IFoodCatergory } };
      return r?.data?.data;
    }),
    staleTime: Infinity,
  });

  const foodNoteMap = React.useMemo(() => {
    const map = new Map<string, string | undefined>();
    if (foodCategoryData) {
      [...(foodCategoryData.Protein ?? []), ...(foodCategoryData.Carbs ?? []), ...(foodCategoryData.Fat ?? [])]
        .forEach(f => map.set(f.name, f.note));
    }
    return map;
  }, [foodCategoryData]);

  const { data: logsRaw, isLoading: logsLoading } = useQuery<IMealLog[]>({
    queryKey: ["my-meal-logs", selectedDate],
    enabled: !!rawPlan,
    queryFn: async () => {
      const res = await getMyMealLogs({ LogDate: selectedDate }) as {
        data: { data: IMealLog[] };
      };
      return res.data?.data ?? [];
    },
  });

  const { data: extraFoodLogs = [] } = useQuery<IExtraFoodLog[]>({
    queryKey: ["my-extra-food-logs", selectedDate],
    queryFn: async () => {
      const res = await getMyExtraFoodLogs({ LogDate: selectedDate }) as {
        data: { data: IExtraFoodLog[] };
      };
      return res.data?.data ?? [];
    },
  });

  const drafts = usePendingLogs<IMealLog>("meal", logFoodConsumption);
  const queued = drafts.pending.filter(row => row.LogDate === selectedDate && row.IdMealPlan === rawPlan?.IdMealPlan);

  // merge server logs with local overrides
  useEffect(() => {
    setLocalLogs(new Map((logsRaw ?? []).map(row => [row.IdFoodItem, row])));
  }, [logsRaw, selectedDate]);

  // compute merged plan
  const mergedPlan: IMealPlanWithLogs | null =
    rawPlan
      ? mergePlanWithLogs(rawPlan, mergeEntries(Array.from(localLogs.values()), queued))
      : null;

  // ── coach-set daily calorie / macro target ───────────────────
  const { data: dietTargetRow } = useQuery<IdDietPlan | null>({
    queryKey: ["my-diet-target"],
    queryFn: async () => {
      try {
        const res = await getDietPlan(null) as { data: { data: IdDietPlan[] } };
        const rows = Array.isArray(res.data?.data) ? res.data.data : [];
        return rows.length > 0 ? rows[0] : null;
      } catch {
        return null; // 404 → no diet plan yet
      }
    },
  });
  const nutritionTarget: NutritionTarget | undefined = dietTargetRow?.Targets?.nutrition;
  const targetGrams = nutritionTarget ? macroGrams(nutritionTarget.calories, nutritionTarget) : null;

  // Macros eaten so far today, from consumed food items (per-100g × qty/100).
  const eatenMacros = React.useMemo(() => {
    let kcal = 0, protein = 0, carbs = 0, fat = 0;
    mergedPlan?.mealsWithLogs.forEach(m => m.foodItemsWithLogs.forEach(f => {
      if (!f.isConsumed) return;
      const factor = (f.consumedQty ?? f.PlannedQty ?? 0) / 100;
      kcal    += (f.CaloriesPer100g ?? 0) * factor;
      protein += (f.ProteinPer100g  ?? 0) * factor;
      carbs   += (f.CarbsPer100g    ?? 0) * factor;
      fat     += (f.FatPer100g      ?? 0) * factor;
    }));
    return { kcal: Math.round(kcal), protein: Math.round(protein), carbs: Math.round(carbs), fat: Math.round(fat) };
  }, [mergedPlan]);

  // ── Q&A queries ───────────────────────────────────────────────

  const { data: myQueries = [], refetch: refetchQueries, isFetching: queriesFetching } = useQuery<IMealQuery[]>({
    queryKey: ["my-meal-queries", selectedDate],
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 30000,
    queryFn: async () => {
      const res = await getMyMealQueries({ QueryDate: selectedDate }) as any;
      const d = res.data?.data;
      return Array.isArray(d) ? d : [];
    },
  });

  const askMutation = useMutation({
    mutationFn: (question: string) => askMealQuery({ QueryDate: selectedDate, Question: question }),
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ["my-meal-queries", selectedDate] });
      setQuestionText("");
      toast.success("Question sent to your coach!");
      // fire-and-forget: notify the coach via push notification
      const idQuery = res?.data?.data?.IdQuery;
      if (idQuery) {
        notifyCoachQuery({ IdQuery: idQuery }).catch(() => {});
      }
    },
    onError: (e: Error) => toast.error(`Failed: ${e.message}`),
  });

  // ── mutation ──────────────────────────────────────────────────

  // Diet Adherence (the Updates page's Diet_Follow rating) auto-tracks how
  // closely today's plan was followed: proportional to food items completed,
  // minus 1 point per additional/extra food item logged outside the plan.
  const syncDietFollow = useCallback((completedCount: number, totalCount: number, extraCount: number) => {
    if (totalCount === 0) return;
    const score = Math.max(0, Math.round((completedCount / totalCount) * 5) - extraCount);
    dailyUpdate({ Diet_Follow: score, Day: selectedDate }).then(() => {
      queryClient.invalidateQueries({ queryKey: ["daily-updates"] });
      queryClient.invalidateQueries({ queryKey: ["daily-updates-forweek"] });
      queryClient.invalidateQueries({ queryKey: ["singleday-updates"] });
      queryClient.invalidateQueries({ queryKey: ["currentday-updates"] });
    }).catch(() => {});
  }, [selectedDate]);

  const logMutation = useMutation({
    networkMode: "always",
    scope: { id: "client-meal-log" },
    mutationFn: drafts.save,
    onSettled: (_result, _error, log) => {
      setSavingIds(prev => {
        const next = new Set(prev);
        next.delete(log.IdFoodItem);
        return next;
      });
    },
    onSuccess: (saved, log) => {
      if (!saved) return;
      queryClient.invalidateQueries({ queryKey: ["my-meal-logs", log.LogDate] });
      if (log.LogDate !== selectedDate) return;
      if (mergedPlan) {
        const completedCount = mergedPlan.mealsWithLogs.reduce((s, m) => s + m.completedCount, 0);
        const totalCount = mergedPlan.mealsWithLogs.reduce((s, m) => s + m.totalCount, 0);
        syncDietFollow(completedCount, totalCount, extraFoodLogs.length);
      }
    },
    onError: (e: Error, log) => {
      if (log.LogDate === selectedDate) setLocalLogs(new Map((logsRaw ?? []).map(row => [row.IdFoodItem, row])));
      queryClient.invalidateQueries({ queryKey: ["my-meal-logs", log.LogDate] });
      toast.error("Save failed: " + e.message);
    },
  });

  const markAllMutation = useMutation({
    mutationFn: async () => {
      if (!rawPlan?.IdMealPlan || !mergedPlan) return;
      const pending = mergedPlan.mealsWithLogs
        .flatMap(m => m.foodItemsWithLogs)
        .filter(item => !item.isConsumed && item.IdFoodItem != null);
      if (pending.length === 0) return;

      const logs: IMealLog[] = pending.map(item => ({
        ...(localLogs.get(item.IdFoodItem!) ?? {}),
        IdFoodItem: item.IdFoodItem!,
        IdMealPlan: rawPlan.IdMealPlan!,
        LogDate: selectedDate,
        ConsumedQty: item.consumedQty,
        IsConsumed: 1,
        Notes: item.logNotes,
      }));

      // optimistic update
      setLocalLogs(prev => {
        const next = new Map(prev);
        logs.forEach(l => next.set(l.IdFoodItem, l));
        return next;
      });
      setSavingIds(prev => {
        const next = new Set(prev);
        logs.forEach(l => next.add(l.IdFoodItem));
        return next;
      });

      try {
        await Promise.all(logs.map(l => logFoodConsumption(l).then(requireSaved)));
      } finally {
        setSavingIds(prev => {
          const next = new Set(prev);
          logs.forEach(l => next.delete(l.IdFoodItem));
          return next;
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-meal-logs", selectedDate] });
      toast.success("All meals marked complete!");

      // Every planned food item is now consumed.
      if (mergedPlan) {
        const totalCount = mergedPlan.mealsWithLogs.reduce((s, m) => s + m.totalCount, 0);
        syncDietFollow(totalCount, totalCount, extraFoodLogs.length);
      }
    },
    onError: (e: Error) => {
      setLocalLogs(new Map((logsRaw ?? []).map(row => [row.IdFoodItem, row])));
      queryClient.invalidateQueries({ queryKey: ["my-meal-logs", selectedDate] });
      toast.error("Some meals could not be saved: " + e.message);
    },
  });

  const resetExtraFoodForm = () => {
    setExtraFoodOpen(false);
    setEditingExtraFoodId(null);
    setExtraFoodName("");
    setExtraFoodQty("");
    setExtraFoodNotes("");
    setExtraFoodFiles([]);
    setExtraFoodPreviews([]);
    setExistingExtraFoodImages([]);
    setOriginalExtraFoodImages([]);
  };

  const extraFoodMutation = useMutation({
    mutationFn: (formData: FormData) => logExtraFood(formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-extra-food-logs", selectedDate] });
      toast.success("Additional food logged");
      if (mergedPlan) {
        const completedCount = mergedPlan.mealsWithLogs.reduce((s, m) => s + m.completedCount, 0);
        const totalCount = mergedPlan.mealsWithLogs.reduce((s, m) => s + m.totalCount, 0);
        syncDietFollow(completedCount, totalCount, extraFoodLogs.length + 1);
      }
      resetExtraFoodForm();
    },
    onError: (e: Error) => toast.error(`Save failed: ${e.message}`),
  });

  const updateExtraFoodMutation = useMutation({
    mutationFn: (formData: FormData) => updateExtraFoodLog(formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-extra-food-logs", selectedDate] });
      toast.success("Additional food updated");
      resetExtraFoodForm();
    },
    onError: (e: Error) => toast.error(`Save failed: ${e.message}`),
  });

  const deleteExtraFoodMutation = useMutation({
    mutationFn: (IdExtraFoodLog: number) => deleteExtraFoodLog({ IdExtraFoodLog }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-extra-food-logs", selectedDate] });
      toast.success("Additional food deleted");
      if (mergedPlan) {
        const completedCount = mergedPlan.mealsWithLogs.reduce((s, m) => s + m.completedCount, 0);
        const totalCount = mergedPlan.mealsWithLogs.reduce((s, m) => s + m.totalCount, 0);
        syncDietFollow(completedCount, totalCount, Math.max(0, extraFoodLogs.length - 1));
      }
      setDeleteExtraFoodTarget(null);
    },
    onError: (e: Error) => toast.error(`Delete failed: ${e.message}`),
  });

  // ── handlers ──────────────────────────────────────────────────

  const handleToggle = useCallback((item: IMealFoodItemWithLog) => {
    if (!rawPlan?.IdMealPlan || item.IdFoodItem == null) return;
    if (moment(selectedDate, "DD-MM-YYYY").isAfter(moment().startOf("day"), "day")) {
      toast.error("You can't mark meals for future days");
      return;
    }

    const newIsConsumed: 0 | 1 = item.isConsumed ? 0 : 1;
    const existingLog = queued.find(row => row.IdFoodItem === item.IdFoodItem) ?? localLogs.get(item.IdFoodItem);

    const newLog: IMealLog = {
      ...(existingLog ?? {}),
      IdFoodItem: item.IdFoodItem,
      IdMealPlan: rawPlan.IdMealPlan,
      LogDate: selectedDate,
      ConsumedQty: item.consumedQty,
      IsConsumed: newIsConsumed,
      Notes: item.logNotes,
    };

    // optimistic update
    setLocalLogs(prev => new Map(prev).set(item.IdFoodItem!, newLog));

    // fire mutation
    setSavingIds(prev => new Set(prev).add(item.IdFoodItem!));
    logMutation.mutate(newLog);
  }, [rawPlan, selectedDate, localLogs, queued, logMutation]);

  const handleMarkAllComplete = useCallback(() => {
    if (moment(selectedDate, "DD-MM-YYYY").isAfter(moment().startOf("day"), "day")) {
      toast.error("You can't mark meals for future days");
      return;
    }
    if (queued.length || !navigator.onLine) {
      toast("Log individual items offline. Sync pending meals before marking all complete.");
      return;
    }
    markAllMutation.mutate();
  }, [selectedDate, markAllMutation, queued.length]);

  const handleQtyChange = useCallback((item: IMealFoodItemWithLog, qty: number) => {
    if (!rawPlan?.IdMealPlan || item.IdFoodItem == null) return;
    const existing = queued.find(row => row.IdFoodItem === item.IdFoodItem) ?? localLogs.get(item.IdFoodItem);
    if (!existing) return;
    const updated: IMealLog = { ...existing, ConsumedQty: qty };
    setLocalLogs(prev => new Map(prev).set(item.IdFoodItem!, updated));
    logMutation.mutate(updated);
  }, [rawPlan, selectedDate, localLogs, queued, logMutation]);

  const handleNotesOpen = (item: IMealFoodItemWithLog) => {
    setNotesItem(item);
    setNotesText(item.logNotes ?? "");
  };

  const handleNotesSave = () => {
    if (!notesItem || !rawPlan?.IdMealPlan || notesItem.IdFoodItem == null) return;
    const existing = queued.find(row => row.IdFoodItem === notesItem.IdFoodItem) ?? localLogs.get(notesItem.IdFoodItem);
    const updated: IMealLog = {
      ...(existing ?? {
        IdFoodItem: notesItem.IdFoodItem,
        IdMealPlan: rawPlan.IdMealPlan,
        LogDate: selectedDate,
        ConsumedQty: notesItem.consumedQty,
        IsConsumed: notesItem.isConsumed ? 1 : 0,
      }),
      Notes: notesText,
    };
    setLocalLogs(prev => new Map(prev).set(notesItem.IdFoodItem!, updated));
    logMutation.mutate(updated, { onSuccess: saved => { if (saved) toast.success("Note saved"); } });
    setNotesItem(null);
  };

  const handleExtraFoodFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files;
    if (!selected || selected.length === 0) return;

    const fileArray = Array.from(selected);
    setExtraFoodFiles(prev => [...prev, ...fileArray]);

    fileArray.forEach(file => {
      const reader = new FileReader();
      reader.onload = e => {
        const imageDataUrl = e.target?.result as string;
        setExtraFoodPreviews(prev => [...prev, imageDataUrl]);
      };
      reader.readAsDataURL(file);
    });
    event.target.value = "";
  };

  const handleExtraFoodRemoveImage = (index: number) => {
    setExtraFoodFiles(prev => prev.filter((_, i) => i !== index));
    setExtraFoodPreviews(prev => prev.filter((_, i) => i !== index));
  };

  const handleExtraFoodRemoveExistingImage = (file: string) => {
    setExistingExtraFoodImages(prev => prev.filter(f => f !== file));
  };

  const handleExtraFoodAddOpen = () => {
    resetExtraFoodForm();
    setExtraFoodOpen(true);
  };

  const handleExtraFoodEditOpen = (log: IExtraFoodLog) => {
    const images = log.ImageFileNames
      ? log.ImageFileNames.split(',').map(f => f.trim()).filter(Boolean)
      : [];
    setEditingExtraFoodId(log.IdExtraFoodLog ?? null);
    setExtraFoodName(log.FoodName);
    setExtraFoodQty(log.Quantity ?? "");
    setExtraFoodNotes(log.Notes ?? "");
    setExtraFoodFiles([]);
    setExtraFoodPreviews([]);
    setExistingExtraFoodImages(images);
    setOriginalExtraFoodImages(images);
    setExtraFoodOpen(true);
  };

  const handleExtraFoodSave = () => {
    if (!extraFoodName.trim()) {
      toast.error("Please enter a food name");
      return;
    }
    const formData = new FormData();
    extraFoodFiles.forEach(file => formData.append("ExtraFoodImg", file));
    formData.append("LogDate", selectedDate);
    formData.append("FoodName", extraFoodName.trim());
    if (extraFoodQty.trim()) formData.append("Quantity", extraFoodQty.trim());
    if (extraFoodNotes.trim()) formData.append("Notes", extraFoodNotes.trim());

    if (editingExtraFoodId != null) {
      const removedImages = originalExtraFoodImages.filter(f => !existingExtraFoodImages.includes(f));
      formData.append("IdExtraFoodLog", String(editingExtraFoodId));
      formData.append("RemoveImages", removedImages.join(','));
      updateExtraFoodMutation.mutate(formData);
    } else {
      extraFoodMutation.mutate(formData);
    }
  };

  // date navigation
  const today = moment().startOf("day");
  const isFuture = moment(selectedDate, "DD-MM-YYYY").isAfter(today, "day");

  const goDay = (delta: number) => {
    const next = moment(selectedDate, "DD-MM-YYYY").add(delta, "days");
    setSelectedDate(next.format("DD-MM-YYYY"));
    setLocalLogs(new Map());
  };

  const isLoading = planLoading || logsLoading;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* ── header ─────────────────────────────────────────────── */}
      <header className="flex-shrink-0 bg-gradient-to-r from-blue-700 to-blue-600 px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="h-5 w-5 text-white" />
            <span className="text-lg font-bold text-white">Meal Plan</span>
          </div>
          {mergedPlan && (
            <AdherenceBadge pct={mergedPlan.overallAdherence} />
          )}
        </div>
        {/* date navigation */}
        <div className="flex items-center justify-between mt-3">
          <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-white hover:bg-white/20" onClick={() => goDay(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                onClick={() => setCalendarOpen(o => !o)}
                className="flex items-center gap-1.5 text-sm font-semibold text-white hover:text-white/80 transition-colors"
              >
                <CalendarDays className="h-3.5 w-3.5 flex-shrink-0" />
                {fmtDate(selectedDate)}
                {selectedDate === moment().format("DD-MM-YYYY") && (
                  <Badge className="ml-1 text-[10px] h-4 bg-white/20 text-white border-0">Today</Badge>
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 z-[100]" align="center">
              <Calendar
                mode="single"
                selected={moment(selectedDate, "DD-MM-YYYY").toDate()}
                onSelect={date => {
                  if (date) {
                    setSelectedDate(moment(date).format("DD-MM-YYYY"));
                    setLocalLogs(new Map());
                    setCalendarOpen(false);
                  }
                }}
                initialFocus
              />
            </PopoverContent>
          </Popover>
          <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-white hover:bg-white/20" onClick={() => goDay(1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        {selectedDate !== moment().format("DD-MM-YYYY") && (
          <button
            onClick={() => { setSelectedDate(moment().format("DD-MM-YYYY")); setLocalLogs(new Map()); }}
            className="mt-1.5 w-full text-[11px] font-semibold text-white/70 hover:text-white flex items-center justify-center gap-1 py-1 transition-colors"
          >
            ↩ Jump to today
          </button>
        )}
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-4 pb-28 bg-gray-50 dark:bg-gray-950 space-y-3">
        {drafts.panel(log => logMutation.mutate(log), logMutation.isPending, () => {
          setLocalLogs(new Map((logsRaw ?? []).map(row => [row.IdFoodItem, row])));
          queryClient.invalidateQueries({ queryKey: ["my-meal-logs"] });
        })}

        {/* loading */}
        {isLoading && (
          <div className="flex justify-center items-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
          </div>
        )}

        {/* no plan */}
        {!isLoading && !mergedPlan && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <UtensilsCrossed className="h-14 w-14 text-gray-200 dark:text-gray-700 mb-3" />
            <h3 className="text-base font-semibold text-gray-700 dark:text-gray-300 mb-1">
              No meal plan for this day
            </h3>
            <p className="text-sm text-gray-400 dark:text-gray-500">
              Your coach hasn't assigned a meal plan yet.
            </p>
          </div>
        )}

        {/* future date banner */}
        {isFuture && mergedPlan && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 text-xs font-medium">
            <span>📅</span>
            <span>You're viewing a future day — meal logging is disabled.</span>
          </div>
        )}

        {/* meal plan */}
        {!isLoading && mergedPlan && (
          <>
            {/* overall summary card */}
            <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                    {mergedPlan.PlanName}
                  </span>
                  <AdherenceBadge pct={mergedPlan.overallAdherence} />
                </div>
                <Progress value={mergedPlan.overallAdherence} className="h-2" />
                <div className="flex justify-between mt-1">
                  <span className="text-[10px] text-gray-400">
                    {mergedPlan.mealsWithLogs.reduce((s, m) => s + m.completedCount, 0)} of{" "}
                    {mergedPlan.mealsWithLogs.reduce((s, m) => s + m.totalCount, 0)} foods consumed
                  </span>
                  <span className="text-[10px] text-gray-400">
                    {mergedPlan.overallAdherence >= 80
                      ? "🏆 Great job!"
                      : mergedPlan.overallAdherence >= 50
                      ? "💪 Keep going!"
                      : "🎯 Let's start eating!"}
                  </span>
                </div>

                {!isFuture && mergedPlan.overallAdherence < 100 && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full mt-3 h-8 text-xs border-green-300 dark:border-green-700 text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/30"
                    disabled={markAllMutation.isPending}
                    onClick={handleMarkAllComplete}
                  >
                    {markAllMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5 mr-1.5" />
                    )}
                    Mark all as complete
                  </Button>
                )}
              </CardContent>
            </Card>

            {/* daily calorie / macro target from the coach */}
            {nutritionTarget && targetGrams && (
              <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900">
                <CardContent className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">Daily target</span>
                    <span className="text-[11px] text-gray-400">eaten so far</span>
                  </div>
                  {[
                    { label: "Calories", actual: eatenMacros.kcal,    target: nutritionTarget.calories, unit: "" },
                    { label: "Protein",  actual: eatenMacros.protein, target: targetGrams.proteinG,     unit: "g" },
                    { label: "Carbs",    actual: eatenMacros.carbs,   target: targetGrams.carbsG,       unit: "g" },
                    { label: "Fat",      actual: eatenMacros.fat,     target: targetGrams.fatG,         unit: "g" },
                  ].map(r => {
                    const status = targetStatus(r.actual, r.target);
                    const pct = r.target > 0 ? Math.round((r.actual / r.target) * 100) : 0;
                    const barColor = status === "on" ? "bg-green-500" : status === "near" ? "bg-amber-500" : "bg-red-500";
                    return (
                      <div key={r.label}>
                        <div className="flex items-center justify-between text-xs mb-0.5">
                          <span className="text-gray-500 dark:text-gray-400">{r.label}</span>
                          <span className="font-semibold text-gray-700 dark:text-gray-200">
                            {r.actual}{r.unit} <span className="text-gray-300 dark:text-gray-600">/</span> {r.target}{r.unit}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                          <div className={`h-full ${barColor} rounded-full transition-all`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}

            {/* meal sections */}
            {MEAL_TYPES.map(mealType => {
              const meal = mergedPlan.mealsWithLogs.find(m => m.MealType === mealType);
              if (!meal || meal.totalCount === 0) return null;
              return (
                <MealSection
                  key={mealType}
                  mealType={mealType}
                  items={meal.foodItemsWithLogs}
                  completedCount={meal.completedCount}
                  totalCount={meal.totalCount}
                  completionPercent={meal.completionPercent}
                  savingIds={savingIds}
                  readOnly={isFuture}
                  foodNoteMap={foodNoteMap}
                  onToggle={handleToggle}
                  onQtyChange={handleQtyChange}
                  onNotesClick={handleNotesOpen}
                />
              );
            })}

            {/* notes tip */}
            <p className="text-center text-[10px] text-gray-400 dark:text-gray-600 pb-2">
              Tap a food's{" "}
              <MessageSquare className="h-3 w-3 inline" />{" "}
              to add a skip reason or substitution note.
            </p>
          </>
        )}

        {/* extra food — shown regardless of whether a plan exists for the day */}
        {!isLoading && (
          <ExtraFoodSection
            logs={extraFoodLogs}
            readOnly={isFuture}
            onAddClick={handleExtraFoodAddOpen}
            onEditClick={handleExtraFoodEditOpen}
            onDeleteClick={setDeleteExtraFoodTarget}
          />
        )}

      </main>

      <MobileNav />

      {/* ── Floating chat FAB ─────────────────────────────────────── */}
      {mergedPlan && <button
        onClick={() => setQaOpen(o => !o)}
        className="fixed bottom-20 right-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all active:scale-95"
      >
        <MessageCircle className="h-6 w-6 text-white" />
        {myQueries.filter(q => !q.Answer).length > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
            {myQueries.filter(q => !q.Answer).length}
          </span>
        )}
      </button>}

      {/* ── Ask Coach slide-up drawer ─────────────────────────────── */}
      {qaOpen && (
        <>
          <div
            className="fixed inset-0 z-30 bg-black/40"
            onClick={() => setQaOpen(false)}
          />
          <div className="fixed bottom-0 left-0 right-0 z-40 rounded-t-2xl bg-white dark:bg-gray-900 shadow-2xl flex flex-col max-h-[50vh] min-h-[200px] overflow-hidden">
            {/* drawer header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-800 flex-shrink-0">
              <div className="flex items-center gap-2">
                <MessageCircle className="h-4 w-4 text-blue-600" />
                <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">Ask Your Coach</span>
                {myQueries.filter(q => !q.Answer).length > 0 && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                    {myQueries.filter(q => !q.Answer).length}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={e => { e.stopPropagation(); refetchQueries(); }}
                  className="p-1.5 text-gray-400 hover:text-blue-600 transition-colors"
                  title="Refresh"
                >
                  <RefreshCw className={`h-4 w-4 ${queriesFetching ? "animate-spin" : ""}`} />
                </button>
                <button
                  onClick={() => setQaOpen(false)}
                  className="p-1.5 text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            {/* thread */}
            <div className="overflow-y-auto flex-1 min-h-0 p-4 space-y-3">
              {myQueries.length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-6">No questions yet for this day.</p>
              ) : (
                myQueries.map(q => (
                  <div key={q.IdQuery} className="space-y-1.5">
                    <div className="flex justify-end">
                      <div className="max-w-[85%] bg-blue-600 text-white text-sm px-3 py-2 rounded-2xl rounded-tr-sm">
                        {q.Question}
                        <p className="text-[10px] opacity-60 mt-0.5 text-right">
                          {q.CreatedAt ? moment(q.CreatedAt).format("MMM D, h:mm a") : ""}
                        </p>
                      </div>
                    </div>
                    {q.Answer ? (
                      <div className="flex justify-start">
                        <div className="max-w-[85%] bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-100 text-sm px-3 py-2 rounded-2xl rounded-tl-sm">
                          {q.Answer}
                          <p className="text-[10px] text-gray-400 mt-0.5">
                            {q.AnsweredAt ? moment(q.AnsweredAt).format("MMM D, h:mm a") : ""}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-start">
                        <span className="text-[11px] text-gray-400 italic px-1">Waiting for coach reply…</span>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
            {/* ask input pinned at bottom */}
            <div className="flex-shrink-0 border-t border-gray-100 dark:border-gray-800 px-3 pt-2 pb-1">
              <p className="text-[10px] text-gray-400 dark:text-gray-500 leading-snug mb-2">
                Use this for doubts about your meal plan only. To log a skip or substitution, tap the <MessageSquare className="inline h-3 w-3 mx-0.5" /> icon next to the meal item.
              </p>
            </div>
            <div className="flex-shrink-0 px-3 pb-3 flex gap-2">
                <textarea
                  className="flex-1 min-h-[60px] max-h-[100px] p-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 resize-none focus:ring-2 focus:ring-blue-300 outline-none"
                  placeholder="Ask your coach about this meal plan…"
                  value={questionText}
                  onChange={e => setQuestionText(e.target.value)}
                />
                <button
                  disabled={!questionText.trim() || askMutation.isPending}
                  onClick={() => askMutation.mutate(questionText)}
                  className="self-center flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white transition-colors flex-shrink-0"
                >
                  {askMutation.isPending
                    ? <Loader2 className="h-4 w-4 animate-spin" />
                    : <Send className="h-4 w-4" />}
                </button>
              </div>
          </div>
        </>
      )}

      {/* ── Notes Dialog ──────────────────────────────────────────── */}
      <Dialog open={!!notesItem} onOpenChange={() => setNotesItem(null)}>
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>Food Note</DialogTitle>
            <DialogDescription>
              {notesItem?.FoodName} — {notesItem?.PlannedQty} {notesItem?.Unit}
            </DialogDescription>
          </DialogHeader>

          <div className="py-2">
            <textarea
              className="w-full min-h-[100px] p-3 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-gray-100 resize-none focus:ring-2 focus:ring-primary-300 outline-none"
              placeholder="e.g. Skipped — wasn't hungry. Substituted with Greek yogurt."
              value={notesText}
              onChange={e => setNotesText(e.target.value)}
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {["Skipped", "Ate less", "Substituted", "Had extra"].map(tag => (
                <button
                  key={tag}
                  onClick={() => setNotesText(p => p ? `${p}, ${tag}` : tag)}
                  className="text-[11px] px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-primary-100 dark:hover:bg-primary-900/30 transition-colors"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setNotesItem(null)}>Cancel</Button>
            <Button size="sm" onClick={handleNotesSave}>Save Note</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Additional Food Dialog ────────────────────────────────── */}
      <input
        type="file"
        ref={extraFoodFileInputRef}
        className="hidden"
        accept="image/*"
        multiple
        onChange={handleExtraFoodFileChange}
      />
      <Dialog open={extraFoodOpen} onOpenChange={open => { if (!open) resetExtraFoodForm(); else setExtraFoodOpen(true); }}>
        <DialogContent className="sm:max-w-[420px] max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>{editingExtraFoodId != null ? "Edit Additional Food" : "Log Additional Food"}</DialogTitle>
            <DialogDescription>
              Ate something outside your plan? Log it here — your coach will see it too.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-1">
            <div>
              <label className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1 block">Food name</label>
              <Input
                placeholder="e.g. Slice of cake"
                value={extraFoodName}
                onChange={e => setExtraFoodName(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1 block">Quantity (optional)</label>
              <Input
                placeholder="e.g. 1 slice"
                value={extraFoodQty}
                onChange={e => setExtraFoodQty(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1 block">Notes (optional)</label>
              <textarea
                className="w-full min-h-[60px] p-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 resize-none focus:ring-2 focus:ring-primary-300 outline-none"
                placeholder="Any details you'd like your coach to know"
                value={extraFoodNotes}
                onChange={e => setExtraFoodNotes(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1 block">Photos (optional)</label>
              {(existingExtraFoodImages.length > 0 || extraFoodPreviews.length > 0) ? (
                <div className="space-y-2">
                  <div className={`${existingExtraFoodImages.length + extraFoodPreviews.length > 6 ? 'max-h-[40vh] overflow-y-auto pr-2' : ''}`}>
                    <div className="grid grid-cols-3 gap-2">
                      {existingExtraFoodImages.map((file, index) => (
                        <div key={`existing-${index}`} className="relative aspect-square w-full rounded-md overflow-hidden">
                          <img
                            src={`${BASE_URL}/uploads/extrafood/${file}`}
                            alt={`Existing photo ${index + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <Button
                            variant="destructive"
                            size="icon"
                            className="absolute top-1 right-1 h-5 w-5 rounded-full"
                            onClick={() => handleExtraFoodRemoveExistingImage(file)}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                      {extraFoodPreviews.map((image, index) => (
                        <div key={`new-${index}`} className="relative aspect-square w-full rounded-md overflow-hidden">
                          <img
                            src={image}
                            alt={`Additional food preview ${index + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <Button
                            variant="destructive"
                            size="icon"
                            className="absolute top-1 right-1 h-5 w-5 rounded-full"
                            onClick={() => handleExtraFoodRemoveImage(index)}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => extraFoodFileInputRef.current?.click()}
                  >
                    <Plus className="h-4 w-4 mr-2" /> Add More Photos
                  </Button>
                </div>
              ) : (
                <div
                  className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-md p-6 text-center cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                  onClick={() => extraFoodFileInputRef.current?.click()}
                >
                  <div className="flex flex-col items-center justify-center gap-1.5">
                    <ImageIcon className="h-8 w-8 text-gray-400 dark:text-gray-500" />
                    <div className="text-xs text-gray-600 dark:text-gray-400">
                      Tap to add photos (optional, multiple allowed)
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={resetExtraFoodForm}>Cancel</Button>
            <Button
              size="sm"
              onClick={handleExtraFoodSave}
              disabled={extraFoodMutation.isPending || updateExtraFoodMutation.isPending}
            >
              {(extraFoodMutation.isPending || updateExtraFoodMutation.isPending)
                ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                : <Save className="h-3.5 w-3.5 mr-1.5" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete Additional Food Confirm ───────────────────────── */}
      <Dialog open={!!deleteExtraFoodTarget} onOpenChange={() => setDeleteExtraFoodTarget(null)}>
        <DialogContent className="sm:max-w-[360px]">
          <DialogHeader>
            <DialogTitle>Delete Additional Food?</DialogTitle>
            <DialogDescription>
              Remove "{deleteExtraFoodTarget?.FoodName}" from your log for this day? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDeleteExtraFoodTarget(null)}>Cancel</Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={deleteExtraFoodMutation.isPending}
              onClick={() => deleteExtraFoodTarget?.IdExtraFoodLog != null && deleteExtraFoodMutation.mutate(deleteExtraFoodTarget.IdExtraFoodLog)}
            >
              {deleteExtraFoodMutation.isPending
                ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                : <Trash2 className="h-3.5 w-3.5 mr-1.5" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
