import React, { useState } from "react";
import moment from "moment";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RefreshCw, Droplet, Footprints, Moon, Camera, ChevronLeft, ChevronRight } from "lucide-react";
import type { IBodyMeasurement } from "../../interface/IBodyMeasurement";
import type { IDailyStats } from "../../interface/IDailyUpdates";
import { weeklyFields } from "../../lib/weeklyDraft";
import { metricValue } from "./UpdateCards";
import "./weekly-progress.css";

const metrics = [weeklyFields[0], ["BodyFat", "Body fat", "%"], ...weeklyFields.slice(1)] as const;
type Metric = typeof metrics[number][0];
const ranges = [["Week", 7], ["Month", 30], ["6 mo", 183], ["Year", 365]] as const;
const format = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
const read = (row: IBodyMeasurement | undefined, key: Metric) => Number(row?.[key]) || 0;

export default function WeeklyProgress({ rows, logs, selected, goals, refresh, photos, upload, viewAll, failed, busy, move }: {
  rows: IBodyMeasurement[]; logs: IDailyStats[]; selected: Date;
  goals: { steps: number; water: number; sleep: number };
  refresh: () => void; photos: React.ReactNode; upload: () => void; viewAll: () => void;
  failed: boolean; busy: boolean; move: (date: Date) => void;
}) {
  const [metric, setMetric] = useState<Metric>("Weight");
  const [range, setRange] = useState<number>(183);
  const [detail, setDetail] = useState("");
  const end = moment(selected).endOf("day");
  const history = rows.map(row => ({ row, date: moment(row.DateRange, "DD-MM-YYYY", true) }))
    .filter(x => x.date.isValid() && x.date.isSameOrBefore(end))
    .sort((a,b) => b.date.valueOf() - a.date.valueOf());
  const current = history[0]?.row;
  const previous = history[1]?.row;
  const [, label, unit] = metrics.find(([key]) => key === metric)!;
  const start = end.clone().subtract(range, "days").startOf("day");
  const points = history.filter(x => x.date.isSameOrAfter(start) && read(x.row, metric)).reverse()
    .map(x => ({ date: x.date.format("D MMM YY"), value: read(x.row, metric) }));
  const average = points.reduce((sum,p) => sum + p.value, 0) / points.length;
  const change = points.length > 1 ? points[points.length - 1].value - points[0].value : null;
  const week = moment(selected).startOf("isoWeek");
  const days = Array.from({length: 7}, (_, i) => {
    const date = week.clone().add(i, "days");
    return { date, log: logs.find(row => (row.DayDate || row.Day) === date.format("DD-MM-YYYY")) };
  });
  const ratio = current?.Waist && Number(current.BodyHip) > 0 ? (current.Waist / Number(current.BodyHip)).toFixed(2) : "–";
  const signed = (n: number) => (n > 0 ? "+" : "") + format(n);
  return <div className="wp">
    <section className="wp-hero">
      <div className="wp-row">
        <h2>Weekly progress</h2>
        <button aria-label="Refresh progress" onClick={refresh} disabled={busy}><RefreshCw size={17} className={busy ? "animate-spin" : ""}/></button>
      </div>
      <div className="wp-row">
        <select aria-label="Trend measurement" value={metric} onChange={e => setMetric(e.target.value as Metric)}>
          {metrics.map(([key,name]) => <option key={key} value={key}>{name}</option>)}
        </select>
        <div className="wp-ranges">{ranges.map(([name,days]) => <button key={days} aria-pressed={range === days} onClick={() => setRange(days)}>{name}</button>)}</div>
      </div>
      <div className="wp-figure">{points.length ? format(points[points.length-1].value) : "–"} <small>{unit}</small>
        {change !== null && <span>{signed(change)} {metric === "BodyFat" ? "pp" : unit} overall</span>}
      </div>
      {points.length ? <div className="wp-chart">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{top:10,right:10,left:0,bottom:0}}>
            <defs><linearGradient id="wp-green" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#c2ff59" stopOpacity={0.36}/><stop offset="100%" stopColor="#c2ff59" stopOpacity={0}/>
            </linearGradient></defs>
            <XAxis dataKey="date" tickFormatter={v => String(v).slice(0,-3)} tick={{fill:"#bacace",fontSize:11}} tickLine={false} axisLine={false} minTickGap={24} interval="preserveStartEnd"/>
            <YAxis domain={["auto","auto"]} width={40} tickCount={4} tick={{fill:"#bacace",fontSize:11}} tickLine={false} axisLine={false}/>
            <Tooltip contentStyle={{background:"#17262b",border:"1px solid #536568",borderRadius:10}}/>
            <Area type="monotone" dataKey="value" name={label} unit={" "+unit} stroke="#c2ff59" strokeWidth={2.5} dot={{r:3, fill:"#132124"}} fill="url(#wp-green)" isAnimationActive={false}/>
          </AreaChart>
        </ResponsiveContainer>
      </div> : <p>{failed ? "Unable to load progress. Try refresh." : busy ? "Loading…" : "No measurements in this range. Try a longer range or add an update."}</p>}
      <div className="wp-row wp-caption"><span>{points.length ? "Latest · " + points[points.length-1].date : end.format("D MMM YYYY")}</span>
        <span>Average {points.length ? format(average) + " " + unit : "–"}</span></div>
    </section>
    <section className="wp-panel">
      <div className="wp-row"><h3>Body measurements</h3><small>{history[0]?.date.format("D MMM YYYY")}</small></div>
      <p>{previous ? "Change since " + history[1].date.format("D MMM YYYY") + " · Tap a metric to chart it" : "Tap a measurement to see its trend"}</p>
      <div className="wp-grid">{metrics.map(([key,name,u]) => {
        const val = read(current,key), old = read(previous,key);
        return <button key={key} aria-pressed={key === metric} onClick={e => {
          setMetric(key);
          e.currentTarget.closest(".wp")?.querySelector(".wp-hero")?.scrollIntoView({block:"nearest"});
        }}><small>{name}</small><strong>{val ? format(val) : "–"} <small>{u}</small></strong>
          <span>{val && old ? signed(val-old) + " " + (key === "BodyFat" ? "pp" : u) : "–"}</span>
        </button>;
      })}</div>
      <div className="wp-meta">{[["Waist-hip ratio",ratio],["BMR",current?.BMR],["TDEE",current?.TDEE]].map(([name,value],i) =>
        <div key={name}><small>{name}</small><strong>{value ?? "–"}</strong>{i > 0 && <small>cal/day</small>}</div>)}</div>
    </section>
    <section className="wp-panel">
      <div className="wp-row"><h3>Daily goals</h3><div className="wp-nav">
        <button aria-label="Previous week" onClick={() => move(moment(selected).subtract(7,"days").toDate())}><ChevronLeft size={17}/></button>
        {week.format("D MMM")} – {days[6].date.format("D MMM")}
        <button aria-label="Next week" disabled={week.isSameOrAfter(moment(),"isoWeek")} onClick={() => move(moment.min(moment(),moment(selected).add(7,"days")).toDate())}><ChevronRight size={17}/></button>
      </div></div>
      <p>Weekly totals and daily progress toward your goals</p>
      {([["Steps",Footprints,goals.steps,"#119876","steps"],["Water",Droplet,goals.water,"#389edb","L"],["Sleep",Moon,goals.sleep,"#9773ea","h"]] as const).map(([key,Icon,goal,color,u]) => {
        const total = days.reduce((sum,d) => sum + Number(d.log?.[key] || 0),0);
        return <div className="wp-activity" key={key}>
          <div className="wp-row"><h4><Icon size={17} color={color}/>{key}</h4>
            <b>{metricValue(key,total)}{key === "Steps" && " steps"}</b></div>
          <div className="wp-bars">{days.map(({date,log}) => {
            const value = log?.[key];
            const percent = value != null && goal ? Math.round(Number(value)*100/goal) : null;
            const text = date.format("ddd D MMM") + " · " + key + " · " + (value == null ? "Not logged" : metricValue(key,value) + " / " + goal + " " + u);
            return <button key={date.valueOf()} title={text} aria-label={text} onClick={() => setDetail(text)}>
              {percent == null ? "–" : percent + "%"}
              <i><span style={{height:Math.min(100, percent || 0)+"%",background:color}}/></i>{date.format("ddd")}
            </button>;
          })}</div>
          {detail.includes(" · "+key+" · ") && <p role="status">{detail}</p>}
        </div>;
      })}
    </section>
    <section className="wp-panel">
      <div className="wp-row"><h3>Progress photos</h3><button className="wp-action" onClick={upload}><Camera size={16}/> Upload</button></div>
      {photos ? <div className="grid grid-cols-3 gap-3 mt-4">{photos}</div> : <p>Add a photo to compare your progress over time.</p>}
      <button className="wp-all" onClick={viewAll}>View all photos <ChevronRight size={16}/></button>
    </section>
  </div>;
}
