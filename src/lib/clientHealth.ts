export function waistHipStatus(ratio: number | null, sex: string) {
  const threshold = sex === "male" ? 0.90 : sex === "female" ? 0.85 : null;
  const status = ratio === null ? "Unavailable" : threshold === null ? "Unclassified"
    : ratio > threshold ? "Elevated risk" : ratio === threshold ? "At threshold" : "Below threshold";
  // Avoid displaying an elevated value as equal to the cutoff after rounding.
  const display = ratio === null ? "—" : threshold !== null && ratio !== threshold &&
    Number(ratio.toFixed(2)) === threshold
    ? (ratio > threshold ? ">" : "<") + threshold.toFixed(2) : ratio.toFixed(2);
  return { threshold, status, display };
}

export const healthSources = {
  energy: "https://pubmed.ncbi.nlm.nih.gov/2305711/",
  bmi: "https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html",
  risk: "https://www.framinghamheartstudy.org/fhs-for-researchers/fhs-risk-functions/cardiovascular-disease-10-year-risk/",
  waist: "https://www.nice.org.uk/guidance/ng246/chapter/Identifying-and-assessing-overweight-obesity-and-central-adiposity",
};

export function bodyMetrics(age: number, sex: string, weight: number, height: number, waist: number, hip: number) {
  const valid = (value: number, low: number, high: number) =>
    Number.isFinite(value) && value >= low && value <= high;
  const adult = Number.isInteger(age) && valid(age, 20, 120);
  const size = valid(weight, 20, 500) && valid(height, 80, 250);
  const bmi = adult && size ? weight / ((height / 100) ** 2) : null;
  const category = bmi === null ? "" : bmi < 18.5 ? "Underweight" : bmi < 25 ? "Healthy weight" :
    bmi < 30 ? "Overweight" : "Obesity";
  const offset = sex === "female" ? -161 : sex === "male" ? 5 : null;
  const rest = adult && size && offset !== null ? Math.round(10 * weight + 6.25 * height - 5 * age + offset) : null;
  const hasWaist = adult && valid(waist, 30, 300);
  return {
    bmi, category, bmr: rest && rest > 0 ? rest : null,
    whr: hasWaist && valid(hip, 30, 300) ? waist / hip : null,
    whtr: hasWaist && valid(height, 80, 250) ? waist / height : null,
  };
}

export interface RiskInputs {
  age: number; sex: string; bmi: number | null; sbp: number;
  treated: string; smoking: string; diabetes: string; prior: string;
}

// D'Agostino et al. (2008), general CVD, simple office-based model.
// Natural logs and unrounded BMI. Coefficients and baseline survival are
// paired by sex in the non-laboratory table at healthSources.risk.
export function tenYearRisk({ age, sex, bmi, sbp, treated, smoking, diabetes, prior }: RiskInputs) {
  if (!Number.isInteger(age) || age < 30 || age > 74 || prior !== "no" ||
      !["female", "male"].includes(sex) || !bmi || bmi < 10 || bmi > 80 ||
      !Number.isInteger(sbp) || sbp < 70 || sbp > 250 ||
      ![treated, smoking, diabetes].every(v => v === "yes" || v === "no")) return null;
  const female = sex === "female";
  const bp = treated === "yes";
  const score = Math.log(age) * (female ? 2.72107 : 3.11296)
    + Math.log(bmi) * (female ? 0.51125 : 0.79277)
    + Math.log(sbp) * (female ? (bp ? 2.88267 : 2.81291) : (bp ? 1.92672 : 1.85508))
    + (smoking === "yes" ? (female ? 0.61868 : 0.70953) : 0)
    + (diabetes === "yes" ? (female ? 0.77763 : 0.53160) : 0);
  const baseline = female ? 0.94833 : 0.88431;
  return 100 * (1 - baseline ** Math.exp(score - (female ? 26.0145 : 23.9388)));
}
