import React, { useState } from "react";
import { Activity, ChevronDown, ChevronRight, Flame, HeartPulse, Ruler, SlidersHorizontal, Scale } from "lucide-react";
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from "../ui/dialog";
import moment from "moment";
import type { IUser } from "../../interface/models/User";
import type { IBodyMeasurement } from "../../interface/IBodyMeasurement";
import "./client-health.css";
import { ACTIVITY_LEVELS, tdeeFromBmr } from "../../lib/nutrition";
import { ageFromDob } from "../../lib/utils";
import { bodyMetrics, healthSources, tenYearRisk, waistHipStatus } from "../../lib/clientHealth";

const questions = {
  prior: "Known cardiovascular disease?",
  treated: "Taking blood pressure medication?",
  smoking: "Currently smokes?",
  diabetes: "Diagnosed diabetes?",
};
const inputs = { age: "Age (years)", height: "Height (cm)", weight: "Weight (kg)", waist: "Waist (cm)", hip: "Hips (cm)" };
const number = (value?: number | null) => Number(value) > 0 ? String(value) : "";
const fmt = (n: number | null) => n === null ? "—" : n.toLocaleString("en-US");

interface HealthData { client: Partial<IUser>; records: IBodyMeasurement[] }

function MetricScale({ value, screening }: { value: number; screening?: ReturnType<typeof waistHipStatus> }) {
  const ratio = !!screening;
  const min = ratio ? Math.min(0.6, Math.floor(value * 10) / 10) : 10;
  const max = ratio ? Math.max(1.2, Math.ceil(value * 10) / 10) : 40;
  const position = Math.min(100, Math.max(0, (value - min) / (max - min) * 100));
  const split = screening?.threshold ? (screening.threshold - min) / (max - min) * 100 + "%" : null;
  const label = screening ? `Waist-to-hip ratio ${screening.display}, ${screening.status}` +
    (screening.threshold ? ", threshold " + screening.threshold.toFixed(2) : "")
    : `Current BMI ${value.toFixed(1)} on a scale from 10 to 40+`;
  return <span className={ratio ? "health-scale ratio-scale" : "health-scale"} role="img" aria-label={label} title={label}
    style={split ? {background: `linear-gradient(to right,#23b785 ${split},#f06478 ${split})`} : undefined}>
    <i style={{ left: position + "%" }}/>
  </span>;
}

type View = "Body" | "Energy" | "Heart";
function WeightHistory({ records, last, select }: Pick<HealthData,"records"> & {
  last?: IBodyMeasurement; select: (date:string)=>void;
}) {
  const history = records.filter(r=>Number(r.Weight)>0 && Number.isFinite(Number(r.Weight))).slice(-8);
  if (!history.length) return <div className="health-box">Your weight trend will appear after your first weekly weigh-in.</div>;
  const weights = history.map(r=>Number(r.Weight));
  const min = Math.min(...weights), max = Math.max(...weights);
  const points = weights.map((weight,i)=>({
    x:100*(i+.5)/weights.length,
    y:50-72*(weight-(min+max)/2)/Math.max(max-min,1)
  }));
  const columnWidth = Math.max(34, ...weights.map(w => String(w).length * 8 + 6));
  const line = points.map(p=>p.x+","+p.y).join(" ");
  const index = history.findIndex(r=>r.DateRange===last?.DateRange);
  const active = index<0 ? history.length-1 : index;
  const delta = Number((weights[active]-weights[0]).toFixed(2));
  const date = (i:number)=>moment(history[i].DateRange,"DD-MM-YYYY").format("D MMM YYYY");
  return <section className="weight-story" aria-label="Weekly weight history">
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-2"><Activity size={17}/> Weekly weight</span>
      <span>{date(active)}</span>
    </div>
    <div className="flex items-baseline flex-wrap gap-2">
      <strong>{weights[active]} <small>kg</small></strong>
      {active>0 && <span className="weight-change">{delta>0?"+":""}{delta} kg since {date(0)}</span>}
    </div>
    <div className="weight-scroll">
      <div style={{minWidth: weights.length * columnWidth}}>
        <div className="weight-plot">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polygon points={points[0].x+",100 "+line+" "+points[points.length-1].x+",100"} fill="#c1fa63" opacity=".09"/>
            <polyline points={line} fill="none" stroke="#c1fa63" vectorEffect="non-scaling-stroke" strokeWidth="2.5" strokeLinejoin="round"/>
          </svg>
          {history.map((row,i)=><button type="button" key={row.DateRange}
            aria-label={date(i)+", "+weights[i]+" kg"} aria-pressed={i===index}
            onClick={()=>select(row===records.at(-1)?"latest":row.DateRange!)}>
            <span className="weight-value" style={{top:points[i].y+"%"}}>{weights[i]}</span>
            <i style={{top:points[i].y+"%"}}/>
          </button>)}
        </div>
        <div className="weight-dates" aria-hidden="true">
          {history.map((row,i)=><span key={row.DateRange} className={i===index ? "selected" : undefined}>
            {moment(row.DateRange,"DD-MM-YYYY").format("D MMM").replace(" ", "\n")}
          </span>)}
        </div>
      </div>
    </div>
    <div className="weight-hint">{index<0?"Showing the latest recorded weight. ":""}Tap a point to view that week’s measurements.</div>
  </section>;
}

export function HealthPanel({ client, records, student=false }: HealthData & {student?:boolean}) {
  const [view,setView] = useState<View>("Body");
  const [selected, select] = useState(records.length ? "latest" : "registration");
  const last = selected === "latest" ? records.at(-1) : records.find(r => r.DateRange === selected);
  const title = (record: IBodyMeasurement) => moment(record.DateRange, "DD-MM-YYYY").format("D MMM YYYY");
  return <div className="health-stack">
    {student && <div className="health-views" role="group" aria-label="Health sections">
      {(["Body","Energy","Heart"] as const).map((name,i)=>{
        const Icon = [Scale,Flame,HeartPulse][i];
        return <button type="button" key={name} aria-pressed={view===name} onClick={()=>setView(name)}>
          <Icon size={16}/>{name}
        </button>;
      })}
    </div>}
    {student && view==="Body" && <>
      <WeightHistory records={records} last={last} select={select}/>
      <details className="health-box">
        <summary>How to read your weight trend <ChevronDown className="ml-auto" size={16}/></summary>
        <p>Starting weight comes from registration or your first weekly entry. Current weight uses your latest recorded weekly weight when available.</p>
        <p>Each dot represents one of your last eight weekly weigh-ins, oldest to newest. The homepage compares the first and last dots. Here, selecting a dot compares that week with the first dot.</p>
      </details>
    </>}
    <label>Measurement source
      <select value={selected} onChange={event => select(event.target.value)}>
        {records.length > 0 && <option value="latest">Latest weekly update · {title(records[records.length - 1])}</option>}
        {records.slice(0, -1).reverse().map(record =>
          <option key={record.DateRange} value={record.DateRange}>Weekly update · {title(record)}</option>)}
        <option value="registration">Registration</option>
      </select>
    </label>
    <HealthSnapshot key={JSON.stringify([client.IdUser, last, client.OnBoardUserAttributes])}
      client={client} records={records} last={last} view={student?view:undefined} />
  </div>;
}

function initialMeasurements(client: Partial<IUser>, last?: IBodyMeasurement) {
  const base = client.OnBoardUserAttributes;
  const sample = import.meta.env.DEV && import.meta.env.MODE === "local-preview" ? base?.previewRisk : undefined;
  const weeklyPair = last && (number(last.Waist) || number(last.BodyHip));
  const fallback = last ? [
    !number(last.Weight) && number(base?.weight) && "weight",
    !weeklyPair && number(base?.waist) && "waist",
    !weeklyPair && number(base?.hip) && "hips",
  ].filter(Boolean) : [];
  const sex = base?.gender?.trim().toLowerCase() ?? "";
  const activity = base?.activityLevel ?? "";
  const initial = {
    age: number(ageFromDob(base?.dob ?? client.DateOfBirth) ?? base?.age),
    height: number(base?.height || last?.Height),
    weight: number(last?.Weight) || number(base?.weight),
    waist: weeklyPair ? number(last?.Waist) : number(base?.waist),
    hip: weeklyPair ? number(last?.BodyHip) : number(base?.hip),
    sex: ["female","male"].includes(sex) ? sex : "",
    activity: Object.keys(ACTIVITY_LEVELS).includes(activity) ? activity : "",
    prior: sample?.prior ?? "", treated: sample?.treated ?? "", smoking: sample?.smoking ?? "",
    diabetes: sample?.diabetes ?? "", sbp: sample?.sbp ?? "",
  };
  return { initial, fallback, sample };
}

function HealthSnapshot({ client, records, last, view }: HealthData & { last?: IBodyMeasurement; view?:View }) {
  const { initial, fallback, sample } = initialMeasurements(client, last);
  const [values, set] = useState(initial);
  const [confirmed, confirm] = useState(false);
  const change = (key: keyof typeof initial, value: string) => {
    confirm(false);
    set(old => ({ ...old, [key]: value }));
  };
  const age = Number(values.age);
  const { bmi, category, bmr, whr, whtr } = bodyMetrics(age, values.sex, Number(values.weight),
    Number(values.height), Number(values.waist), Number(values.hip));
  const screening = waistHipStatus(whr, values.sex);
  const tdee = values.activity ? tdeeFromBmr(bmr, values.activity) : null;
  const risk = tenYearRisk({ ...values, age, bmi, sbp: Number(values.sbp) });
  const preview = Object.keys(initial).some(key =>
    values[key as keyof typeof initial] !== initial[key as keyof typeof initial]);
  const source = last ? "Weekly weight, waist and hips · Registration age, height, sex and activity" : "Registration measurements";
  const history = records.filter(r => Number(r.Weight) > 0).slice(-8);
  const weights = history.map(r => Number(r.Weight));
  const low = Math.min(...weights), high = Math.max(...weights);
  const eligible = age >= 30 && age <= 74 && Number.isInteger(age);
  return <div className="health-stack">
    {(!view || preview) && <div className="flex items-center justify-between gap-2 text-xs">
      <span>{source}{preview && " · Preview edited"}</span>
      <button className="shrink-0 font-semibold underline" onClick={() => { set(initial); confirm(false); }}>Reset preview</button>
    </div>}
    {!!fallback.length && <p>Missing from this week. Using registration values for {fallback.join(", ")}.</p>}
    <details className="health-box" open={!initial.sex || !initial.weight || !initial.age || !initial.height}>
      <summary><SlidersHorizontal size={17}/> Measurement inputs <ChevronDown className="ml-auto" size={16}/></summary>
      {view && <p>{source}</p>}
      <p>Confirm current measurements and the sex used by the equations. Changes stay on this screen only. Use adult values (20+).</p>
      <div className="health-inputs">
        {(Object.keys(inputs) as (keyof typeof inputs)[]).map(key =>
          <label key={key}>{inputs[key]}<input type="number" step={key === "age" ? 1 : "any"} min="0"
            value={values[key]} placeholder="Missing" onChange={e => change(key, e.target.value)}/></label>)}
        <label>Sex for model<select value={values.sex} onChange={e => change("sex", e.target.value)}>
          <option value="">Select</option><option value="female">Female</option><option value="male">Male</option>
        </select></label>
      </div>
    </details>

    {(!view || view==="Energy") && <section className="health-energy">
      <h2><Flame size={19}/> Daily energy estimates</h2>
      <div className="health-pair">
        <div><span>BMR · Resting</span><strong>{fmt(bmr)}</strong> kcal/day</div>
        <div><span>TDEE · Total</span><strong>{fmt(tdee)}</strong> kcal/day</div>
      </div>
      {bmr && tdee ? <>
        <div className="health-track"><i style={{width: 100*bmr/tdee + "%"}}/></div>
        <div className="flex justify-between text-xs"><span>Resting · {Math.round(100*bmr/tdee)}%</span><span>Above rest · {fmt(tdee-bmr)} kcal</span></div>
      </> : <p>{!bmr ? "Check age, sex, height and weight above." : "Choose an activity level to estimate total energy."}</p>}
      <label>Activity level<select value={values.activity} onChange={e => change("activity", e.target.value)}>
        <option value="">Choose activity</option>
        {Object.entries(ACTIVITY_LEVELS).map(([key, item]) => <option key={key} value={key}>{item.label} · ×{item.multiplier}</option>)}
      </select></label>
      <p><b>BMR (basal metabolic rate)</b> estimates the calories your body uses at rest for functions such as breathing. It excludes exercise and everyday movement.</p>
      <p><b>TDEE (total daily energy expenditure)</b> estimates your daily calorie use including activity. It multiplies the Mifflin–St Jeor resting estimate by your selected activity factor.</p>
    </section>}

    {(!view || view==="Body") && <div className="health-cards">
      <section className="health-box">
        <h2><Scale size={18}/> Body mass index</h2>
        {view && <p>BMI compares weight with height. The marker shows your BMI. The green band runs from 18.5 to just under 25 for adults aged 20 and over.</p>}
        <strong>{bmi?.toFixed(1) ?? "—"}</strong> kg/m²
        {bmi !== null ? <>
          <MetricScale value={bmi}/>
          <div className="relative h-4 text-xs"><span>10</span>
            {[18.5, 25, 30].map(t => <span key={t} className="absolute -translate-x-1/2" style={{left: (t-10)/30*100+"%"}}>{t}</span>)}
            <span className="float-right">40+</span>
          </div>
          <p>{category} · CDC adult screening category. BMI does not distinguish muscle from fat.</p>
        </> : <p>Check adult age, weight and height.</p>}
      </section>
      <section className="health-box">
        <h2><Ruler size={18}/> Waist ratios</h2>
        {view && <p>Divide waist circumference by hip circumference to get the waist-to-hip ratio. The marker shows your reading. The red band indicates elevated risk.</p>}
        <div className="health-pair">
          <div><span>Waist / hip</span><strong>{screening.display}</strong></div>
          <div><span>Waist / height</span><strong>{whtr?.toFixed(2) ?? "—"}</strong></div>
        </div>
        {whr !== null && <>
          <MetricScale value={whr} screening={screening}/>
          <p>Waist to hip · {screening.status}. {screening.threshold
            ? <>Ratios above {screening.threshold.toFixed(2)} indicate elevated risk for {values.sex === "male" ? "men" : "women"}. This is a screening measure, not a diagnosis.</>
            : "Select sex in Measurement inputs to see the threshold."}</p>
        </>}
        <p>{whtr ? "Waist measures " + Math.round(whtr*100) + "% of height." : "Enter waist and height in cm."} {!whr && "Check waist and hip measurements."}</p>
      </section>
    </div>}

    {(!view || view==="Heart") && <section className="health-box">
      <h2><HeartPulse size={20}/> 10-year cardiovascular risk</h2>
      {sample && <p className="rounded-xl bg-[var(--soft)] p-3 font-semibold">Local demo · The blood pressure and four answers are fictional test inputs. They stay the same when switching weeks.</p>}
      <p>Framingham BMI model for adults aged 30–74 without prior cardiovascular disease. Includes heart attack, stroke and heart failure. Accuracy varies across populations.</p>
      {!eligible || !bmi || !values.sex ? <p role="status">{!eligible ? "Requires a confirmed age of 30–74." : "Complete sex, weight and height above to continue."}</p> :
        <>
          <div className="health-inputs clinical">
            {(Object.keys(questions) as (keyof typeof questions)[]).map(key =>
              <label key={key}>{questions[key]}<select value={values[key]} onChange={e => change(key,e.target.value)}>
                <option value="">Unknown</option><option value="no">No</option><option value="yes">Yes</option>
              </select></label>)}
            <label>Systolic BP (mmHg)<input type="number" placeholder="Measured value" value={values.sbp}
              onChange={e => change("sbp",e.target.value)}/></label>
          </div>
          <div className="health-result" aria-live="polite">
            {risk !== null && confirmed ? <>
              <div className="health-ring" style={{background: "conic-gradient(#087766 " + risk + "%, var(--line) 0)"}}>
                <b>{risk < .1 ? "<0.1" : risk > 99.9 ? ">99.9" : risk.toFixed(1)}%</b>
              </div>
              <div><b>Estimated 10-year risk</b><p>Chance of a first cardiovascular event in the next 10 years, based on the confirmed inputs.</p></div>
            </> : risk !== null ? <div className="w-full">
                <div className="mb-2">Review · {age} years · {values.sex} · BMI {bmi.toFixed(1)} · {values.sbp} mmHg</div>
                <button onClick={() => confirm(true)}>Confirm inputs & estimate risk</button>
              </div> :
              <span>{values.prior === "yes" ? "This model excludes clients with previous cardiovascular disease." :
                bmi < 10 || bmi > 80 ? "BMI outside this tool’s input range." :
                values.sbp && (Number(values.sbp) < 70 || Number(values.sbp) > 250 || !Number.isInteger(Number(values.sbp))) ?
                "Check the systolic reading. This tool accepts whole values from 70 to 250 mmHg." :
                "Confirm all four answers and enter a measured systolic pressure. Unknown answers are never assumed."}</span>}
          </div>
        </>}
      <p>For discussion with a qualified clinician. Do not use this estimate for diagnosis, treatment decisions or exercise clearance.</p>
    </section>}

    {!view && history.length > 1 && <section className="health-box">
      <h2><Activity size={18}/> Weight history · kg</h2>
      <div className="health-bars">{history.map((row,i) => <div key={row.DateRange}>
        <b>{weights[i]}</b><i style={{height: 12 + 54*(weights[i]-low)/(high-low || 1)}}/>
        <span>{moment(row.DateRange, "DD-MM-YYYY").format("D MMM")}</span>
      </div>)}</div>
      <p>Latest {history.length} weekly entries. Bar heights show relative change within this range.</p>
    </section>}
    <div className="flex flex-wrap gap-3 text-xs pb-5">Methods
      {Object.entries(healthSources).map(([key,url],i) =>
        <a key={key} href={url} target="_blank" rel="noreferrer" className="underline">{["Mifflin–St Jeor","CDC BMI","Framingham","NICE"][i]}</a>)}
    </div>
  </div>;
}

function WeightTrend({ weights }: { weights: number[] }) {
  if (weights.length < 2) return <small>Trend after 2 weekly weights</small>;
  const low = Math.min(...weights), high = Math.max(...weights);
  const points = weights.map((weight, i) => ({
    x: 5 + 110 * i / (weights.length - 1),
    y: 22 - (weight - (high + low) / 2) * 30 / Math.max(1, high - low),
  }));
  const line = points.map(p => p.x + "," + p.y).join(" ");
  return <svg viewBox="0 0 120 44" role="img" aria-label={"Last " + weights.length + " weekly weights in kg: " + weights.join(", ")}>
    <polygon points={"5,42 " + line + " 115,42"} fill="currentColor" opacity=".1"/>
    <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/>
    {points.map((p,i) => <circle key={i} cx={p.x} cy={p.y} r={i===points.length-1 ? 4 : 2.2} fill="currentColor"/>)}
  </svg>;
}

export function HomeHealthPanel({ client, records }: HealthData) {
  const latest = records.at(-1);
  const { initial: v } = initialMeasurements(client, latest);
  const entries = records.filter(r=>Number.isFinite(Number(r.Weight)) && Number(r.Weight)>0);
  const weights = entries.map(r=>Number(r.Weight));
  const trend = weights.slice(-8);
  const dates = entries.slice(-8).map(r=>moment(r.DateRange,"DD-MM-YYYY").format("D MMM"));
  const change = trend.length > 1 ? Number((trend[trend.length-1]-trend[0]).toFixed(2)) : null;
  const start = Number(client.OnBoardUserAttributes?.weight) || weights[0];
  const current = weights.at(-1) ?? start;
  const { bmi, category, bmr, whr } = bodyMetrics(Number(v.age), v.sex, current, Number(v.height), Number(v.waist), Number(v.hip));
  const tdee = v.activity ? tdeeFromBmr(bmr, v.activity) : null;
  const screening = waistHipStatus(whr, v.sex);
  return <Dialog>
    <details className="home-health-toggle">
      <summary className="flex items-center gap-2 font-bold text-base">
        <HeartPulse size={20}/> My health
        <span className="ml-auto flex items-center gap-1 text-xs font-semibold">
          <span className="health-expand">Expand</span>
          <span className="health-collapse">Collapse</span>
          <ChevronDown size={16}/>
        </span>
      </summary>
      <div className="home-health-content">
        <span className="home-weight">
          <span>Starting<strong>{start ? start + " kg" : "—"}</strong></span>
          <span>Current<strong>{current ? current + " kg" : "—"}</strong></span>
          <span>
            <span className="reading-label">{change===null ? "Trend" : change===0 ? "No change" : (change>0?"+":"")+change+" kg"}
            </span>
            <WeightTrend weights={trend}/>
            {change!==null && <span className="flex justify-between text-[10px]"><span>{dates[0]}</span><span>{dates.at(-1)}</span></span>}
          </span>
        </span>
        <span className="home-health-stats">
          {[["BMI", bmi?.toFixed(1) ?? "—",category || "kg/m²"], ["Waist to hip", screening.display, screening.status],
            ["BMR", fmt(bmr),"kcal/day"], ["TDEE", fmt(tdee),"kcal/day"]].map(([label, value, unit]) =>
            <span key={label} data-metric={label} data-category={label === "BMI" ? category : label === "Waist to hip" ? screening.status : undefined}>
              <span className="reading-label">{label}</span>
              <strong>{value}</strong>
              {label === "BMI" && bmi !== null && <><MetricScale value={bmi}/><small className="block">18.5 – &lt;25</small></>}
              {label === "Waist to hip" && whr !== null && <><MetricScale value={whr} screening={screening}/>
                {screening.threshold && <small className="block">Limit {screening.threshold.toFixed(2)}</small>}</>}
              <small>{unit}</small>
            </span>)}
        </span>
        {(!bmr || !tdee || !bmi) && <span className="block mt-2 text-xs">Review missing measurements in details</span>}
        <DialogTrigger className="ml-auto flex items-center gap-1 pt-3 text-sm font-semibold">
          View details <ChevronRight size={16}/>
        </DialogTrigger>
      </div>
    </details>
    <DialogContent className="home-health-dialog w-[94vw] max-w-3xl rounded-2xl p-0 gap-0">
      <div className="p-4 pr-12 border-b">
        <DialogTitle className="flex items-center gap-2"><HeartPulse size={21} className="text-[var(--accent)]"/>My health</DialogTitle>
        <DialogDescription className="sr-only">Review your measurements, energy estimates and trends.</DialogDescription>
      </div>
      <div className="overflow-y-auto overscroll-contain p-3 sm:p-5" tabIndex={0}>
        <HealthPanel client={client} records={records} student />
      </div>
    </DialogContent>
  </Dialog>;
}
