import React, { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Activity, Dumbbell } from "lucide-react";
import { useAuth } from "../hooks/use-auth";
import { dismissDailyTip, getDailyTip } from "../services/TipsService";
import { IFitnessTip } from "../interface/IFitnessTip";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

const DAILY_TIP_HOUR = 9;

function todayKey(today: Date) {
  return `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
}

export function DailyTipDialog() {
  const { user, loginMutation } = useAuth();
  const [now, setNow] = useState(() => new Date());
  const [closed, setClosed] = useState("");
  const day = todayKey(new Date());
  const account = user?.info.IdUser ?? user?.info.EmailID;
  const signedIn = loginMutation.isSuccess && loginMutation.data?.token === user?.token
    && todayKey(new Date(loginMutation.submittedAt)) === day;
  const occurrence = JSON.stringify([account, day, signedIn ? loginMutation.submittedAt : 0]);
  const enabled = !!user && (signedIn || now.getHours() >= DAILY_TIP_HOUR);

  useEffect(() => {
    // Re-evaluate the daily schedule when an open tab wakes up or crosses 9 AM.
    const refresh = () => setNow(new Date());
    const next = new Date();
    if (next.getHours() >= DAILY_TIP_HOUR) next.setDate(next.getDate() + 1);
    next.setHours(DAILY_TIP_HOUR, 0, 0, 0);
    const timer = window.setTimeout(refresh, Math.max(1, next.getTime() - Date.now()));
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [now]);

  const { data } = useQuery({
    queryKey: ["dailyTip", occurrence],
    queryFn: async () => (await getDailyTip()).data.data as IFitnessTip | null,
    enabled,
    staleTime: Infinity,
  });
  const dismissMutation = useMutation({ mutationFn: dismissDailyTip });
  const open = enabled && !!data && closed !== occurrence && (signedIn || !data.AlreadyDismissedToday);

  const handleClose = () => {
    setClosed(occurrence);
    if (!data?.AlreadyDismissedToday) dismissMutation.mutate();
  };

  return (
    <TipCard name={user?.info.FirstName?.trim()} open={open} data={data ?? undefined} onDismiss={handleClose} />
  );
}

export function TipCard({ open, data, name, onDismiss }: {
  name?: string;
  open: boolean;
  data?: IFitnessTip;
  onDismiss: () => void;
}) {
  const heading = React.useRef<HTMLHeadingElement>(null);
  return (
    <Dialog open={open} onOpenChange={next => { if (!next) onDismiss(); }}>
      <DialogContent
        onInteractOutside={event => event.preventDefault()}
        onOpenAutoFocus={event => {
          event.preventDefault();
          heading.current?.focus({ preventScroll: true });
        }}
        className="w-[calc(100%-2rem)] max-w-[410px] max-h-[90dvh] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-[26px] border-0 bg-white p-0 text-[#11292a] shadow-2xl dark:bg-[#192b30] dark:text-white sm:rounded-[26px]
          [&>button]:right-4 [&>button]:top-4 [&>button]:grid [&>button]:size-11 [&>button]:place-items-center [&>button]:rounded-full [&>button]:bg-black/5 [&>button]:opacity-100 [&>button:hover]:bg-black/10 dark:[&>button]:bg-white/10 dark:[&>button:hover]:bg-white/20 [&>button>svg]:size-5"
      >
        <div className="flex items-center gap-3 bg-gradient-to-b from-[#e8f8ef] to-transparent pb-5 pl-6 pr-16 pt-4 dark:from-[#20483e]">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#103d35] text-[#c1fa63]">
            <Dumbbell size={23} strokeWidth={2.3} aria-hidden="true"/>
          </span>
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <p className="text-[11px] font-bold uppercase tracking-[.12em] text-[#076957] dark:text-[#bff38a]">Daily fitness tip</p>
            <p className="text-sm font-medium">{name ? "For " + name : "Today’s focus"}</p>
          </div>
        </div>
        <div className="overflow-y-auto overscroll-contain px-6 pb-7 pt-1 [overflow-wrap:anywhere]">
          <DialogTitle ref={heading} tabIndex={-1}
            className="text-[clamp(27px,7vw,34px)] font-extrabold leading-[1.1] tracking-[-.04em] outline-none [text-wrap:balance]">
            {data?.Title || "Fitness tip"}
          </DialogTitle>
          <div aria-hidden="true" className="my-4 h-1 w-12 rounded-full bg-[#70d399]"/>
          <DialogDescription className="whitespace-pre-line text-[17px] leading-7 text-[#35494b] dark:text-[#d1dfe0]">
            {data?.Description}
          </DialogDescription>
        </div>
        <div className="flex items-center gap-2 bg-[#10282b] px-6 py-3.5 text-white">
          <Activity size={20} className="text-[#c1fa63]" aria-hidden="true"/>
          <span className="text-sm font-bold tracking-tight">FitwithPK</span>
          <span className="ml-auto text-xs text-[#c4dbd6]">
            {new Date().toLocaleDateString("en-GB", {weekday:"short",day:"numeric",month:"short"})}
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
