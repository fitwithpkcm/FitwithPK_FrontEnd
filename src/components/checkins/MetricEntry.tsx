import React from "react";
import { Check, Droplet, Footprints, Minus, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import "./metric-entry.css";

const metrics = {
  water: { title: "Water", icon: Droplet, unit: "L", step: .25, increment: "250 ml",
    presets: [.25, .5, .75, 1], labels: ["250 ml", "500 ml", "750 ml", "1 L"] },
  steps: { title: "Steps", icon: Footprints, unit: "steps", step: 1000, increment: "1,000",
    presets: [1000, 2500, 5000, 10000], labels: ["1K", "2.5K", "5K", "10K"] },
};

type Props = {
  kind: keyof typeof metrics;
  open: boolean;
  goal: number;
  value?: string | number;
  change: (value: string) => void;
  close: () => void;
  save: () => void;
  saving: boolean;
};

function Dial({ kind, amount, ratio }: Pick<Props, "kind"> & { amount: number; ratio: number }) {
  const display = amount.toLocaleString("en-US", { maximumFractionDigits: 3 });
  const Icon = metrics[kind].icon;
  return (
    <svg className="entry-dial" viewBox="0 0 240 240" aria-hidden="true"
      >
      {kind === "water" && <>
        <defs>
          <clipPath id="water-level"><circle cx="120" cy="120" r="89" /></clipPath>
          <linearGradient id="depth" x2="0" y2="1">
            <stop stopColor="#15bce8" stopOpacity=".45"/><stop offset="1" stopColor="#006cbb" stopOpacity=".2"/>
          </linearGradient>
        </defs>
        <g clipPath="url(#water-level)">
          <g transform={`translate(0 ${209 - 178 * ratio})`}>
            <path d="M0 0 Q60 -19 120 0 T240 0 V220 H0Z" fill="url(#depth)"/>
            <path d="M0 0 Q60 15 120 0 T240 0 V220 H0Z" fill="url(#depth)" stroke="#5fe1ff" strokeOpacity=".5"/>
          </g>
        </g>
      </>}
      {Array.from({ length: 60 }, (_, i) => (
        <path key={i} d={i % 5 ? "M120 7v4" : "M120 4v9"} stroke="currentColor"
          strokeWidth={kind === "steps" ? 3 : 1.5} opacity={kind === "steps" && i < ratio * 60 ? 1 : .28}
          transform={`rotate(${i * 6} 120 120)`} />
      ))}
      <circle cx="120" cy="120" r="98" stroke="currentColor" strokeOpacity=".15" strokeWidth="9" fill="none"/>
      {ratio > 0 && <circle cx="120" cy="120" r="98" fill="none" stroke="currentColor"
        strokeWidth="9" strokeLinecap="round" pathLength="360" strokeDasharray={`${360 * ratio} 360`}
        transform={`rotate(-90 120 120)`}/>}

      <Icon x="108" y="68" size={24}/>
      <text x="120" y="135" textAnchor="middle" fill="white" fontSize={display.length > 6 ? 28 : 39}
        fontWeight="700" letterSpacing="-1">{display}</text>
      <text x="120" y="157" textAnchor="middle" fill="#d2dde4" fontSize="11" letterSpacing="2">
        {kind === "steps" ? "STEPS" : "LITRES"}
      </text>
    </svg>
  );
}

export default function MetricEntry({ kind, open, goal, value, change, close, save, saving }: Props) {
  const metric = metrics[kind];
  const amount = Math.max(0, Number(value) || 0);
  const ratio = Math.min(1, amount / goal);
  const adjust = (delta: number) => change(String(Math.max(0, Math.round((amount + delta) * 1000) / 1000)));
  return (
    <Dialog open={open} onOpenChange={next => { if (!next) close(); }}>
      <DialogContent className="metric-entry" data-kind={kind} onOpenAutoFocus={e => {
        e.preventDefault();
        (e.currentTarget as HTMLElement).focus();
      }}>
        <DialogTitle>{metric.title}</DialogTitle>
        <DialogDescription>Daily goal · {goal.toLocaleString()} {metric.unit}</DialogDescription>
        <fieldset disabled={saving}>
          <Dial kind={kind} amount={amount} ratio={ratio}/>
          <div className="entry-status" aria-live="polite">
            {ratio === 1 ? <><Check size={16}/> Goal reached</> : Math.floor(ratio * 100) + "% of goal"}
          </div>
          <p>Set today’s total</p>
          <div className="entry-presets">
            {metric.presets.map((n, i) => <button key={n} aria-pressed={amount === n}
              onClick={() => change(String(n))}>{metric.labels[i]}</button>)}
          </div>
          <div className="entry-adjust">
            <button onClick={() => adjust(-metric.step)} disabled={!amount} aria-label={"Subtract " + metric.increment}>
              <Minus size={14}/>{metric.increment}
            </button>
            <label>
              <input aria-label={"Total " + metric.title + " in " + metric.unit} type="number" min="0"
                step={kind === "steps" ? 1 : "any"}
                inputMode={kind === "steps" ? "numeric" : "decimal"} value={value ?? ""} placeholder="0"
                onChange={event => change(event.target.value)} />
              {metric.unit}
            </label>
            <button onClick={() => adjust(metric.step)}
              aria-label={"Add " + metric.increment}><Plus size={14}/>{metric.increment}</button>
          </div>
          <div className="entry-footer">
            <button onClick={close}>Cancel</button>
            <button onClick={save}>{saving ? "Saving…" : "Log " + metric.title.toLowerCase()}</button>
          </div>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
}
