import React, { useEffect, useState } from "react";
import { ActionQueue } from "./action-centre";
import { Link } from "wouter";
import "./coach-home.css";
import { Dialog, DialogContent } from "../../components/ui/dialog";
import { useAuth } from "../../hooks/use-auth";
import { useFcmNotification } from "../../hooks/use-fcm-notification";
import { useNotifications } from "../../hooks/use-notifications";
import { RENDER_URL } from "../../common/Urls";
import { MobileAdminNav } from "../../components/layout/mobile-admin-nav";
import { MessengerPanel } from "./admin-notifications-page";
import {
  ArrowRightLeft,
  Bell, ChevronRight,
  EuroIcon,
  MessageCircle,
  Plus,
  Target,
  Trash2,
  UserCheck,
  Users,
  Dumbbell,
  X,
  Pill,
  CircleCheck,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { IUser, SuperAdminResponse } from "../../interface/models/User";
import {
  getUserListForACoach,
  getUserListWithUpdates_ForCoach,
  isSuperAdminApi,
} from "../../services/AdminServices";
import { getPendingQueriesForCoach, IPendingMealQuery } from "../../services/MealQueryService";
import { ACCESS_STATUS, BASE_URL } from "../../common/Constant";
import { setBaseUrl } from "../../services/HttpService";
import { IUpdatesForUser } from "../../interface/IDailyUpdates";
import { getReviewDate, isDailyUpdateComplete } from "../../lib/dailyUpdateStatus";
import { useTheme } from "next-themes";

export default function AdminDashboard() {
  const { setTheme } = useTheme();
  const currentDate = new Date();
  const { user } = useAuth();
  const { status: pushStatus, requestPermission: enablePush } = useFcmNotification();
  const { unreadCount: unreadNotifCount } = useNotifications();
  const [pushBannerDismissed, setPushBannerDismissed] = useState(false);
  const [messengerOpen, setMessengerOpen] = useState(false);

  useEffect(() => {
    setBaseUrl(BASE_URL);
    setTheme("light");
  }, []);

  const { data: coach_client_list, isError: clientsError } = useQuery<IUser[]>({
    queryKey: ["coach-userlist-dashboard", user?.info?.EmailID],
    queryFn: () => getUserListForACoach(null).then((res) => res.data.data),
  });

  // Reviews the same "most recently completed day" as the Check Updates detail
  // page (simple-tracking-view.tsx) — see lib/dailyUpdateStatus for why yesterday.
  const reviewDate = getReviewDate(currentDate);

  const { data: UserListWithUpdates, isError: updatesError } = useQuery<IUpdatesForUser[]>({
    queryKey: ["coach-userlist-updates-dashboard", user?.info?.EmailID, reviewDate],
    queryFn: () =>
      getUserListWithUpdates_ForCoach({
        Day: reviewDate,
      }).then((res) => res.data.data),
  });

  const { data: isSuperAdmin } = useQuery<SuperAdminResponse>({
    queryKey: ["is-super-admin", user?.info?.EmailID],
    queryFn: () => isSuperAdminApi(0).then((res) => res.data.data),
  });

  const { data: pendingQueries, isError: queriesError } = useQuery<IPendingMealQuery[]>({
    queryKey: ["admin-pending-queries", user?.info?.EmailID],
    queryFn: async () => {
      const res = await getPendingQueriesForCoach() as any;
      const d = res.data?.data;
      return Array.isArray(d) ? d : [];
    },
    staleTime: 0,
    refetchInterval: 60000,
  });

  const [quickNotes, setQuickNotes] = useState<string[]>([]);
  const [newNote, setNewNote] = useState("");

  const addQuickNote = () => {
    if (newNote.trim()) {
      setQuickNotes([...quickNotes, newNote.trim()]);
      setNewNote("");
    }
  };

  const deleteQuickNote = (index: number) => {
    setQuickNotes(quickNotes.filter((_, i) => i !== index));
  };

  const getActiveUserCount = (clientList: IUser[]): number => {
    return clientList.filter((e) => e.ActiveStatus === ACCESS_STATUS.ACTIVE.NUMBER).length;
  };

  const getUpdatedCount = (list: IUpdatesForUser[]) => {
    return list?.filter((u) => isDailyUpdateComplete(u, reviewDate)).length ?? 0;
  };

  const totalClients = coach_client_list?.length ?? 0;
  const activeClients = getActiveUserCount(coach_client_list ?? []);
  const updatedYesterday = getUpdatedCount(UserListWithUpdates ?? []);


  const hourOfDay = currentDate.getHours();
  const greeting =
    hourOfDay < 12 ? "Good morning" : hourOfDay < 17 ? "Good afternoon" : "Good evening";
  const coachName = user?.info?.FirstName ?? "Coach";

  const tools = [
    { icon: Target, label: "Analytics & targets", route: RENDER_URL.ADMIN_ANALYTICS },
    { icon: ArrowRightLeft, label: "NutriSwap", route: RENDER_URL.ADMIN_NUTRISWAP },
    { icon: Pill, label: "Supplements", route: RENDER_URL.ADMIN_SUPPLEMENTS },
    { icon: CircleCheck, label: "Habits", route: RENDER_URL.ADMIN_HABITS },
  ];
  const administration = [
    { icon: UserCheck, label: "Coaches", route: RENDER_URL.ADMIN_COACH_MANAGE },
    { icon: EuroIcon, label: "Pricing plans", route: RENDER_URL.ADMIN_COACH_PRICING },
  ];
  const menu = (title: string, items: typeof tools) => (
    <section>
      <h2>{title}</h2>
      <div className="coach-links">
        {items.map(({ icon: Icon, label, route }) => (
          <Link key={route} href={route}>
            <i><Icon size={19}/></i>{label}<ChevronRight size={16}/>
          </Link>
        ))}
      </div>
    </section>
  );
  const reviewed = UserListWithUpdates?.length;
  const percent = reviewed ? Math.round(updatedYesterday / reviewed * 100) : 0;
  const date = currentDate.toLocaleDateString("en-GB", {weekday:"long", day:"numeric", month:"long"});

  return (
    <div className="coach-home">
      <header>
        <div className="coach-wrap coach-brand">
          <Dumbbell size={23}/> FitwithPK
          <span>{isSuperAdmin?.IsSuperAdmin === 1 ? "Admin" : "Coach"}</span>
          <Link href={RENDER_URL.ADMIN_ALERTS} aria-label={`Notifications, ${unreadNotifCount} unread`}>
            <Bell size={20}/>
            {unreadNotifCount > 0 && <b>{unreadNotifCount > 99 ? "99+" : unreadNotifCount}</b>}
          </Link>
        </div>
      </header>
      <main className="coach-wrap">
        <div className="coach-intro">
          <p>{date}</p>
          <h1>{greeting}, {coachName}</h1>
        </div>
        <section className="coach-overview" aria-label="Daily overview">
          <div className="coach-review">
            <div className="coach-ring" style={{background:`conic-gradient(#c1fa63 ${percent}%, #ffffff24 0)`}}>
              <strong>{reviewed ? percent+"%" : "—"}</strong>
            </div>
            <div>
              <small>Yesterday’s check-ins</small>
              <p>{updatesError ? "Updates unavailable" : reviewed == null ? "Loading…" : reviewed ? <><b>{updatedYesterday}</b> of {reviewed} complete</> : "No clients to review"}</p>
            </div>
          </div>
          <Link href={RENDER_URL.ADMIN_CLIENT_MANAGEMENT}>
            <Users size={20}/><div>Clients<p>{clientsError ? "Count unavailable" : coach_client_list ? `${activeClients} active · ${totalClients} total` : "Loading…"}</p></div><ChevronRight size={17}/>
          </Link>
          <button onClick={()=>setMessengerOpen(true)}>
            <MessageCircle size={20}/><div>Messages<p>{queriesError ? "Inbox unavailable" : !pendingQueries ? "Loading…" : pendingQueries.length ? `${pendingQueries.length} pending` : "No pending queries"}</p></div><ChevronRight size={17}/>
          </button>
        </section>

        <ActionQueue compact />
        {pushStatus !== "granted" && pushStatus !== "unsupported" && !pushBannerDismissed && (
          <aside>
            <Bell size={17}/>
            <span>{pushStatus === "denied" ? "Allow notifications in your browser’s site settings, then reload." :
              pushStatus === "requesting" ? "Enabling notifications…" : "Get notified about client updates and questions."}</span>
            {(pushStatus==="idle" || pushStatus==="error") && <button onClick={enablePush}>Enable</button>}
            <button aria-label="Dismiss" onClick={()=>setPushBannerDismissed(true)}><X size={16}/></button>
          </aside>
        )}

        <div className="coach-grid">
          <div>
            {menu("Coaching tools", tools)}
            {isSuperAdmin?.IsSuperAdmin === 1 && menu("Administration", administration)}
          </div>
          <section>
            <h2>Quick notes</h2>
            <div className="coach-notes">
              <form onSubmit={e=>{ e.preventDefault(); addQuickNote(); }}>
                <input aria-label="New quick note" placeholder="Add a reminder…" value={newNote} onChange={e=>setNewNote(e.target.value)}/>
                <button aria-label="Add note" disabled={!newNote.trim()}><Plus size={20}/></button>
              </form>
              {quickNotes.map((note,index)=>(
                <div key={index}><span>{note}</span>
                  <button aria-label={`Delete note ${index+1}`} onClick={()=>deleteQuickNote(index)}><Trash2 size={16}/></button>
                </div>
              ))}
              <p>Notes are kept until you leave this page.</p>
            </div>
          </section>
        </div>
      </main>
      <MobileAdminNav />
      <Dialog open={messengerOpen} onOpenChange={setMessengerOpen}>
        <DialogContent className="max-w-md w-[calc(100%-2rem)] h-[80vh] p-0 gap-0 overflow-hidden">
          <MessengerPanel />
        </DialogContent>
      </Dialog>
    </div>
  );
}
