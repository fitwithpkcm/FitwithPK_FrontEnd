import type { IUser } from "../interface/models/User";

// Older API responses can contain stringified profile fields.
function attributes<T extends object>(value?: T): Partial<T> {
  if (typeof value === "string") {
    try { return JSON.parse(value) ?? {}; } catch { return {}; }
  }
  return value ?? {};
}

export function clientMeasurements(client: Partial<IUser>) {
  const intake = attributes(client.OnBoardUserAttributes);
  const registration = attributes(client.MainBodyAttributes);
  const positive = (n?: number) => Number.isFinite(Number(n)) && Number(n)>0 ? Number(n) : undefined;
  return {
    ...intake,
    weight: positive(intake.weight) ?? positive(registration.weight),
    height: positive(intake.height) ?? positive(registration.height),
  };
}
