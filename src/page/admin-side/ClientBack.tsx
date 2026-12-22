import React from "react";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

// Only show this control on a client shortcut, not a standalone planner.
export function ClientBack({ guard }: {guard?: (leave:()=>void)=>void}) {
  const navigate = useNavigate();
  const origin = window.history.state?.usr?.clientOrigin;
  if (!origin) return null;
  const leave = () => navigate(-1);
  return <button type="button" aria-label={"Back to " + origin} title={"Back to " + origin}
    onClick={()=>guard ? guard(leave) : leave()}><ArrowLeft size={18}/></button>;
}
