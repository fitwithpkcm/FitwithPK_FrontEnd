import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogTitle } from "../../components/ui/dialog";
import { guestPages } from "../../lib/guest";
import { httpCall } from "../../services/HttpService";

type Guest = { id?: number; username: string; features: string[] };
const blank: Guest = { username: "", features: ["all"] };
const request = (data: object) => httpCall({method:"post",url:"/user/guests",data});

export function GuestManager({onSaved}:{onSaved:()=>void}) {
  const [open,setOpen] = useState(false);
  const [guest,setGuest] = useState(blank);
  const [password,setPassword] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const guests = useQuery<Guest[]>({
    queryKey:["managed-guests"],
    queryFn:async ()=>(await request({action:"list"})).data,
    enabled:open, retry:false, gcTime:0
  });
  function select(value: Guest) {
    setGuest(value);
    setPassword("");
    setMessage("");
  }
  return <Dialog open={open} onOpenChange={value=>{
    if (!busy) { select(blank); setOpen(value); }
  }}>
    <button className="rs-add" onClick={()=>{ select(blank); setOpen(true); }}>Guest access</button>
    <DialogContent className="max-h-[90vh] overflow-y-auto">
      <DialogTitle>Guest access</DialogTitle>
      {guests.isError ? <p role="alert">Couldn’t load guests. <button onClick={()=>guests.refetch()}>Retry</button></p> :
      <form onSubmit={async e=>{
        e.preventDefault();
        setBusy(true);
        setMessage("");
        try {
          await request({...guest,password,action:"save"});
          select(blank);
          setMessage(guest.id ? "Access updated. The guest must sign in again." : "Guest created.");
          await guests.refetch();
          onSaved();
        } catch(error) {
          setMessage((error as {response?:{data?:{message?:string}}}).response?.data?.message || "Couldn’t save guest access.");
        } finally { setBusy(false); }
      }}>
        <fieldset disabled={busy || guests.isLoading} className="grid gap-4 text-sm">
          <label>Guest account
            <select className="block mt-1 w-full border rounded-lg bg-background p-3" value={guest.id ?? ""}
              onChange={e=>select(guests.data?.find(g=>g.id===Number(e.target.value)) ?? blank)}>
              <option value="">Create new guest</option>
              {guests.data?.map(g=><option key={g.id} value={g.id}>{g.username}{g.features.length ? "" : " (suspended)"}</option>)}
            </select>
          </label>
          <label>Username
            <input required autoComplete="off" pattern="[A-Za-z0-9._\-]{3,32}" title="3–32 letters, numbers, dots, underscores or hyphens"
              className="block mt-1 w-full border rounded-lg bg-background p-3" value={guest.username}
              onChange={e=>setGuest({...guest, username:e.target.value})}/>
          </label>
          <label>{guest.id ? "New password (leave blank to keep current)" : "Password"}
            <input required={!guest.id} type="password" autoComplete="new-password" minLength={8} maxLength={72}
              placeholder="At least 8 characters" className="block mt-1 w-full border rounded-lg bg-background p-3"
              value={password} onChange={e=>setPassword(e.target.value)}/>
          </label>
          <fieldset>
            <legend className="font-semibold mb-2">Allowed features</legend>
            <label className="flex items-center gap-2 mb-2">
              <input type="checkbox" checked={guest.features.includes("all")}
                onChange={e=>setGuest({...guest,features:e.target.checked ? ["all"] : []})}/>
              All client features
            </label>
            <p className="text-muted-foreground mb-2">Guests skip the intake form and sign in with their username and password.</p>
            {!guest.features.includes("all") && <div className="grid grid-cols-2 gap-2">
              {guestPages.map(({key,label})=><label key={key} className="border rounded-lg flex gap-2 p-3">
                <input type="checkbox" checked={guest.features.includes(key)} onChange={e=>setGuest({...guest,
                  features:e.target.checked ? [...guest.features,key] : guest.features.filter(f=>f!==key)
                })}/>{label}
              </label>)}
            </div>}
          </fieldset>
          <button disabled={!guest.id && !guest.features.length} className="rounded-lg p-3 bg-primary text-primary-foreground disabled:opacity-50">
            {busy ? "Saving…" : !guest.id ? "Create guest" : guest.features.length ? "Save changes" : "Suspend access"}
          </button>
        </fieldset>
      </form>}
      {message && <p role="status" className="text-sm">{message}</p>}
    </DialogContent>
  </Dialog>;
}
