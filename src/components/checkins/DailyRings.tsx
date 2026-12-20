import React from "react";
import { Droplet, Footprints, Moon, Plus, Pencil } from "lucide-react";

const colors = ["#c2ff59", "#54dbff", "#b799ff"];
const icons = [Footprints, Droplet, Moon];

type Props = {
  items: { label: string; value?: number; open: () => void }[];
  targets: { steps: number; water: number; sleep: number };
};

export default function DailyRings({ items, targets }: Props) {
  const goals = [targets.steps, targets.water, targets.sleep];
  const units = ["", " L", " h"];
  const logged = items.filter(item => Number(item.value) > 0).length;
  return (
    <section aria-label="Daily check-in" className="daily-rings">
      <svg viewBox="0 0 220 220" role="img" aria-label={logged + " of 3 metrics logged today"}>
        {Array.from({ length: 60 }, (_, i) => (
          <path key={i} d={i % 5 ? "M110 3v3" : "M110 1v6"} stroke="#bce3ed"
            opacity={i % 5 ? .24 : .65} transform={`rotate(${i * 6} 110 110)`} />
        ))}
        {items.map(({ value, label }, i) => {
          const progress = Math.min(100, Math.max(0, Number(value || 0) / goals[i] * 100));
          const radius = 92 - 16 * i;
          return (
            <g key={label} fill="none" stroke={colors[i]} strokeWidth="10">
              <circle cx="110" cy="110" r={radius} opacity=".16" />
              {progress > 0 && <circle cx="110" cy="110" r={radius} pathLength="100"
                transform="rotate(-90 110 110)" strokeLinecap="round" strokeDasharray={`${progress} 100`} />}
              <circle cx="110" cy={110 - radius} r="3" fill={colors[i]} stroke="none" />
            </g>
          );
        })}
        <text x="110" y="115" fill="white" textAnchor="middle" fontSize="39" fontWeight="700">{logged}<tspan fontSize="23" fill="#9ba8b5"> / 3</tspan></text>
        <text x="110" y="137" textAnchor="middle" fill="#b9c5ce" fontSize="10" letterSpacing="2">LOGGED</text>
      </svg>
      <div>
        {items.map(({ label, value, open }, i) => {
          const Icon = icons[i];
          const Action = Number(value) > 0 ? Pencil : Plus;
          return (
            <button type="button" key={label} onClick={open} className="ring-entry">
              <span>
                <span className="ring-label" style={{ color: colors[i] }}><Icon size={15} />{label}</span>
                <strong>{Number(value || 0).toLocaleString()}</strong>
                <small> / {goals[i].toLocaleString()}{units[i]}</small>
              </span>
              <Action className="ring-action" size={30} />
            </button>
          );
        })}
      </div>
    </section>
  );
}
