import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Activity, ArrowLeft, ChevronDown, Flame, HeartPulse, Ruler, SlidersHorizontal, Scale } from "lucide-react";
import moment from "moment";
import { useAuth } from "../../hooks/use-auth";
import { BASE_URL } from "../../common/Constant";
import { RENDER_URL } from "../../common/Urls";
import { setBaseUrl } from "../../services/HttpService";
import { getLoggedUserDetails } from "../../services/ProfileService";
import { getWeeklyUpdate } from "../../services/UpdateServices";
import { getUserListForACoach } from "../../services/AdminServices";
import type { IUser } from "../../interface/models/User";
import type { IBodyMeasurement } from "../../interface/IBodyMeasurement";
import { chronologicalMeasurements } from "../../lib/coachMeasurements";
import { ACTIVITY_LEVELS, tdeeFromBmr } from "../../lib/nutrition";
import { ageFromDob } from "../../lib/utils";
import { bodyMetrics, healthSources, tenYearRisk } from "../../lib/clientHealth";
import "../routine.css";
import "./client-health.css";

export default function ClientHealth() {
  const { user, isLoading } = useAuth();
  const id = Number(useLocation().state?.selectedUserID);
  const navigate = useNavigate();
  const coach = Number(user?.info.IsAdmin) === 1;
  const query = useQuery({
    queryKey: ["coach-health", user?.info.IdUser, id],
    enabled: coach && !!id,
    retry: false,
    queryFn: async () => {
      setBaseUrl(BASE_URL);
      const roster = (await getUserListForACoach(null)).data.data;
      if (!Array.isArray(roster) || !roster.some(r => Number(r.IdUser) === id)) throw Error("Client unavailable");
      const [profile, weeks] = await Promise.all([getLoggedUserDetails({ IdUser: id }), getWeeklyUpdate({ IdUser: id })]);
      const client = profile.data.data?.[0];
      if (!client || Number(client.IdUser) !== id || !Array.isArray(weeks.data.data)) throw Error("Data unavailable");
      return { client, records: chronologicalMeasurements(weeks.data.data) };
    },
  });
  const result = coach && id ? query.data : undefined;
  return <div className="rt-page health-view">
    <header className="rt-head"><div className="rt-wrap flex items-center gap-3">
      <button aria-label="Back to clients" className="rounded-xl bg-white/10 p-2" onClick={() => navigate(RENDER_URL.ADMIN_CLIENT_MANAGEMENT)}><ArrowLeft size={20}/></button>
      <div><small>Coach · Health overview</small>
        <h1>{result ? [result.client.FirstName, result.client.LastName].join(" ") : "Client measurements"}</h1>
      </div>
    </div></header>
    <main><div className="rt-wrap">
      {isLoading || query.isLoading ? <p>Loading measurements…</p> :
        !coach || !id ? <p>Choose a client from your coach account.</p> :
        !result ? <button className="rt-card" onClick={() => query.refetch()}>Unable to load this client. Retry</button> :
        <HealthPanel key={id} {...result}/>}
    </div></main>
  </div>;
}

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

export function HealthPanel({ client, records }: HealthData) {
  const [selected, select] = useState("latest");
  const last = selected === "latest" ? records.at(-1) : records.find(r => r.DateRange === selected);
  const title = (record: IBodyMeasurement) => moment(record.DateRange, "DD-MM-YYYY").format("D MMM YYYY");
  return <div className="health-stack">
    <label>Measurement source
      <select value={selected} onChange={event => select(event.target.value)}>
        {records.length > 0 && <option value="latest">Latest weekly update · {title(records[records.length - 1])}</option>}
        {records.slice(0, -1).reverse().map(record =>
          <option key={record.DateRange} value={record.DateRange}>Weekly update · {title(record)}</option>)}
        <option value="registration">Registration</option>
      </select>
    </label>
    <HealthSnapshot key={JSON.stringify([client.IdUser, last, client.OnBoardUserAttributes])}
      client={client} records={records} last={last} />
  </div>;
}

function HealthSnapshot({ client, records, last }: HealthData & { last?: IBodyMeasurement }) {
  const base = client.OnBoardUserAttributes;
  const sample = import.meta.env.DEV && import.meta.env.MODE === "local-preview" ? base?.previewRisk : undefined;
  const fallback = last ? [
    !number(last.Weight) && number(base?.weight) && "weight",
    !number(last.Waist) && number(base?.waist) && "waist",
    !number(last.BodyHip) && number(base?.hip) && "hips",
  ].filter(Boolean) : [];
  const sex = base?.gender?.toLowerCase() ?? "";
  const activity = base?.activityLevel ?? "";
  const initial = {
    age: number(ageFromDob(base?.dob ?? client.DateOfBirth) ?? base?.age),
    height: number(base?.height || last?.Height),
    weight: number(last?.Weight) || number(base?.weight),
    waist: number(last?.Waist) || number(base?.waist),
    hip: number(last?.BodyHip) || number(base?.hip),
    sex: ["female","male"].includes(sex) ? sex : "",
    activity: Object.keys(ACTIVITY_LEVELS).includes(activity) ? activity : "",
    prior: sample?.prior ?? "", treated: sample?.treated ?? "", smoking: sample?.smoking ?? "",
    diabetes: sample?.diabetes ?? "", sbp: sample?.sbp ?? "",
  };
  const [values, set] = useState(initial);
  const [confirmed, confirm] = useState(false);
  const change = (key: keyof typeof initial, value: string) => {
    confirm(false);
    set(old => ({ ...old, [key]: value }));
  };
  const age = Number(values.age);
  const { bmi, category, bmr, whr, whtr } = bodyMetrics(age, values.sex, Number(values.weight),
    Number(values.height), Number(values.waist), Number(values.hip));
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
    <div className="flex items-center justify-between gap-2 text-xs">
      <span>{source}{preview && " · Preview edited"}</span>
      <button className="shrink-0 font-semibold underline" onClick={() => { set(initial); confirm(false); }}>Reset preview</button>
    </div>
    {!!fallback.length && <p>Missing from this week. Using registration values for {fallback.join(", ")}.</p>}
    <details className="health-box" open={!initial.sex || !initial.weight || !initial.age || !initial.height}>
      <summary><SlidersHorizontal size={17}/> Measurement inputs <ChevronDown className="ml-auto" size={16}/></summary>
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

    <section className="health-energy">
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
      <p>Mifflin–St Jeor resting estimate × activity factor gives TDEE. Use these estimates for reference only.</p>
    </section>

    <div className="health-cards">
      <section className="health-box">
        <h2><Scale size={18}/> Body mass index</h2>
        <strong>{bmi?.toFixed(1) ?? "—"}</strong> kg/m²
        {bmi !== null ? <>
          <div className="health-scale"><i style={{left: Math.min(100, Math.max(0, (bmi-10)/30*100))+"%"}}/></div>
          <div className="relative h-4 text-xs"><span>10</span>
            {[18.5, 25, 30].map(t => <span key={t} className="absolute -translate-x-1/2" style={{left: (t-10)/30*100+"%"}}>{t}</span>)}
            <span className="float-right">40+</span>
          </div>
          <p>{category} · CDC adult screening category. BMI does not distinguish muscle from fat.</p>
        </> : <p>Check adult age, weight and height.</p>}
      </section>
      <section className="health-box">
        <h2><Ruler size={18}/> Waist ratios</h2>
        <div className="health-pair">
          <div><span>Waist / hip</span><strong>{whr?.toFixed(2) ?? "—"}</strong></div>
          <div><span>Waist / height</span><strong>{whtr?.toFixed(2) ?? "—"}</strong></div>
        </div>
        {whtr && <div className="health-track"><i style={{width: Math.min(100,whtr*100)+"%"}}/></div>}
        <p>{whtr ? "Waist measures " + Math.round(whtr*100) + "% of height." : "Enter waist and height in cm."} {!whr && "Check waist and hip measurements."}</p>
      </section>
    </div>

    <section className="health-box">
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
    </section>

    {history.length > 1 && <section className="health-box">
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
