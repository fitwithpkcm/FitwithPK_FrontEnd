import React, { useState } from "react";
import { Moon, Sunrise, Minus, Plus, Frown, Meh, Smile, Laugh, Annoyed } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { clockTime, ratings, sleepMinutes, timeMinutes, type SleepLog, type SleepDetails } from "../../lib/sleep";
import "./sleep-entry.css";

type Props = {
  day?: string;
  goal: number;
  hours: number;
  details?: SleepDetails | null;
  remembered?: string;
  saving: boolean;
  close: () => void;
  save: (log: SleepLog) => void;
};

const faces = [Frown, Annoyed, Meh, Smile, Laugh];

export default function SleepEntry({ goal, hours, details, remembered, saving, close, save, day }: Props) {
  const initialMinutes = Math.round((hours || goal) * 60);
  const [manual, setManual] = useState(Boolean(hours && !details?.bedtime) || initialMinutes >= 1440);
  const [bed, setBed] = useState(details?.bedtime || remembered || "23:00");
  const [wake, setWake] = useState(details?.wakeTime || clockTime(timeMinutes(bed) + initialMinutes));
  const [duration, setDuration] = useState(String(Number((initialMinutes / 60).toFixed(4))));
  const [quality, setQuality] = useState(details?.quality ?? null);
  const minutes = manual ? Math.round(Number(duration) * 60) : sleepMinutes(bed, wake);
  const valid = minutes > 0 && minutes <= 1440 && (!manual || Number(duration) <= 24);
  const overnight = wake < bed;
  const percent = valid ? Math.round(minutes / (goal * 60) * 100) : 0;
  function setMinutes(n: number) {
    if (manual) setDuration(String(Number((n / 60).toFixed(4))));
    else setWake(clockTime(timeMinutes(bed) + n));
  }
  function switchMode() {
    if (valid) {
      if (manual) setWake(clockTime(timeMinutes(bed || "23:00") + minutes));
      else setDuration(String(Number((minutes / 60).toFixed(4))));
    }
    if (!bed) setBed("23:00");
    setManual(!manual);
  }
  return (
    <Dialog open onOpenChange={open => { if (!open && !saving) close(); }}>
      <DialogContent className="metric-entry sleep-entry" data-kind="sleep"
        onOpenAutoFocus={e => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}>
        <DialogTitle>{day ? "Sleep" : "Last night’s sleep"}</DialogTitle>
        <DialogDescription>{day ?? "Today"} · {goal} h goal</DialogDescription>
        <fieldset disabled={saving}>
          <div className="sleep-total" aria-live="polite">
            {valid ? <>{Math.floor(minutes / 60)}<small>h</small> {String(minutes % 60).padStart(2, "0")}<small>m</small></> : "–"}
          </div>
          <div className="entry-status">
            {valid ? percent + "% of goal" : manual ? "Enter a duration between 1 minute and 24 hours" : "Choose two different times"}
          </div>
          <div className="sleep-track" aria-hidden="true">
            <Moon size={18}/>
            <div>
              <i style={{width: valid && !manual ? "100%" : Math.min(percent, 100) + "%"}}/>
              {valid && !manual && <div className="sleep-axis">
                <span>{bed}</span>
                <span>{clockTime(timeMinutes(bed) + minutes / 2)}</span>
                <span>{wake}</span>
              </div>}
            </div>
            <Sunrise size={21}/>
          </div>
          <div className="sleep-mode">
            <button aria-pressed={!manual} onClick={() => manual && switchMode()}>Bed & wake times</button>
            <button aria-pressed={manual} onClick={() => !manual && switchMode()}>Duration</button>
          </div>
          {manual ? <>
            <label className="sleep-hours">Total hours
              <input type="number" inputMode="decimal" step="any" min="0" max="24" value={duration} onChange={e => setDuration(e.target.value)}/>
            </label>
            <div className="entry-presets">{[5,6,7,8,9].map(n =>
              <button key={n} aria-pressed={minutes === n * 60} onClick={() => setMinutes(n * 60)}>{n} h</button>)}</div>
          </> : <div className="sleep-times">
            <label>Bedtime · {day ? overnight ? "Prior day" : day : overnight ? "Yesterday" : "Today"}
              <input type="time" aria-label="Bedtime" value={bed} onChange={e => setBed(e.target.value)}/>
            </label>
            <label>Wake-up · {day ?? "Today"}
              <input type="time" aria-label="Wake-up time" value={wake} onChange={e => setWake(e.target.value)}/>
            </label>
          </div>}
          <div className="sleep-adjust">
            <button aria-label="Subtract 15 minutes" disabled={!valid || minutes <= 15} onClick={() => setMinutes(minutes - 15)}><Minus size={14}/>15 min</button>
            <button aria-label="Add 15 minutes" disabled={!valid || minutes + 15 > (manual ? 1440 : 1439)} onClick={() => setMinutes(minutes + 15)}><Plus size={14}/>15 min</button>
          </div>
          <div className="sleep-question">How did you sleep? <small>Optional</small></div>
          <div className="entry-presets sleep-quality" role="group" aria-label="Sleep quality">
            {ratings.map((label, i) => {
              const Face = faces[i];
              return <button key={label} aria-pressed={quality === i + 1}
                onClick={() => setQuality(quality === i + 1 ? null : i + 1)}><Face size={21}/>{label}</button>;
            })}
          </div>
          <div className="entry-footer">
            <button onClick={close}>Cancel</button>
            <button disabled={!valid} onClick={() => save({
              Sleep: Number((minutes / 60).toFixed(4)),
              SleepDetails: { bedtime: manual ? null : bed, wakeTime: manual ? null : wake, quality },
            })}>{saving ? "Saving…" : day ? "Apply to update" : "Save sleep"}</button>
          </div>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
}
