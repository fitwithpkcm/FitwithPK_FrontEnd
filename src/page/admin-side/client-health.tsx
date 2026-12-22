import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "../../hooks/use-auth";
import { BASE_URL } from "../../common/Constant";
import { RENDER_URL } from "../../common/Urls";
import { setBaseUrl } from "../../services/HttpService";
import { getLoggedUserDetails } from "../../services/ProfileService";
import { getWeeklyUpdate } from "../../services/UpdateServices";
import { getUserListForACoach } from "../../services/AdminServices";
import { chronologicalMeasurements } from "../../lib/coachMeasurements";
import { HealthPanel } from "../../components/health/HealthPanel";
import "../routine.css";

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
      <button aria-label="Back" className="rounded-xl bg-white/10 p-2" onClick={() => id ? navigate(-1) : navigate(RENDER_URL.ADMIN_CLIENT_MANAGEMENT)}><ArrowLeft size={20}/></button>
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
