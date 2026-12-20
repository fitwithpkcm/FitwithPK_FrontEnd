import React, { useState } from "react";
import { isAxiosError } from "axios";
import toast from "react-hot-toast";
import { useAuth } from "./use-auth";
import { type Entry, entryKey, mergeEntries, requireSaved } from "../lib/tracking";

// Keep unsent changes separate from confirmed server data. Replay is explicit
// so the client can discard an older edit after using a different device.
export function usePendingLogs<T extends Entry>(kind: "meal" | "set", send: (row: T) => Promise<{ data: { success?: boolean } }>) {
  const { user } = useAuth();
  const owner = user?.info?.IdUser;
  const key = "fitwithpk:pending:" + owner + ":" + kind;
  const [, refresh] = useState(0);
  function read(): T[] {
    if (!owner) return [];
    const records = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(records)) throw new Error("Unable to read pending entries");
    return records;
  }
  function write(rows: T[]) {
    if (rows.length) localStorage.setItem(key, JSON.stringify(rows));
    else localStorage.removeItem(key);
    refresh(n => n + 1);
  }
  let pending: T[] = [];
  try { pending = read(); } catch { /* Online saves can still work without draft storage. */ }

  async function save(row: T) {
    const current = JSON.parse(localStorage.getItem("userData") ?? "null");
    if (!current?.token || current.token !== user?.token) throw new Error("Session changed. Please reload.");
    if (navigator.onLine) {
      try {
        requireSaved(await send(row));
        if (owner) {
          const rows = read();
          if (rows.some(x => entryKey(x) === entryKey(row))) {
            write(rows.filter(x => entryKey(x) !== entryKey(row)));
          }
        }
        return true;
      } catch (error) {
        if (!isAxiosError(error) || error.response || error.code !== "ERR_NETWORK") throw error;
      }
    }
    if (!owner) throw new Error("Sign in again before logging offline");
    write(mergeEntries(read(), [row]));
    toast("Saved on this device. Sync when connected.", { id: "local-log" });
    return false;
  }

  function panel(retry: (row: T) => void, busy: boolean, reload: () => void) {
    if (!pending.length) return null;
    return (
      <aside className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
        <strong>{pending.length} pending on this device</strong>
        <p>Sync replaces the matching entry on the server.</p>
        {pending.map(row => (
          <div className="flex items-center gap-3 border-t border-amber-200 mt-2" key={entryKey(row)}>
            <span className="flex-1">{row.LogDate} · {"IdFoodItem" in row
              ? "Food #" + row.IdFoodItem + (row.IsConsumed ? " × " + row.ConsumedQty : " unchecked")
              : "Exercise #" + row.IdExercise + ", set " + row.SetNumber + " · " + row.RepsCompleted + " reps"}</span>
            <button disabled={busy} className="py-3 font-bold" onClick={() => retry(row)}>Sync</button>
            <button disabled={busy} className="py-3" onClick={() => {
              if (!window.confirm("Discard this unsent change?")) return;
              write(read().filter(x => entryKey(x) !== entryKey(row)));
              reload();
            }}>Discard</button>
          </div>
        ))}
      </aside>
    );
  }
  return { pending, save, panel };
}
