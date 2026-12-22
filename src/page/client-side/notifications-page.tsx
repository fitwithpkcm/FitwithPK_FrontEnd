import { deviceSilentMode } from "../../lib/notif-idb";
import React from "react";
import { Bell, Trash2, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/popover";
import { useLocation } from "wouter";
import { MobileNav } from "../../components/layout/mobile-nav";
import { useNotifications, AppNotification } from "../../hooks/use-notifications";

function timeAgo(ms: number): string {
  const diff = Math.floor((Date.now() - ms) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function isNew(n: AppNotification): boolean {
  return Date.now() - n.receivedAt < 24 * 60 * 60 * 1000; // within last 24h
}

function NotifRow({ n, onTap }: { n: AppNotification; onTap: (url: string) => void }) {
  const initials = n.title
    .split(" ")
    .slice(0, 2)
    .map(w => w[0] ?? "")
    .join("")
    .toUpperCase() || "FK";

  return (
    <button type="button" disabled={!n.url}
      onClick={() => n.url && onTap(n.url)}
      className={`flex w-full text-left items-start gap-3 px-4 py-3.5 [overflow-wrap:anywhere] hover:brightness-95 active:opacity-70 ${isNew(n) ? "bg-teal-50 dark:bg-teal-950/20" : "bg-white dark:bg-gray-900"}`}
    >
      {/* Avatar / icon */}
      <div className="relative flex-shrink-0">
        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-teal-500 to-teal-700 flex items-center justify-center">
          <span className="text-white text-sm font-bold">{initials}</span>
        </div>
        {/* Small bell badge */}
        <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-teal-600 border-2 border-white dark:border-gray-900 flex items-center justify-center">
          <Bell size={10} className="text-white" />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className="text-sm text-gray-900 dark:text-white leading-snug">
          <span className="font-bold">{n.title}</span>
          {n.body ? <span className="font-normal text-gray-700 dark:text-gray-300"> {n.body}</span> : null}
        </p>
        <p className={`text-xs mt-1 font-semibold ${isNew(n) ? "text-teal-500" : "text-gray-400"}`}>
          {timeAgo(n.receivedAt)}
        </p>
      </div>
    </button>
  );
}

export function NotificationPopover({ profile=false, coach=false }: { profile?:boolean; coach?:boolean }) {
  const [open,setOpen] = React.useState(false);
  const [,navigate] = useLocation();
  const inbox = useNotifications();
  const count = inbox.unreadCount;
  const title = coach ? "Alerts" : "Notifications";
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <button type="button" aria-label={count ? `Notifications, ${count} unread` : "Notifications"}
        className={coach ? "relative ml-auto grid size-10 place-items-center rounded-full bg-white/10 hover:bg-white/20" : undefined}>
        {profile ? "Notifications" : <>
          <Bell size={coach ? 20 : 18}/>
          {count > 0 && (coach ? <b>{count>99?"99+":count}</b> : <span>{count>99?"99+":count}</span>)}
        </>}
      </button>
    </PopoverTrigger>
    <PopoverContent align="end" sideOffset={10} collisionPadding={10} aria-label={title}
      className="w-[min(390px,calc(100vw-36px))] overflow-hidden rounded-2xl p-0 shadow-2xl"
      style={{height:inbox.notifications.length ? "min(540px, 76dvh, var(--radix-popover-content-available-height))" : "min(340px, var(--radix-popover-content-available-height))"}}>
      <Inbox inbox={inbox} title={title} close={()=>setOpen(false)}
        onNavigate={url=>{ setOpen(false); navigate(url); }}/>
    </PopoverContent>
  </Popover>;
}

type PanelProps = { title?: string; onNavigate?: (url:string)=>void };
export function NotificationsPanel(props:PanelProps) {
  const inbox = useNotifications();
  return <Inbox {...props} inbox={inbox}/>;
}
// Used both by the standalone route below (NotificationsPage) and embedded
// directly inside a floating dialog (e.g. the admin dashboard's bell icon),
// so it doesn't assume it owns the whole viewport/route.
function Inbox({ onNavigate, title = "Notifications", inbox, close }: PanelProps & {
  inbox:ReturnType<typeof useNotifications>; close?:()=>void;
}) {
  const { notifications, markAllRead, clearAll } = inbox;
  const [, navigate] = useLocation();
  const handleTap = onNavigate ?? navigate;

  // Mark all read when panel mounts
  React.useEffect(() => { markAllRead(); }, [markAllRead]);

  const [silent, setSilent] = React.useState<boolean>();
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    deviceSilentMode().then(setSilent).catch(() => setFailed(true));
  }, []);

  const newNotifs = notifications.filter(isNew);
  const earlierNotifs = notifications.filter(n => !isNew(n));

  return (
    <div className="studio flex flex-col h-full bg-gray-50 dark:bg-gray-950">
      {/* Header */}
      <header className="bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800 px-4 flex-shrink-0">
        <div className="flex items-center justify-between py-4">
          <div className="flex items-center gap-2">
            {close ? <h2 className="font-bold text-lg">{title}</h2> :
              <div><p className="studio-label">FitwithPK</p><h1>{title} ({notifications.length})</h1></div>}
            {close && <span className="text-xs text-[#c1fa63]">{notifications.length}</span>}
          </div>
          {close && <button type="button" aria-label="Close notifications" onClick={close}
            className="order-last grid size-9 place-items-center rounded-full bg-white/10 hover:bg-white/20"><X size={18}/></button>}
          {notifications.length > 0 && (
            <button
              onClick={clearAll}
              className="flex items-center gap-1.5 text-xs text-white hover:text-red-500 transition-colors px-2 py-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              <Trash2 size={13} />
              Clear all
            </button>
          )}
        </div>
        <label className="flex items-center justify-between gap-3 pb-3 text-sm dark:text-gray-100">
          Silence push alerts on this device
          <input type="checkbox" checked={silent ?? false} disabled={silent === undefined}
            onChange={async event => {
              const next = event.target.checked;
              setSilent(undefined);
              try { setSilent(await deviceSilentMode(next)); setFailed(false); }
              catch { setSilent(!next); setFailed(true); }
            }} />
        </label>
        {failed && <p role="alert">Couldn’t access notification settings.</p>}
      </header>

      <div className={close ? "min-h-0 flex-1 overflow-y-auto overscroll-contain" : "studio-body flex-1 overflow-y-auto"}>
        {notifications.length === 0 ? (
          <div className="flex min-h-full flex-col items-center justify-center py-6 gap-4 text-teal-600 dark:text-teal-300">
            <div className="w-20 h-20 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
              <Bell size={36} />
            </div>
            <p className="text-base font-semibold text-gray-700 dark:text-gray-100">No notifications yet</p>
            <p className="text-sm text-gray-600 dark:text-gray-300 text-center px-8">
              Updates and reminders will appear here.
            </p>
          </div>
        ) : (
          <div>
            {newNotifs.length > 0 && (
              <section>
                <p className="px-4 pt-4 pb-2 text-sm font-bold text-gray-900 dark:text-white">New</p>
                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                  {newNotifs.map(n => <NotifRow key={n.id} n={n} onTap={handleTap} />)}
                </div>
              </section>
            )}

            {earlierNotifs.length > 0 && (
              <section>
                <p className="px-4 pt-4 pb-2 text-sm font-bold text-gray-900 dark:text-white">Earlier</p>
                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                  {earlierNotifs.map(n => <NotifRow key={n.id} n={n} onTap={handleTap} />)}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Standalone route — full-page shell around NotificationsPanel ───────────
export default function NotificationsPage() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 pb-24">
      <div className="pt-safe-top">
        <NotificationsPanel />
      </div>
      <MobileNav />
    </div>
  );
}
