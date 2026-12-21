import React from "react";
import { useQuery } from "@tanstack/react-query";
import type { IUser } from "../../interface/models/User";
import { getWeeklyUpdate } from "../../services/UpdateServices";
import { chronologicalMeasurements } from "../../lib/coachMeasurements";
import { HomeHealthPanel } from "./HealthPanel";

export function HomeHealth({ userId, profile, profileLoading, retryProfile }: {
  profileLoading: boolean;
  userId: number;
  profile?: Partial<IUser> | null;
  retryProfile: () => void;
}) {
  const weekly = useQuery({
    queryKey: ["weekly-updates", userId, "history"],
    queryFn: async () => {
      const res = await getWeeklyUpdate({ limited: false });
      if (!res.data.success || !Array.isArray(res.data.data)) throw Error("Weekly history unavailable");
      return res.data.data;
    },
    select: chronologicalMeasurements,
  });
  const ownProfile = profile && Number(profile.IdUser) === Number(userId);
  return <section aria-labelledby="my-health-title" className="home-health">
    <div className="pk-section"><h2 id="my-health-title">My health</h2></div>
    {weekly.isLoading || profileLoading ? <p>Loading measurements…</p> :
      !ownProfile || !weekly.data || weekly.isError ?
        <button className="rounded-xl border p-3" onClick={() => { retryProfile(); weekly.refetch(); }}>
          Unable to load your health overview. Retry
        </button> :
        <HomeHealthPanel client={profile} records={weekly.data.filter(r => r.IdUser == null || Number(r.IdUser) === Number(userId))} />}
  </section>;
}
