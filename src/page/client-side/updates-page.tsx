import { weeklyDraft, weeklyFields, previousWeek, type WeeklyDraft } from "../../lib/weeklyDraft";
import React, { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "../../hooks/use-auth";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../lib/queryClient";
import { format, parseISO } from "date-fns";
import { CalendarIcon, Plus, ArrowUpIcon, ChevronRightIcon, Droplet, ActivityIcon, Clock, PencilIcon, FilterIcon, UploadIcon, X, ChevronRight, ChevronLeft, ImageIcon, Footprints, Moon, Scale, StickyNote, Dumbbell, Salad } from "lucide-react";
import { Calendar } from "../../components/ui/calendar";
import { MobileNav } from "../../components/layout/mobile-nav";
import { Button } from "../../components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "../../components/ui/form";
import { Input } from "../../components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { RadioGroup, RadioGroupItem } from "../../components/ui/radio-group";
import { useToast } from "../../hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { Progress } from "../../components/ui/progress";
/* import { DailyUpdate, BodyMeasurement } from "@shared/schema"; */
import { dailyUpdate, getDailyUpdate, getDailyUpdateForAWeek, getProgressGallery, getSingleDayUpdate, getWeeklyUpdate, weeklyUpdate } from "../../services/UpdateServices";

import { BASE_URL, UNITS, USER_TARGET } from "../../common/Constant";

//import GraphDataChart from "./progressWeeklyChart";

import GraphDataChart from "../admin-side/AdminProgressWeeklyChart";

import { IBodyMeasurement } from '../../interface/IBodyMeasurement'

import { sleepSummary, type SleepDetails } from "../../lib/sleep";
import { getDietPlan } from "../../services/UpdateServices";
import SleepEntry from "../../components/checkins/SleepEntry";
import "./updates.css";
import { trackerWeek } from "../../lib/checkinSummary";
import { Copy, Flame } from "lucide-react";
import { dashboardTargets } from "../../lib/dashboard";
import moment from 'moment';

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../components/ui/dialog";
import { IDailyStats } from "../../interface/IDailyUpdates";
import { metricValue } from "../../components/checkins/UpdateCards";
import { isRowComplete } from "../../lib/checkinSummary";
import { calculatePercentage } from "../../lib/utils";

import { setBaseUrl } from "../../services/HttpService"
import { IStudentGallery } from "../../interface/IStudentGallery";
import { useTheme } from "next-themes";
import { CHECKIN_SUMMARY_KEY_PREFIX } from "../../hooks/use-checkin-summary";



const dailyUpdateSchema = z.object({
  Steps: z.coerce.number().min(0).max(100000).optional(),
  Water: z.coerce.number().min(0).max(10).optional(),
  Weight: z.coerce.number().min(20).max(300).optional(),
  Sleep: z.coerce.number().min(0).max(24).optional(),
  Diet_Follow: z.coerce.number().min(0).max(5).optional(),
  WorkOut: z.coerce.number().min(0).max(5).optional(),
  Notes: z.string().optional()
});

type DailyUpdateFormValues = z.infer<typeof dailyUpdateSchema>;

// MeasurementItem component from Progress page
interface MeasurementItemProps {
  title: string;
  startValue: number;
  currentValue: number;
  change: number;
  progressPercent: number;
}

function MeasurementItem({ title, startValue, currentValue, change, progressPercent }: MeasurementItemProps) {
  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-2">
        <h4 className="font-medium text-gray-800 dark:text-gray-200">{title}</h4>
        <span className={`text-xs ${change <= 0 ? 'text-secondary-700 bg-secondary-100' : 'text-red-700 bg-red-100'} py-1 px-2 rounded`}>
          {change === 0 ? '±0' : change > 0 ? `+${change}` : change}cm
        </span>
      </div>
      <Progress value={progressPercent} className="h-2" />
      <div className="flex justify-between mt-1 text-xs text-gray-500 dark:text-gray-400">
        <span>Start: {startValue}cm</span>
        <span>Current: {currentValue}cm</span>
      </div>
    </div>
  );
}

export default function UpdatesPage() {
  const [beforeCopy, setBeforeCopy] = useState<{ values: DailyUpdateFormValues; sleep?: SleepDetails; notes: boolean }>();
  const [showForm, setShowForm] = useState(false);
  const [showMeasurementForm, setShowMeasurementForm] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [lastSaved, setLastSaved] = useState<DailyUpdateFormValues | null>(null);
  const [measurementForm, setMeasurementForm] = useState<WeeklyDraft>(() => weeklyDraft());
  const [weeklyBackup, setWeeklyBackup] = useState<WeeklyDraft>();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  //const [selectedDate, setSelectedDate] = useState<string>(new Date().toDateString());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [files, setFiles] = useState<File[]>([])

  const currentDate = new Date();

  const { theme, setTheme } = useTheme();

  const [activeView, setActiveView] = useState<"daily" | "weekly">("daily");
  const dayKey = moment(selectedDate).format("DD-MM-YYYY");
  const [sleepOpen, setSleepOpen] = useState(false);
  const [sleepDetails, setSleepDetails] = useState<SleepDetails>();
  const content = useRef<HTMLElement>(null);
  const { data: goals = dashboardTargets(null, USER_TARGET.DAILY_TARGET) } = useQuery({
    queryKey: ["update-goals", user?.info?.IdUser],
    queryFn: async () => dashboardTargets((await getDietPlan(null)).data.data?.[0]?.Targets, USER_TARGET.DAILY_TARGET),
    staleTime: 60000,
  });

  // For photo functionality
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [showPhotoGallery, setShowPhotoGallery] = useState(false);
  const [showPhotoPreview, setShowPhotoPreview] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);

  // Type for photos
  type Photo = {
    id: number;
    date: string;
    url: string | null;
  };

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [allPhotos, setAllPhotos] = useState<Photo[]>([]);

  /**
     * author : basil1112
     * set up base url
     */
  useEffect(() => {
    setBaseUrl(BASE_URL);
  }, []);

  useEffect(() => {

  }, [selectedDate])

  /**
   * handle file change
   * event used at the time of file upload
   * important
   */
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const fileArray: File[] = Array.from(files);
    setFiles(fileArray);

    const newImages: string[] = [];
    let filesProcessed = 0;

    fileArray.forEach((file: File) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const imageDataUrl = e.target?.result as string;
        newImages.push(imageDataUrl);
        filesProcessed++;

        if (filesProcessed === fileArray.length) {
          setUploadedImages(prev => [...prev, ...newImages]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleRemoveImage = (index: number) => {
    setUploadedImages(uploadedImages.filter((_, i) => i !== index));
  };

  /**
   * author : basil1112
   * File upload API call
   */
  const handleSaveImages = () => {
    if (uploadedImages.length > 0) {
      //const today = new Date();
      // const dateString = `${today.toLocaleString('default', { month: 'short' })} ${today.getDate()}`;
      //api calling for saving photos to gallery
      if (uploadedImages?.length) {
        const formdata = new FormData()
        for (let x = 0; x < files?.length; x++) {
          formdata.append("WeeklyFile", files![x]);
        }
        const id = measurements![0]?.IdWeeklyStats;
        formdata.append("IdWeeklyStats", "" + id);
        updateMeasurements(formdata)
      }
      // Reset state
      setUploadedImages([]);
      setShowUploadDialog(false);
    }
  };



  // Fetch user's body measurements
  const { data: measurements, isError: weeklyError, refetch: reloadWeekly } = useQuery<IBodyMeasurement[]>({
    queryKey: ["weekly-updates", user?.info?.IdUser, "history"],
    queryFn: async () => {
      const res = await getWeeklyUpdate({ limited: false });
      if (!res.data.success || !Array.isArray(res.data.data)) throw new Error("Unable to load weekly measurements");
      return res.data.data;
    },
  });
  const copyWeek = previousWeek(measurements ?? [], selectedDate);

  const { data: galleryDetails } = useQuery<IStudentGallery[]>({
    queryKey: ["gallery-updates"],
    queryFn: () => getProgressGallery(null).then((res: ApiResponse<IStudentGallery[]>) => res.data.data),
  });

  /**
 * author : basil1112
 * fetch daily updates for this weeek
 */
  const { data: dailyUpdatesForWeek = [] } = useQuery<IDailyStats[]>({
    queryKey: ["daily-updates-forweek"],
    // Guard against a non-array response (e.g. a backend error branch that
    // doesn't return an array) — otherwise the .map/.reduce calls below throw.
    queryFn: () => getDailyUpdateForAWeek({ Day: moment(currentDate).format("DD-MM-YYYY") }).then((res: ApiResponse<IDailyStats[]>) => Array.isArray(res.data.data) ? res.data.data : [])
  });


  let weeklyData: IDailyStats[] = [
    { WeekDay: "Mon" },
    { WeekDay: "Tue" },
    { WeekDay: "Wed" },
    { WeekDay: "Thu" },
    { WeekDay: "Fri" },
    { WeekDay: "Sat" },
    { WeekDay: "Sun" },
  ];

  weeklyData = dailyUpdatesForWeek.map((element: IDailyStats, index: number) => {
    return {
      ...weeklyData[index],
      ...element,
      Steps_Percent: calculatePercentage(Number(element.Steps), USER_TARGET.DAILY_TARGET.STEPS),
      Sleep_Percent: calculatePercentage(Number(element.Sleep), USER_TARGET.DAILY_TARGET.SLEEP),
      Water_Percent: calculatePercentage(Number(element.Water), USER_TARGET.DAILY_TARGET.WATER),
    };
  });

  const weekTotals: IDailyStats = {
    WeekDay: "Total",
    Steps: dailyUpdatesForWeek.reduce((sum, day) => sum + Number(day.Steps || 0), 0),
    Water: dailyUpdatesForWeek.reduce((sum, day) => sum + Number(day.Water || 0), 0),
    Sleep: dailyUpdatesForWeek.reduce((sum, day) => sum + Number(day.Sleep || 0), 0),
  };

  // Now TypeScript knows weeklyData is an array of IWeeklyData
  weeklyData.push(weekTotals);



  useEffect(() => {

    if (!galleryDetails || galleryDetails.length === 0) return;

    if (galleryDetails) {

      const allPhotos: Photo[] = galleryDetails?.reduce((photos: Photo[], item: IStudentGallery) => {
        if (!item.FileName) return photos;

        const files = item.FileName
          .map(f => f.trim())
          .filter(Boolean);

        if (files.length === 0) return photos;

        const [day, month, year] = item.DateRange.split('-').map(Number);
        const date = new Date(year, month - 1, day);
        const dateLabel = date.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric'
        });

        return [
          ...photos,
          ...files.map((file, index) => ({
            id: date.getTime() + index, // Using timestamp + index for unique ID
            date: dateLabel,
            url: `${BASE_URL}/uploads/weekly/${file}`
          }))
        ];
      }, [] as Photo[]) || [];

      setAllPhotos(allPhotos);

    }

  }, [galleryDetails]);




  const { mutate: updateMeasurements, isPending: weeklySaving, error: weeklyFailure, reset: resetWeeklySave } = useMutation({
    mutationFn: async (formData: FormData) => {
      const res = await weeklyUpdate(formData);
      if (!res.data?.success) {
        throw new Error(res.data?.message || "Failed to save weekly measurements");
      }
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["weekly-updates"] });
      // The trend chart (GraphDataChart) reads weekly measurements under this
      // key — it must also be invalidated or it keeps showing stale data.
      queryClient.invalidateQueries({ queryKey: ["daily-updates"] });
      // Dashboard's "Your check-ins" reads weekly-due status independently.
      queryClient.invalidateQueries({ queryKey: CHECKIN_SUMMARY_KEY_PREFIX });
      setShowMeasurementForm(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });


  const addUpdateBodyMeasurementWeekly = () => {
    const formdata = new FormData()

    // BodyFat is calculated server-side (using the profile height on file),
    // so the client no longer computes or sends it here.
    formdata.append("DateRange", `${moment(selectedDate).format("YYYY-MM-DD")}`);
    for (const [key] of weeklyFields) formdata.append(key, measurementForm[key]);
    updateMeasurements(formdata)
  }


  // Current weight and body fat from latest measurement
  const latestMeasurement = measurements && measurements.length > 0
    ? measurements[0] //basil index 0 since from api we are getting last value
    : null;

  // Previous weight and body fat for comparison
  const previousMeasurement = measurements && measurements.length > 1
    ? measurements[1] //basil index 1 since from api we are getting last value
    : null;

  // Calculate changes
  const weightChange = (() => {
    if (!latestMeasurement || !previousMeasurement) return 0;
    if (latestMeasurement.Weight == null || previousMeasurement.Weight == null) return 0;
    return Number((latestMeasurement.Weight - previousMeasurement.Weight).toFixed(1));
  })();

  const bodyFatChange = (() => {
    if (!latestMeasurement || !previousMeasurement) return 0;
    if (latestMeasurement.BodyFat == null || previousMeasurement.BodyFat == null) return 0;
    return Number((latestMeasurement.BodyFat - previousMeasurement.BodyFat).toFixed(1));
  })();

  // Form setup
  const form = useForm<DailyUpdateFormValues>({
    resolver: zodResolver(dailyUpdateSchema),
    defaultValues: {
      Steps: undefined,
      Water: undefined,
      Weight: undefined,
      Sleep: undefined,
      Diet_Follow: undefined,
      WorkOut: undefined,
      Notes:undefined
    },
  });

  useEffect(() => {
    const handleOpenForm = () => {
      setShowForm(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.addEventListener('open-update-form', handleOpenForm);

    // Auto-fill form with data from home page
    const waterAmount = localStorage.getItem('waterAmount');
    const stepsAmount = localStorage.getItem('stepsAmount');
    const sleepAmount = localStorage.getItem('sleepAmount');
    const workoutCompleted = localStorage.getItem('workoutCompleted');

    if (waterAmount) form.setValue('Water', parseFloat(waterAmount));
    if (stepsAmount) form.setValue('Steps', parseInt(stepsAmount));
    if (sleepAmount) form.setValue('Sleep', parseFloat(sleepAmount));
    if (workoutCompleted === 'true') form.setValue('WorkOut', 0);

    return () => {
      window.removeEventListener('open-update-form', handleOpenForm);
    };
  }, [form]);


  const { data: fetchedUpdates = [], isSuccess: historyReady, isError: historyError, refetch: reloadHistory } = useQuery<IDailyStats[]>({
    queryKey: ["daily-updates", user?.info?.IdUser, "history"],
    queryFn: async () => {
      const res = await getDailyUpdate({ showEmpty: true });
      if (!res.data.success || !Array.isArray(res.data.data)) throw new Error("Unable to load updates");
      return res.data.data.map(row => ({ ...row, DayDate: row.DayDate || row.Day }));
    }
  });


  // Use fetched data if available, otherwise use mock data. The backend can
  // return placeholder rows for days before the user ever submitted anything
  // — filter those out so the history starts at the user's actual first
  // entry instead of a run of blank cards. Diet_Follow/WorkOut default to 0
  // on insert (never null) even for untouched rows, and the rating picker
  // never lets a user submit 0, so treat 0 as "unset" for those two fields.
  const dailyUpdates = fetchedUpdates.filter(u =>
    u.Steps != null || u.Water != null || u.Weight != null ||
    u.Sleep != null ||
    (u.Diet_Follow != null && u.Diet_Follow > 0) ||
    (u.WorkOut != null && u.WorkOut > 0) ||
    (u.WorkOut_Follow != null && u.WorkOut_Follow > 0) ||
    (u.Notes != null && u.Notes !== '')
  );

  // Sort updates by date (newest first)
  const week = trackerWeek(dailyUpdates, selectedDate);
  const sortedUpdates = [...dailyUpdates].sort((a,b) =>
    moment(b.DayDate || b.Day, "DD-MM-YYYY").valueOf() - moment(a.DayDate || a.Day, "DD-MM-YYYY").valueOf());
  const { data: selectedRows, isLoading: loadingEntry, isError: entryError, refetch: retryEntry } = useQuery({
    queryKey: ["currentday-updates", user?.info?.IdUser, dayKey],
    enabled: showForm && activeView === "daily",
    staleTime: 60000,
    queryFn: async () => {
      const res = await getSingleDayUpdate({ Day: dayKey });
      if (!res.data.success || !Array.isArray(res.data.data)) throw new Error("Unable to load update");
      return res.data.data;
    },
  });
  useEffect(() => {
    setBeforeCopy(undefined);
    if (!showForm || !selectedRows) return;
    const row = selectedRows[0];
    form.reset({
      Steps: row?.Steps ?? undefined, Water: row?.Water ?? undefined, Weight: row?.Weight ?? undefined,
      Sleep: row?.Sleep ?? undefined, Diet_Follow: row?.Diet_Follow ?? undefined,
      WorkOut: row?.WorkOut ?? undefined, Notes: row?.Notes ?? undefined,
    });
    setShowNotes(Boolean(row?.Notes));
    setSleepDetails(row?.SleepDetails ?? undefined);
  }, [selectedRows, form, dayKey, showForm]);

  const mutation = useMutation({
    mutationFn: async (data: DailyUpdateFormValues) => {
      // Transform string enum values to boolean and validate all fields present



      const transformedData = {
        Steps: data.Steps || null,
        Water: data.Water || null,
        Weight: data.Weight || null,
        Sleep: data.Sleep || null,
        SleepDetails: data.Sleep ? sleepDetails : undefined,
        Diet_Follow: data.Diet_Follow,
        WorkOut: data.WorkOut,
        Day: moment(selectedDate).format("DD-MM-YYYY"),
        Notes:data.Notes || null
      };



      const res = await dailyUpdate(transformedData);
      if (!res.data?.success) {
        throw new Error(res.data?.message || "Failed to log your updates");
      }
      return res;
    },
    onSuccess: (_, submitted) => {
      queryClient.invalidateQueries({ queryKey: ["daily-updates"] });
      // Dashboard's "Your check-ins" — refresh today's/missing-day status.
      queryClient.invalidateQueries({ queryKey: CHECKIN_SUMMARY_KEY_PREFIX });
      if (user?.info?.IdUser && sleepDetails?.bedtime && moment(selectedDate).isSame(moment(), "day")) {
        localStorage.setItem("fitwithpk:bedtime:" + user.info.IdUser, sleepDetails.bedtime);
      }
      for (const key of ["currentday-updates", "singleday-updates", "daily-updates-forweek"]) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
      setLastSaved(submitted);
      form.reset();
      setShowForm(false);
      setShowNotes(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to log your updates. Please try again." + error,
        variant: "destructive",
      });
    },
  });


  const renderGalleryProgressFunction = ({ showAll = false } = {}) => {
    if (allPhotos.length === 0) return null;
    // Determine which photos to show based on mode
    const photosToShow = showAll ? allPhotos : allPhotos.slice(0, 3);

    return photosToShow.map((photo) => (
      <div
        key={photo.id}
        className={`aspect-square rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800 relative cursor-pointer ${showAll ? 'transform transition-transform hover:scale-105' : ''
          }`}
        onClick={() => {
          setSelectedPhoto(photo.url);
          setShowPhotoGallery(false);
          setShowPhotoPreview(true);
        }}
      >
        <img
          src={photo.url ? photo.url : ""}
          alt={`Progress photo ${photo.date}`}
          className="w-full h-full object-cover"
          loading="lazy"
        />
        <div className={`absolute bottom-0 left-0 right-0 bg-black bg-opacity-60 ${showAll ? 'py-2 px-3' : 'py-1 px-2'
          }`}>
          <span className={`text-${showAll ? 'sm' : 'xs'} text-white`}>
            {photo.date}
          </span>
        </div>
      </div>
    ));
  };

  //todo
  const renderMeasurementBar = () => {
    // Get first (oldest) and last (newest) measurements
    const firstMeasurement = measurements![measurements!.length - 1];
    const lastMeasurement = measurements![0];




    // Helper function to calculate change and progress percentage
    const getChangeDetails = (firstVal: number, lastVal: number) => {
      const change = lastVal - firstVal;
      const progressPercent = ((firstVal - lastVal) / firstVal) * 100; // % change (positive = improvement)
      return { change, progressPercent };
    };

    return (
      <>
        <MeasurementItem
          title="Weight"
          startValue={firstMeasurement.Weight!}
          currentValue={lastMeasurement.Weight!}
          {...getChangeDetails(firstMeasurement.Weight!, lastMeasurement.Weight!)}
        />
        <MeasurementItem
          title="Waist"
          startValue={firstMeasurement.Waist!}
          currentValue={lastMeasurement.Waist!}
          {...getChangeDetails(firstMeasurement.Waist!, lastMeasurement.Waist!)}
        />
        <MeasurementItem
          title="Body Fat %"
          startValue={firstMeasurement.BodyFat!}
          currentValue={lastMeasurement.BodyFat!}
          {...getChangeDetails(firstMeasurement.BodyFat!, lastMeasurement.BodyFat!)}
        />
        <MeasurementItem
          title="Neck"
          startValue={firstMeasurement.Neck!}
          currentValue={lastMeasurement.Neck!}
          {...getChangeDetails(firstMeasurement.Neck!, lastMeasurement.Neck!)}
        />
        <MeasurementItem
          title="Chest"
          startValue={firstMeasurement.Chest!}
          currentValue={lastMeasurement.Chest!}
          {...getChangeDetails(firstMeasurement.Chest!, lastMeasurement.Chest!)}
        />
        <MeasurementItem
          title="Upper Arm"
          startValue={firstMeasurement.UpperArm!}
          currentValue={lastMeasurement.UpperArm!}
          {...getChangeDetails(firstMeasurement.UpperArm!, lastMeasurement.UpperArm!)}
        />
        <MeasurementItem
          title="Quadriceps"
          startValue={firstMeasurement.Quadriceps!}
          currentValue={lastMeasurement.Quadriceps!}
          {...getChangeDetails(firstMeasurement.Quadriceps!, lastMeasurement.Quadriceps!)}
        />
      </>
    );
  };

  /**
   * Method list the daily updates
   * @author basil1112
   */
  const renderDailyUpdatesList = () => {
    if (historyError) return <button onClick={() => reloadHistory()}>Couldn’t load updates. Retry</button>;
    if (!historyReady) return <p>Loading updates…</p>;

    const recent = Array.from({ length: 7 }, (_, offset) => moment().subtract(offset, "days").format("DD-MM-YYYY"));
    const saved = new Map(sortedUpdates.map((row, index) => [row.DayDate, { row, number: sortedUpdates.length - index }]));
    const dates = [...new Set([...recent, ...sortedUpdates.map(row => row.DayDate!)])];
    return (
        <div className="checkin-feed">
          {dates.map(key => {
            const date = moment(key, "DD-MM-YYYY");
            const entry = saved.get(key);
            const openEntry = () => {
              setSelectedDate(date.toDate());
              setShowForm(true);
            };
            if (!entry) return (
              <button key={key} type="button" className="missing-update" onClick={openEntry}
                aria-label={"Add update for " + date.format("D MMMM YYYY")}>
                <span>{date.format("ddd, MMM D")}</span>
                <small>Not logged</small>
                <Plus size={16} aria-hidden="true" />
              </button>
            );
            const update = entry.row;
            const workout = update.WorkOut ?? update.WorkOut_Follow;
            const metrics = [
              { label: "Steps", Icon: Footprints, value: metricValue("Steps", update.Steps), color: "text-teal-600" },
              { label: "Water", Icon: Droplet, value: metricValue("Water", update.Water), color: "text-sky-600" },
              { label: "Sleep", Icon: Moon, value: metricValue("Sleep", update.Sleep), color: "text-violet-500" },
              { label: "Weight", Icon: Scale, value: metricValue("Weight", update.Weight), color: "text-rose-500" },
              { label: "Diet", Icon: Salad, value: update.Diet_Follow ? update.Diet_Follow + "/5" : "–", color: "text-green-600" },
              { label: "Workout", Icon: Dumbbell, value: workout ? workout + "/5" : "–", color: "text-indigo-500" },
            ];
            return (
              <article key={update.IdStats ?? date.valueOf()} className="checkin-entry bg-white dark:bg-gray-900">
                <header>
                  <h3>{date.format(date.isSame(moment(), "year") ? "ddd, MMM D" : "MMM D, YYYY")}</h3>
                  <small>Day {entry.number}</small>
                  {isRowComplete(update) ?
                    <span className="text-teal-700 dark:text-teal-300">Complete</span> :
                    <span className="text-amber-700 dark:text-amber-300">Partial</span>}
                  <button type="button" aria-label={"Edit " + date.format("D MMMM YYYY")} onClick={openEntry}>
                    <PencilIcon size={15} />
                  </button>
                </header>
                <dl>
                  {metrics.map(({ label, Icon, value, color }) => (
                    <div key={label}>
                      <dt><Icon size={14} className={color} aria-hidden="true" />{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                {update.Notes?.trim() && <p>{update.Notes}</p>}
              </article>
            );
          })}
        </div>
    );
  }

  function onSubmit(data: DailyUpdateFormValues) {

    mutation.mutate(data);
  }

  // Photo upload handlers
  const handleUploadPhoto = () => {
    setUploadedImages([]);
    setShowUploadDialog(true);
  };



  // Deep-link support for the dashboard's "Your check-ins" summary — e.g.
  // /student-updates?date=08-09-2026&tab=daily opens straight into that day's
  // daily form instead of today's list view. Runs once on mount only; the
  // in-page Calendar/tab controls take over from there.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const dateParam = params.get("date");
    const tabParam = params.get("tab");

    if (tabParam === "weekly") {
      setActiveView("weekly");
      return; // weekly view has no separate "showForm" step to open
    }

    if (dateParam) {
      const parsed = moment(dateParam, "DD-MM-YYYY", true);
      if (parsed.isValid()) {
        setSelectedDate(parsed.toDate());
        setActiveView("daily");
        setShowForm(true);
      }
    }
  }, []);

  const addUpdateShowView = () => {
    if (activeView === "daily") {
      setShowForm(!showForm)
    } else {
      resetWeeklySave();
      setWeeklyBackup(undefined);
      setMeasurementForm(weeklyDraft());
      setShowMeasurementForm(true);
    }

  }


  //for rendering the bar charts
  type MetricKey = 'Steps_Percent' | 'Sleep_Percent' | 'Water_Percent';

  const renderBarChart = (
    weeklyData: IDailyStats[],
    metricKey: MetricKey,
    color: string = '#4f46e5',
    label: string = 'Value'
  ) => {
    return (
      <>
        {weeklyData.slice(0, 7).map((data, index) => {
          const percent = Number(data[metricKey]) || 0;

          return (
            <div
              key={`${data.WeekDay}-${metricKey}`}
              className="absolute bottom-10 cursor-pointer"
              onClick={() =>
                toast({
                  title: `${data.WeekDay} ${label}`,
                  description: `${Math.round(percent)}% of goal`,
                })
              }
              style={{
                left: `${index * 12 + 5}%`,
                height: `${percent * 0.8}%`,
                width: '8%',
                backgroundColor: color,
                borderRadius: '4px 4px 0 0',
              }}
            >
              <div className="absolute -bottom-8 text-center w-full text-xs text-gray-500 dark:text-gray-400">
                {data.WeekDay}
              </div>
              <div className="absolute -top-5 text-center w-full text-xs font-medium text-primary-700 dark:text-primary-400">
                {Math.round(percent)}%
              </div>
            </div>
          );
        })}
      </>
    );
  };



  const previous = sortedUpdates.find(row => moment(row.DayDate, "DD-MM-YYYY").isBefore(selectedDate, "day"));
  const previousDate = moment(previous?.DayDate, "DD-MM-YYYY");
  const historyPosition = useRef(0);
  React.useLayoutEffect(() => {
    content.current?.scrollTo(0, activeView === "daily" ? historyPosition.current : 0);
  }, [activeView]);
  return (
    <div className="pk-updates flex-1 flex flex-col h-full overflow-hidden">
      <header className="flex-shrink-0 bg-gradient-to-r from-teal-950 to-teal-700 px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-white">Updates</h1>
              <p className="text-xs text-teal-100">{selectedDate!.toDateString()}</p>
            </div>
            <Button
              onClick={() => {
                addUpdateShowView();
              }}
              variant="outline" size="sm"
              className="bg-white/15 border-white/30 text-white hover:bg-white/25 text-xs backdrop-blur-sm"
            >
              <Plus className="h-4 w-4 mr-1" />
              Add Update
            </Button>
          </div>
          <div className="flex items-center justify-between">
            <Tabs value={activeView} onValueChange={(val) => setActiveView(val as "daily" | "weekly")}>
              <TabsList className="grid w-40 grid-cols-2 bg-white/20">
                <TabsTrigger value="daily" className="text-white data-[state=active]:bg-white data-[state=active]:text-teal-800 text-xs">Daily</TabsTrigger>
                <TabsTrigger value="weekly" className="text-white data-[state=active]:bg-white data-[state=active]:text-teal-800 text-xs">Weekly</TabsTrigger>
              </TabsList>
            </Tabs>
            <button
              aria-label="Select date" onClick={() => setShowCalendar(true)}
              className="flex items-center justify-center rounded-full w-9 h-9 bg-white/20 hover:bg-white/30 text-white transition-colors"
            >
              <CalendarIcon className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Calendar popup */}
      {showCalendar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-medium">Select Date</CardTitle>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowCalendar(false)}
                  className="h-8 w-8 p-0"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-4">
              <Calendar
                mode="single"
                selected={moment(selectedDate).toDate()}
                onSelect={(date: Date | undefined) => {
                  if (date) {
                    setSelectedDate(date);
                    setShowCalendar(false);
                  }
                }}
                className="rounded-md border w-full"
              />
            </CardContent>
          </Card>
        </div>
      )}

      <main ref={content} onScroll={event => {
        if (activeView === "daily" && !showForm) historyPosition.current = event.currentTarget.scrollTop;
      }} className="flex-1 overflow-y-auto px-4 py-6 pb-28 sm:px-6 bg-gray-50 dark:bg-gray-950 relative">
        {activeView === "daily" && historyReady && (
          <section className="checkin-week" aria-label="Weekly check-ins">
            <div className="checkin-totals">
              <span><Flame size={15} aria-hidden="true" />{week.streak}-day streak</span>
              <span>{week.count}/7 completed</span>
            </div>
          </section>
        )}
        {activeView === "weekly" ? (
          <div className="pb-16">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-medium text-gray-900 dark:text-gray-100">Weekly Progress</h2>
            </div>

            {/* Empty section for spacing only */}
            <div className="mb-6"></div>

            {/* Progress Highlights */}
            <div className="grid grid-cols-2 gap-4 mb-6">
              <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900 dark:border-gray-800">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm text-gray-500 dark:text-gray-400">Current Weight</p>
                    <span className={`text-xs ${weightChange <= 0 ? 'text-red-700 bg-red-100' : 'text-secondary-700 bg-secondary-100'} py-1 px-2 rounded`}>
                      {weightChange === 0 ? '±0' : weightChange > 0 ? `+${weightChange}` : weightChange}kg
                    </span>
                  </div>
                  <div className="flex items-end">
                    <span className="text-2xl font-bold text-gray-900 dark:text-gray-100">{latestMeasurement?.Weight || "--"}</span>
                    <span className="ml-1 text-gray-500 dark:text-gray-400 text-sm mb-1">kg</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900 dark:border-gray-800">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm text-gray-500 dark:text-gray-400">Body Fat</p>
                    <span className={`text-xs ${bodyFatChange <= 0 ? 'text-red-700 bg-red-100' : 'text-secondary-700 bg-green-100'} py-1 px-2 rounded`}>
                      {bodyFatChange === 0 ? '±0' : bodyFatChange > 0 ? `+${bodyFatChange}` : bodyFatChange}%
                    </span>
                  </div>
                  <div className="flex items-end">
                    <span className="text-2xl font-bold text-gray-900 dark:text-gray-100">{latestMeasurement?.BodyFat || "--"}</span>
                    <span className="ml-1 text-gray-500 dark:text-gray-400 text-sm mb-1">%</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900 dark:border-gray-800">
                <CardContent className="p-4">
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Waist-Hip Ratio</p>
                  <div className="flex items-end">
                    <span className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                      {latestMeasurement?.Waist && latestMeasurement?.BodyHip
                        ? (latestMeasurement.Waist / latestMeasurement.BodyHip).toFixed(2)
                        : "--"}
                    </span>
                  </div>
                </CardContent>
              </Card>

              <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900 dark:border-gray-800">
                <CardContent className="p-4">
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">BMR</p>
                  <div className="flex items-end">
                    <span className="text-2xl font-bold text-gray-900 dark:text-gray-100">{latestMeasurement?.BMR ?? "--"}</span>
                    <span className="ml-1 text-gray-500 dark:text-gray-400 text-sm mb-1">cal/day</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900 dark:border-gray-800">
                <CardContent className="p-4">
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">TDEE</p>
                  <div className="flex items-end">
                    <span className="text-2xl font-bold text-gray-900 dark:text-gray-100">{latestMeasurement?.TDEE ?? "--"}</span>
                    <span className="ml-1 text-gray-500 dark:text-gray-400 text-sm mb-1">cal/day</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/*Graph Data Details */}
            {/*   <GraphDataChart selectedDate={selectedDate} /> */}

            <GraphDataChart selectedDate={selectedDate} darkMode={theme == "dark" ? true : false} />


            {/* Body Measurements */}
            {/*       <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900 dark:border-gray-800 overflow-hidden mb-6">
              <CardHeader className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 flex flex-row items-center justify-between">
                <CardTitle className="text-base font-medium text-gray-800 dark:text-gray-200">Body Measurements</CardTitle>
                <div className="flex gap-2">
                  <Button
                    variant="link"
                    className="text-primary-600 text-sm p-0 h-auto flex items-center"
                    onClick={() => {
                      setIsEditing(false);
                      setEditingItemId(null);
                      setShowMeasurementForm(true);
                    }}
                  >
                    <svg className="h-4 w-4 mr-1" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M12 5V19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M5 12H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Add New
                  </Button>
                  {measurements && measurements.length > 0 && (
                    <Button
                      variant="link"
                      className="text-blue-600 text-sm p-0 h-auto flex items-center"
                      onClick={() => {
                        if (latestMeasurement) {
                          setIsEditing(true);
                          setEditingItemId(latestMeasurement.id);
                          setShowMeasurementForm(true);
                        }
                      }}
                    >
                      <svg className="h-4 w-4 mr-1" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M11 4H4C3.44772 4 3 4.44772 3 5V20C3 20.5523 3.44772 21 4 21H19C19.5523 21 20 20.5523 20 20V13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M18.5 2.5C18.7761 2.22386 19.1228 2.07164 19.4885 2.00689C19.8541 1.94214 20.2322 1.96712 20.5844 2.08028C20.9366 2.19344 21.2515 2.39066 21.4945 2.65147C21.7375 2.91229 21.9003 3.2309 21.9672 3.57659C22.034 3.92228 22.0027 4.28037 21.8777 4.61096C21.7526 4.94155 21.5382 5.23511 21.2626 5.45683C20.987 5.67854 20.6501 5.82249 20.2902 5.87533C19.9303 5.92818 19.5629 5.88771 19.22 5.76L15.76 9.22L14.78 8.24L18.24 4.78C18.1123 4.4371 18.0718 4.0697 18.1247 3.70982C18.1775 3.34994 18.3215 3.01302 18.5432 2.73743C18.7649 2.46184 19.0585 2.24746 19.3891 2.12239C19.7197 1.99732 20.0778 1.96605 20.4235 2.03292C20.7692 2.09979 21.0878 2.26255 21.3486 2.50557C21.6094 2.74858 21.803 3.06233 21.9 3.40881" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      Edit Latest
                    </Button>
                  )}
                </div>
              </CardHeader>

              <div className="divide-y divide-gray-100 h-full max-h-64 overflow-scroll">

                {renderMeasurementBar()}

              </div>
            </Card> */}

            {/* Progress Photos */}
            <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900 dark:border-gray-800 overflow-hidden mb-6">
              <CardHeader className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 flex flex-row items-center justify-between">
                <CardTitle className="text-base font-medium text-gray-800 dark:text-gray-200">Progress Photos</CardTitle>
                <Button
                  variant="link"
                  className="text-primary-600 text-sm p-0 h-auto flex items-center"
                  onClick={handleUploadPhoto}
                >
                  <UploadIcon className="h-4 w-4 mr-1" />
                  Upload
                </Button>
              </CardHeader>

              <CardContent className="p-5">
                <div className="grid grid-cols-3 gap-3">
                  {/*
                    gallery component rendering
                    only show three files
                 */}
                  {renderGalleryProgressFunction({ showAll: false })}
                </div>

                <Button
                  variant="outline"
                  className="mt-4 w-full"
                  size="sm"
                  onClick={() => {
                    setShowPhotoGallery(true)
                  }}
                >
                  View All Photos
                </Button>
              </CardContent>


            </Card>


            {/* Weekly Stats Cards moved after Progress Photos */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              {/* Weekly Step Count */}
              <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg text-gray-900 dark:text-gray-100">Step Count</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center mb-4">
                    <div className="h-16 w-16 bg-primary-100 dark:bg-primary-900/30 rounded-full flex items-center justify-center text-primary-600 dark:text-primary-400 mr-4">
                      <ActivityIcon className="h-8 w-8" />
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">{weeklyData.length > 0 ? `${weeklyData[weeklyData.length - 1].Steps} Steps` : ""}</div>
                      <div className="text-sm text-gray-500 dark:text-gray-400">Weekly Total</div>
                    </div>
                    <div className="ml-auto flex items-center text-green-600">
                      <ArrowUpIcon className="h-4 w-4 mr-1" />
                      <span className="text-sm font-medium">--</span>
                    </div>
                  </div>

                  <div className="relative h-44 w-full">

                    {renderBarChart(weeklyData, 'Steps_Percent', '#4f46e5', 'Steps')}

                  </div>
                </CardContent>
              </Card>

              {/* Weekly Water Intake */}
              <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg text-gray-900 dark:text-gray-100">Water Intake</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center mb-4">
                    <div className="h-16 w-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center text-blue-600 dark:text-blue-400 mr-4">
                      <Droplet className="h-8 w-8" />
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">{weeklyData.length > 0 ? `${weeklyData[weeklyData.length - 1].Water} Ltr` : ""}</div>
                      <div className="text-sm text-gray-500 dark:text-gray-400">Weekly Total</div>
                    </div>
                    <div className="ml-auto flex items-center text-red-600">
                      <ArrowUpIcon className="h-4 w-4 mr-1 rotate-180" />
                      <span className="text-sm font-medium">--</span>
                    </div>
                  </div>

                  <div className="relative h-44 w-full">

                    {renderBarChart(weeklyData, 'Water_Percent', '#3b82f6', 'Water')}

                  </div>
                </CardContent>
              </Card>

              {/* Weekly Sleep */}
              <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg text-gray-900 dark:text-gray-100">Sleep Hours</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center mb-4">
                    <div className="h-16 w-16 bg-indigo-100 dark:bg-indigo-900/30 rounded-full flex items-center justify-center text-indigo-600 dark:text-indigo-400 mr-4">
                      <Clock className="h-8 w-8" />
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">{weeklyData.length > 0 ? `${weeklyData[weeklyData.length - 1].Sleep} Hrs` : ""}</div>
                      <div className="text-sm text-gray-500 dark:text-gray-400">Weekly Total</div>
                    </div>
                    <div className="ml-auto flex items-center text-green-600">
                      <ArrowUpIcon className="h-4 w-4 mr-1" />
                      <span className="text-sm font-medium">--</span>
                    </div>
                  </div>

                  <div className="relative h-44">
                    {renderBarChart(weeklyData, 'Sleep_Percent', '#10b981', 'Sleep')}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        ) : (
          <div>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-2">Update History</h2>

            {/* Success banner after submit */}
            {lastSaved && (
              <div className="mb-4 rounded-xl border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/30 p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <svg className="h-4 w-4 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    <span className="text-sm font-semibold text-green-700 dark:text-green-400">Update saved!</span>
                  </div>
                  <button onClick={() => setLastSaved(null)} className="text-green-400 hover:text-green-600 dark:hover:text-green-300 text-xs">Dismiss</button>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-1">
                  {lastSaved.Steps != null && (
                    <div className="flex items-center gap-1.5">
                      <Footprints className="h-3.5 w-3.5 text-blue-500 flex-shrink-0" />
                      <span className="text-xs text-gray-700 dark:text-gray-300">{Number(lastSaved.Steps).toLocaleString()} steps</span>
                    </div>
                  )}
                  {lastSaved.Water != null && (
                    <div className="flex items-center gap-1.5">
                      <Droplet className="h-3.5 w-3.5 text-sky-500 flex-shrink-0" />
                      <span className="text-xs text-gray-700 dark:text-gray-300">{lastSaved.Water} L</span>
                    </div>
                  )}
                  {lastSaved.Sleep != null && (
                    <div className="flex items-center gap-1.5">
                      <Moon className="h-3.5 w-3.5 text-purple-500 flex-shrink-0" />
                      <span className="text-xs text-gray-700 dark:text-gray-300">{lastSaved.Sleep} hrs</span>
                    </div>
                  )}
                  {lastSaved.Weight != null && (
                    <div className="flex items-center gap-1.5">
                      <Scale className="h-3.5 w-3.5 text-rose-500 flex-shrink-0" />
                      <span className="text-xs text-gray-700 dark:text-gray-300">{lastSaved.Weight} kg</span>
                    </div>
                  )}
                  {lastSaved.Diet_Follow != null && (
                    <div className="flex items-center gap-1.5">
                      <Salad className="h-3.5 w-3.5 text-green-500 flex-shrink-0" />
                      <span className="text-xs text-gray-700 dark:text-gray-300">Diet {lastSaved.Diet_Follow}/5</span>
                    </div>
                  )}
                  {lastSaved.WorkOut != null && (
                    <div className="flex items-center gap-1.5">
                      <Dumbbell className="h-3.5 w-3.5 text-purple-500 flex-shrink-0" />
                      <span className="text-xs text-gray-700 dark:text-gray-300">Workout {lastSaved.WorkOut}/5</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {renderDailyUpdatesList()}

          </div>
        )}

        {/* Floating Action Button - only show in daily view */}
        {activeView === "daily" && (
          <Button
            onClick={() => setShowForm(!showForm)}
            aria-label="Toggle daily update" className="fixed bottom-20 right-5 w-14 h-14 rounded-full shadow-lg flex items-center justify-center to-primary-600 hover:from-rose-600 hover:to-primary-700 text-white transition-all dark:shadow-lg dark:shadow-rose-500/20 border-2 border-white dark:border-gray-800"
          >
            {showForm ? (
              <Plus className="h-6 w-6 text-white" />
            ) : (
              <Plus className="h-6 w-6 text-white" />
            )}
          </Button>
        )}
        <Dialog open={showForm && activeView === "daily"} onOpenChange={open => {
          if (!mutation.isPending) setShowForm(open);
        }}>
          <DialogContent className="pk-updates daily-popup" onOpenAutoFocus={event => {
            event.preventDefault();
            if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus();
          }} onPointerDownOutside={event => event.preventDefault()}>
            <DialogHeader className="px-5 py-4 text-left border-b">
              <DialogTitle>{selectedRows?.length ? "Edit daily update" : "Add daily update"}</DialogTitle>
              <DialogDescription>{moment(selectedDate).format("dddd, D MMMM YYYY")}</DialogDescription>
            </DialogHeader>
            <div className="daily-popup-body">
              {loadingEntry || entryError ? (
                <div className="text-center py-10">{entryError ? <button onClick={() => retryEntry()}>Couldn’t load your check-in. Retry</button> : "Loading update…"}</div>
              ) : <>
                {previous && (
                  <button type="button" className="daily-copy" disabled={mutation.isPending} onClick={() => {
                    if (beforeCopy) {
                      form.reset(beforeCopy.values);
                      setSleepDetails(beforeCopy.sleep);
                      setShowNotes(beforeCopy.notes);
                      setBeforeCopy(undefined);
                      return;
                    }
                    const values = form.getValues();
                    setBeforeCopy({ values: { ...values }, sleep: sleepDetails, notes: showNotes });
                    form.reset({
                      Steps: previous.Steps ?? values.Steps,
                      Water: previous.Water ?? values.Water,
                      Weight: previous.Weight ?? values.Weight,
                      Sleep: previous.Sleep ?? values.Sleep,
                      Diet_Follow: previous.Diet_Follow || values.Diet_Follow,
                      WorkOut: previous.WorkOut || previous.WorkOut_Follow || values.WorkOut,
                      Notes: previous.Notes || values.Notes,
                    });
                    if (previous.Sleep != null) setSleepDetails(previous.SleepDetails ?? {});
                    setShowNotes(Boolean(previous.Notes) || showNotes);
                  }}>
                    <Copy size={17} />
                    <span>{beforeCopy ? "Copied from " + previousDate.format("ddd, D MMM") :
                      previousDate.isSame(moment(selectedDate).subtract(1, "day"), "day") ? "Copy previous day" : "Copy last update"}</span>
                    <small>{beforeCopy ? "Undo" : previousDate.format("ddd, D MMM")}</small>
                  </button>
                )}
                <Form {...form}>
                  <form id="daily-update-form" onSubmit={form.handleSubmit(onSubmit)} className="daily-fields space-y-3">
                    {/* Steps */}
                    <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900">
                      <CardContent className="p-5">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center">
                            <div className="w-8 h-8 rounded-full bg-primary-100 flex-shrink-0 flex items-center justify-center">
                              <Footprints className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                            </div>
                            <h3 className="ml-3 font-medium text-gray-800 dark:text-gray-200">Steps</h3>
                          </div>
                          <div className="text-sm text-gray-500 dark:text-gray-400">Goal: {goals.steps.toLocaleString()}</div>
                        </div>
                        <FormField
                          control={form.control}
                          name="Steps"
                          render={({ field }) => (
                            <FormItem>
                              <div className="flex items-center">
                                <FormControl>
                                  <Input type="number" placeholder="Enter steps" min="0" max="100000" className="flex-1" {...field} value={field.value ?? ""} />
                                </FormControl>
                                <span className="ml-3 text-gray-500 dark:text-gray-400">steps</span>
                              </div>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </CardContent>
                    </Card>

                    {/* Water Intake */}
                    <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900">
                      <CardContent className="p-5">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center">
                            <div className="w-8 h-8 rounded-full bg-blue-100 flex-shrink-0 flex items-center justify-center">
                              <Droplet className="h-4 w-4 text-sky-500 dark:text-sky-400" />
                            </div>
                            <h3 className="ml-3 font-medium text-gray-800 dark:text-gray-200">Water Intake</h3>
                          </div>
                          <div className="text-sm text-gray-500 dark:text-gray-400">Goal: {goals.water} L</div>
                        </div>
                        <FormField
                          control={form.control}
                          name="Water"
                          render={({ field }) => (
                            <FormItem>
                              <div className="flex items-center">
                                <FormControl>
                                  <Input type="number" placeholder="Enter water intake" min="0" step="any" className="flex-1" {...field} value={field.value ?? ""} />
                                </FormControl>
                                <span className="ml-3 text-gray-500 dark:text-gray-400">liters</span>
                              </div>
                              <FormMessage />
                              {/* Quick add (increments) */}
                              <div className="flex space-x-2 mt-3">
                                <Button size="sm" variant="outline" className="flex-1 text-xs" type="button"
                                  onClick={() => form.setValue('Water', Number(field.value || 0) + 0.25)}>+250ml</Button>
                                <Button size="sm" variant="outline" className="flex-1 text-xs" type="button"
                                  onClick={() => form.setValue('Water', Number(field.value || 0) + 0.5)}>+500ml</Button>
                                <Button size="sm" variant="outline" className="flex-1 text-xs" type="button"
                                  onClick={() => form.setValue('Water', Number(field.value || 0) + 0.75)}>+750ml</Button>
                                <Button size="sm" variant="outline" className="flex-1 text-xs" type="button"
                                  onClick={() => form.setValue('Water', Number(field.value || 0) + 1)}>+1L</Button>
                              </div>
                              {/* Set total */}
                              <div className="flex space-x-2 mt-2">
                                {[1, 1.5, 2, 2.5, 3].map(v => (
                                  <button key={v} type="button"
                                    onClick={() => form.setValue('Water', v)}
                                    className={`flex-1 py-1 text-xs rounded-lg border transition-colors ${Number(field.value) === v ? 'bg-sky-100 border-sky-400 text-sky-700 dark:bg-sky-900/40 dark:border-sky-500 dark:text-sky-300' : 'border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'}`}>
                                    {v}L
                                  </button>
                                ))}
                              </div>
                            </FormItem>
                          )}
                        />
                      </CardContent>
                    </Card>

                    {/* Weight */}
                    <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900">
                      <CardContent className="p-5">
                        <div className="flex items-center mb-4">
                          <div className="w-8 h-8 rounded-full bg-secondary-100 flex-shrink-0 flex items-center justify-center">
                            <Scale className="h-4 w-4 text-rose-500 dark:text-rose-400" />
                          </div>
                          <h3 className="ml-3 font-medium text-gray-800 dark:text-gray-200">Weight</h3>
                        </div>
                        <FormField
                          control={form.control}
                          name="Weight"
                          render={({ field }) => (
                            <FormItem>
                              <div className="flex items-center">
                                <FormControl>
                                  <Input type="number" placeholder="Enter weight" min="0" step="any" className="flex-1" {...field} value={field.value ?? ""} onFocus={(e) => e.target.select()} />
                                </FormControl>
                                <span className="ml-3 text-gray-500 dark:text-gray-400">kg</span>
                              </div>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </CardContent>
                    </Card>

                    {/* Sleep */}
                    <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900">
                      <CardContent className="p-5">
                        <div className="flex items-center mb-4">
                          <div className="w-8 h-8 rounded-full bg-indigo-100 flex-shrink-0 flex items-center justify-center">
                            <Moon className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                          </div>
                          <h3 className="ml-3 font-medium text-gray-800 dark:text-gray-200">Sleep</h3>
                        </div>
                        <FormField
                          control={form.control}
                          name="Sleep"
                          render={({ field }) => (
                            <FormItem>
                              <FormControl>
                                <button type="button" className="sleep-input" onClick={() => setSleepOpen(true)}>{sleepSummary(sleepDetails) || (field.value ? field.value + " hrs" : "Set bedtime and wake-up time")} <ChevronRight size={18}/></button>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </CardContent>
                    </Card>

                    {/* Notes – collapsible */}
                    {!showNotes ? (
                      <button type="button" onClick={() => setShowNotes(true)}
                        className="flex items-center gap-2 text-sm text-gray-400 dark:text-gray-500 hover:text-amber-500 dark:hover:text-amber-400 transition-colors px-1">
                        <StickyNote className="h-4 w-4" />
                        <span>Add a note <span className="text-xs">(optional)</span></span>
                      </button>
                    ) : (
                      <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900">
                        <CardContent className="p-5">
                          <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center">
                              <div className="w-8 h-8 rounded-full bg-amber-100 flex-shrink-0 flex items-center justify-center">
                                <StickyNote className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                              </div>
                              <h3 className="ml-3 font-medium text-gray-800 dark:text-gray-200">Notes</h3>
                            </div>
                            <button type="button" onClick={() => { setShowNotes(false); form.setValue('Notes', ''); }}
                              className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">Remove</button>
                          </div>
                          <FormField
                            control={form.control}
                            name="Notes"
                            render={({ field }) => (
                              <FormItem>
                                <FormControl>
                                  <Input type="text" placeholder="How was your day?" className="flex-1 w-full" {...field} value={field.value ?? ""} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </CardContent>
                      </Card>
                    )}

                    {/* Diet Follow */}
                    <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900 overflow-hidden">
                      <CardContent className="p-0">
                        <div className="p-5 pb-3">
                          <div className="flex items-center mb-2">
                            <h3 className="font-medium text-gray-800 dark:text-gray-200">Did you follow your diet plan today?</h3>
                          </div>
                          <p className="text-sm text-gray-500 dark:text-gray-400">Did you follow your planned diet today?</p>
                        </div>
                        <FormField
                          control={form.control}
                          name="Diet_Follow"
                          render={({ field }) => (
                            <FormItem className="mb-0">
                              <FormLabel className="px-5 text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Diet Adherence (Rate 1-5)
                              </FormLabel>
                              <FormControl>
                                <div className="flex items-center justify-between w-full py-2 px-5 relative">
                                  {[1, 2, 3, 4, 5].map((rating) => (
                                    <div key={rating} className="flex flex-col items-center" onClick={() => field.onChange(rating)}>
                                      <div className={`cursor-pointer w-10 h-10 rounded-full flex items-center justify-center transition-colors ${Number(field.value) === rating ? 'bg-gray-100 dark:bg-gray-800' : 'hover:bg-gray-50 dark:hover:bg-gray-800/50'}`}>
                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold ${rating === 1 ? 'bg-red-500' : rating === 2 ? 'bg-orange-500' : rating === 3 ? 'bg-yellow-500' : rating === 4 ? 'bg-lime-500' : 'bg-green-500'} ${Number(field.value) === rating ? 'ring-2 ring-offset-2 ring-gray-300 dark:ring-gray-600' : 'opacity-60'}`}>
                                          {rating}
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </CardContent>
                    </Card>

                    {/* Workout Follow */}
                    <Card className="shadow-sm border border-gray-100 dark:border-gray-800 dark:bg-gray-900 overflow-hidden">
                      <CardContent className="p-0">
                        <div className="p-5 pb-3">
                          <div className="flex items-center mb-2">
                            <h3 className="font-medium text-gray-800 dark:text-gray-200">Did you complete your workout today?</h3>
                          </div>
                          <p className="text-sm text-gray-500 dark:text-gray-400">Did you follow your planned workout routine today?</p>
                        </div>
                        <FormField
                          control={form.control}
                          name="WorkOut"
                          render={({ field }) => (
                            <FormItem className="mb-0">
                              <FormLabel className="px-5 text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Workout Adherence (Rate 1-5)
                              </FormLabel>
                              <FormControl>
                                <div className="flex items-center justify-between w-full py-2 px-5 relative">
                                  {[1, 2, 3, 4, 5].map((rating) => (
                                    <div key={rating} className="flex flex-col items-center" onClick={() => field.onChange(rating)}>
                                      <div className={`cursor-pointer w-10 h-10 rounded-full flex items-center justify-center transition-colors ${Number(field.value) === rating ? 'bg-gray-100 dark:bg-gray-800' : 'hover:bg-gray-50 dark:hover:bg-gray-800/50'}`}>
                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold ${rating === 1 ? 'bg-red-500' : rating === 2 ? 'bg-orange-500' : rating === 3 ? 'bg-yellow-500' : rating === 4 ? 'bg-lime-500' : 'bg-green-500'} ${Number(field.value) === rating ? 'ring-2 ring-offset-2 ring-gray-300 dark:ring-gray-600' : 'opacity-60'}`}>
                                          {rating}
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </CardContent>
                    </Card>
                  </form>
                </Form>
              </>}
            </div>
            <footer>
              <Button variant="ghost" disabled={mutation.isPending} onClick={() => setShowForm(false)}>Cancel</Button>
              <Button className="bg-teal-700 hover:bg-teal-800 text-white" form="daily-update-form" type="submit"
                disabled={loadingEntry || entryError || mutation.isPending}>
                {mutation.isPending ? "Saving…" : "Save update"}
              </Button>
            </footer>
          </DialogContent>
        </Dialog>
        {sleepOpen && <SleepEntry day={moment(selectedDate).format("D MMM")} hours={Number(form.getValues("Sleep")) || 0}
          goal={goals.sleep} details={sleepDetails} saving={false} close={() => setSleepOpen(false)}
          remembered={localStorage.getItem("fitwithpk:bedtime:" + user?.info?.IdUser) ?? undefined}
          save={log => {
            form.setValue("Sleep", log.Sleep, { shouldDirty: true, shouldValidate: true });
            setSleepDetails(log.SleepDetails);
            setSleepOpen(false);
          }} />}
        <Dialog open={showMeasurementForm} onOpenChange={open => {
          if (!weeklySaving) setShowMeasurementForm(open);
        }}>
          <DialogContent className="pk-updates daily-popup" onPointerDownOutside={event => event.preventDefault()}>
            <DialogHeader className="px-5 py-4 text-left border-b">
              <DialogTitle>Weekly measurements</DialogTitle>
              <DialogDescription>{moment(selectedDate).format("dddd, D MMMM YYYY")}</DialogDescription>
            </DialogHeader>
            <div className="daily-popup-body">
              {weeklyError ? (
                <button type="button" className="daily-copy" onClick={() => reloadWeekly()}>Retry loading previous measurements</button>
              ) : !measurements ? <p>Loading measurements…</p> : copyWeek ? (
                <button className="daily-copy" type="button" disabled={weeklySaving} onClick={() => {
                  if (weeklyBackup) {
                    setMeasurementForm(weeklyBackup);
                    setWeeklyBackup(undefined);
                  } else {
                    setWeeklyBackup(measurementForm);
                    setMeasurementForm(weeklyDraft(copyWeek.source, measurementForm));
                  }
                }}>
                  <Copy size={17} />
                  <span>{weeklyBackup ? "Copied from " + copyWeek.date.format("D MMM YYYY") :
                    copyWeek.isPreviousWeek ? "Copy previous week" : "Copy last update"}</span>
                  <small>{weeklyBackup ? "Undo" : copyWeek.date.format("D MMM YYYY")}</small>
                </button>
              ) : <p className="text-sm mb-3">No earlier weekly measurements to copy.</p>}
              <form id="weekly-update-form" className="daily-fields" onSubmit={event => {
                event.preventDefault();
                if (!weeklySaving) addUpdateBodyMeasurementWeekly();
              }}>
                <fieldset className="grid grid-cols-2 gap-3" disabled={weeklySaving}>
                  {weeklyFields.map(([key, label, unit]) => (
                    <label key={key} className={key === "Weight" ? "col-span-2" : "min-w-0"}>
                      <span className="text-sm font-medium">{label} ({unit})</span>
                      <Input type="number" inputMode="decimal" step="any" min={key === "Weight" ? 30 : 0.01}
                        max={key === "Weight" ? 250 : undefined}
                        required={key === "Waist" || key === "Neck"}
                        className="mt-1 bg-background" placeholder="0.0" value={measurementForm[key]}
                        onChange={event => setMeasurementForm({ ...measurementForm, [key]: event.target.value })} />
                    </label>
                  ))}
                </fieldset>
                <p className="text-xs text-muted-foreground mt-3">Body fat is calculated on save using your profile and measurements.</p>
                {weeklyFailure && <p role="alert" className="mt-3 text-sm text-red-600">{weeklyFailure.message}</p>}
              </form>
            </div>
            <footer>
              <Button variant="ghost" disabled={weeklySaving} onClick={() => setShowMeasurementForm(false)}>Cancel</Button>
              <Button className="bg-teal-700 hover:bg-teal-800 text-white" form="weekly-update-form" type="submit" disabled={weeklySaving}>
                {weeklySaving ? "Saving…" : "Save measurements"}
              </Button>
            </footer>
          </DialogContent>
        </Dialog>
      </main>

      <MobileNav />

      {/* Hidden file input for photo upload */}
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/*"
        multiple
        onChange={handleFileChange}
      />

      {/* Photo Upload Dialog */}
      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Upload Progress Photos</DialogTitle>
            <DialogDescription>You can upload multiple photos at once</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {uploadedImages.length > 0 ? (
              <div className="space-y-4">
                {/* Added max height with scrolling for multiple images */}
                <div className={`${uploadedImages.length > 6 ? 'max-h-[50vh] overflow-y-auto pr-2' : ''}`}>
                  <div className="grid grid-cols-2 gap-3">
                    {uploadedImages.map((image, index) => (
                      <div key={index} className="relative aspect-square w-full rounded-md overflow-hidden mb-3">
                        <img
                          src={image}
                          alt={`Progress photo preview ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <Button
                          variant="destructive"
                          size="icon"
                          className="absolute top-2 right-2 h-8 w-8 rounded-full"
                          onClick={() => handleRemoveImage(index)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add More Photos
                </Button>
              </div>
            ) : (
              <div
                className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-md p-8 text-center cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="flex flex-col items-center justify-center gap-2">
                  <ImageIcon className="h-10 w-10 text-gray-400 dark:text-gray-500" />
                  <div className="text-sm text-gray-600 dark:text-gray-400">
                    Click to select photos
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-500">
                    Supports JPG, PNG, WEBP (multiple photos allowed)
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setUploadedImages([]);
                  setShowUploadDialog(false);
                }}
              >
                Cancel
              </Button>
              <Button
                disabled={uploadedImages.length === 0}
                onClick={handleSaveImages}
              >
                Save Photos
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Photo Gallery Dialog */}
      <Dialog open={showPhotoGallery} onOpenChange={setShowPhotoGallery}>
        <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Progress Photo Gallery</DialogTitle>
          </DialogHeader>

          <div className="mt-2 pb-4">
            {/* Fixed height container with scrolling for many photos */}
            <div className="max-h-[65vh] overflow-y-auto pr-2 pb-2">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">

                {renderGalleryProgressFunction({ showAll: true })}

              </div>

              {photos.length === 0 && (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                  No progress photos yet
                </div>
              )}
            </div>

            {/* Add button to upload more photos */}
            <div className="mt-4 flex justify-end space-x-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowPhotoGallery(false);
                  setUploadedImages([]);
                  setShowUploadDialog(true);
                }}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add New Photos
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Photo Preview Dialog */}
      <Dialog open={showPhotoPreview} onOpenChange={setShowPhotoPreview}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] p-1 overflow-hidden">
          <div className="relative h-full w-full flex items-center justify-center">
            {selectedPhoto && (
              <>
                <img
                  src={selectedPhoto}
                  alt="Progress photo fullsize"
                  className="max-w-full max-h-[80vh] object-contain rounded"
                />

                {/* Previous button */}
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute left-2 top-1/2 -translate-y-1/2 bg-black bg-opacity-50 hover:bg-opacity-70 text-white rounded-full"
                  onClick={() => {
                    // Find current photo index
                    const currentIndex = allPhotos.findIndex(photo => photo.url === selectedPhoto);
                    if (currentIndex < 0) return;
                    // Find previous photo with a URL
                    let prevIndex = currentIndex;
                    do {
                      prevIndex = (prevIndex - 1 + photos.length) % allPhotos.length;
                      if (allPhotos[prevIndex].url) {
                        setSelectedPhoto(allPhotos[prevIndex].url);
                        break;
                      }
                    } while (prevIndex !== currentIndex);
                  }}
                >
                  <ChevronLeft className="h-5 w-5" />
                </Button>

                {/* Next button */}
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-2 top-1/2 -translate-y-1/2 bg-black bg-opacity-50 hover:bg-opacity-70 text-white rounded-full"
                  onClick={() => {
                    // Find current photo index
                    const currentIndex = allPhotos.findIndex(photo => {
                      return photo.url === selectedPhoto
                    })
                    if (currentIndex < 0) return;
                    // Find next photo with a URL
                    let nextIndex = currentIndex;
                    do {
                      nextIndex = (nextIndex + 1) % allPhotos.length;
                      if (allPhotos[nextIndex].url) {
                        setSelectedPhoto(allPhotos[nextIndex].url);
                        break;
                      }
                    } while (nextIndex !== currentIndex);
                  }}
                >
                  <ChevronRight className="h-5 w-5" />
                </Button>
              </>
            )}

          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}
