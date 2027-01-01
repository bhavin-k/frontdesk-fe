"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, FileSearch, X } from "lucide-react";
import { toast } from "sonner";
import { useBusiness } from "@/features/dashboard/business-context";
import { useResource } from "@/features/dashboard/ui";
import { api, displayTime } from "@/features/recruitment/api";
import { Button } from "@/components/ui/button";
import { workspacePath } from "@/features/bulk-intake/workspace";

type Alert = { id:string; label:string; application_id?:string; revision_id?:string; path?:string; created_at:string;
  action?:"confirm_withdrawal"|"confirm_opt_out"|null; resolution?:string|null; mailbox_id?:string|null; voice_provider?:string|null };
type Contact = { phone:string; id:string; name:string; email:string; phone_e164:string|null; pending_phone:string|null; status:string;
  application_id:string; resume_revision_id:string; title:string };
type Inbox = { alerts:Alert[]; reviews:Contact[] };
const reviewPath = "/dashboard/miscellaneous";
const linkFor = (item:Alert) => item.voice_provider ? "/dashboard/settings/voice" : item.mailbox_id ? "/dashboard/settings/integrations" : item.revision_id ? workspacePath+"/cvs/"+item.revision_id : item.action || item.label.startsWith("Shared phone") ? reviewPath :
  item.application_id ? "/dashboard/pipeline/"+item.application_id : "/dashboard/pipeline";

export function Notifications() {
  const {base,userId,business}=useBusiness();
  const [open,setOpen]=useState(false);
  const [history,setHistory]=useState<Alert[]>([]);
  const seen=useRef<Set<string> | null>(null);
  const [unreadActivity,setUnreadActivity]=useState(false);
  const {data,error}=useResource<Inbox>("/ats/inbox",{poll:15000,enabled:business?.role!=="viewer"});
  const key="frontdesk:"+userId+":"+base;
  useEffect(()=>{
    seen.current=null;
    setUnreadActivity(false);
    function read(){
      try {
        const items:Alert[]=JSON.parse(localStorage.getItem(key)||"[]");
        return Array.isArray(items)?items.filter(item=>item?.path?.startsWith("/dashboard/")):[];
      }
      catch { return []; }
    }
    function receive(event:Event){
      const detail=(event as CustomEvent).detail;
      if(detail.base!==base)return;
      const item={id:crypto.randomUUID(),created_at:new Date().toISOString(),label:detail.label,path:detail.path};
      const next=[item,...read()].slice(0,100);
      setHistory(next);
      try {localStorage.setItem(key,JSON.stringify(next));}
      catch {toast.warning("Browser storage unavailable. Activity is visible until refresh.");}
      if(!detail.ok)toast.error(item.label);
      else if(!detail.hasOwnToast)toast.success(item.label,{position:"bottom-right"});
    }
    setHistory(read());
    function escape(event:KeyboardEvent){if(event.key==="Escape")setOpen(false);}
    window.addEventListener("keydown",escape);
    window.addEventListener("hr-feedback",receive);
    return ()=>{
      window.removeEventListener("hr-feedback",receive);
      window.removeEventListener("keydown",escape);
    };
  },[key,base]);
  useEffect(()=>{
    if(!data) return;
    const recent=data.alerts;
    const previous=seen.current;
    seen.current=new Set(recent.map(item=>item.id));
    if(!previous) return;
    const incoming=recent.filter(item=>!previous.has(item.id));
    if(incoming.length && !open) setUnreadActivity(true);
    for(const item of incoming.reverse()){
      toast.info(item.label,{
        id:item.id,
        position:"bottom-right",
        action:{label:"Review",onClick:()=>location.assign(linkFor(item))},
      });
    }
  },[data,open]);
  if (!base || business?.role==="viewer") return null;
  const items=[...(data?.alerts??[]),...history].sort((a,b)=>b.created_at.localeCompare(a.created_at));
  return <div className="relative">
    <Button variant="outline" size="icon" aria-label="Notifications" aria-expanded={open} onClick={()=>{setOpen(!open);setUnreadActivity(false);}}>
      <Bell size={17}/>{(unreadActivity || !!data?.reviews.length) && <span className="absolute right-1 top-1 size-2 rounded-full bg-amber-500"/>}
    </Button>
    {open && <section aria-label="Recent activity" className="absolute right-0 top-12 z-50 max-h-[70vh] w-80 overflow-y-auto rounded-xl border bg-popover p-3 shadow-xl">
      <div className="flex items-center justify-between p-2"><strong>Notifications</strong><button aria-label="Close notifications" onClick={()=>setOpen(false)}><X size={16}/></button></div>
      <Link href={reviewPath} onClick={()=>setOpen(false)} className="flex items-center gap-2 rounded-lg bg-muted p-3 text-sm font-medium"><FileSearch size={16}/>Review shared numbers</Link>
      {error && <p role="alert">Team alerts unavailable.</p>}
      {!items.length && <p className="p-3 text-sm text-muted-foreground">You’re caught up.</p>}
      {items.map(item=><Link key={item.id} href={item.path||linkFor(item)} onClick={()=>setOpen(false)} className="block border-b px-2 py-3 text-sm hover:bg-muted">
        {item.label}<time className="block text-xs text-muted-foreground">{displayTime(item.created_at)}</time></Link>)}
    </section>}
  </div>;
}

export function PhoneReview({embedded=false}:{embedded?:boolean}){
  const {base}=useBusiness();
  const {data,error,refetch,isPending}=useResource<Inbox>("/ats/inbox",{poll:true});
  const [busy,setBusy]=useState(false);
  async function decide(c:Contact,action:"allow"|"reject"){
    if(!base || busy) return;
    setBusy(true);
    try {
      await api(base+"/ats/phones/"+c.id,{method:"POST",body:JSON.stringify({phone:c.phone,action})});
      toast.success(action==="allow"?"Phone approved.":"Number rejected. Application remains open.");
      await refetch();
    } catch(e){toast.error((e as Error).message);}
    finally {setBusy(false);}
  }
  return <section className="space-y-5">{!embedded && <h1 className="text-2xl font-semibold">Shared phone review</h1>}
    <p className="text-sm text-muted-foreground">Verify each person before allowing calls. Rejecting a number keeps their application open.</p>
    {isPending && <p role="status">Checking phone numbers…</p>}
    {error && <p role="alert">{error.message}</p>}
    {data && !data.reviews.length && <p>No phone numbers need review.</p>}
    {Object.entries(Object.groupBy(data?.reviews??[],c=>c.phone)).map(([phone,group])=>
      <section key={phone} className="space-y-3"><h2 className="font-semibold">{phone} · {group?.length} profiles</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{group?.map(c=><article key={c.id} className="flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-4 text-sm">
          <strong>{c.name}</strong><p>{c.title}</p><p className="break-all">{c.email}</p>
          <p>Saved · {c.phone_e164||"Missing"}</p><p>Proposed · {phone}</p>
          {c.resume_revision_id && <Link target="_blank" className="underline" href={workspacePath+"/cvs/"+c.resume_revision_id}>Open CV</Link>}
          {c.application_id && <Link href={"/dashboard/pipeline/"+c.application_id} className="underline">Open application</Link>}
          <div className="mt-auto flex flex-wrap gap-2 pt-3">
            <Button disabled={busy || (c.status==="allowed" && !!(c.phone_e164 || c.pending_phone))} onClick={()=>void decide(c,"allow")}>{c.status!=="allowed"?"Allow":c.phone_e164||c.pending_phone?"Allowed":"Apply approved number"}</Button>
            <Button variant="outline" disabled={busy} onClick={()=>void decide(c,"reject")}>Reject number</Button>
          </div></article>)}</div></section>)}
  </section>;
}

/** HR confirms withdrawals that only the candidate's sender address vouches for, so a spoofed email cannot withdraw anyone. */
export function WithdrawalReview(){
  const {base}=useBusiness();
  const {data,refetch}=useResource<Inbox>("/ats/inbox",{poll:true});
  const [busy,setBusy]=useState(false);
  const pending=data?.alerts.filter(item=>item.action && !item.resolution)??[];
  async function decide(item:Alert,decision:"confirm"|"dismiss"){
    if(!base || busy) return;
    setBusy(true);
    try {
      await api(base+"/ats/alerts/"+item.id,{method:"POST",body:JSON.stringify({decision})});
      toast.success(decision==="confirm"?"Withdrawal applied.":"Alert dismissed. The application stays open.");
      await refetch();
    } catch(e){toast.error((e as Error).message);}
    finally {setBusy(false);}
  }
  if(!pending.length) return null;
  return <section className="space-y-3 rounded-xl border bg-card p-5">
    <h2 className="text-lg font-semibold">Possible withdrawals</h2>
    <p className="text-sm text-muted-foreground">Only the sender address links these emails to the candidate. Check the conversation before withdrawing the application.</p>
    {pending.map(item=><article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm">
      <div><p className="font-medium">{item.label}</p><time className="text-xs text-muted-foreground" dateTime={item.created_at}>{displayTime(item.created_at)}</time></div>
      <div className="flex flex-wrap items-center gap-2">
        {item.application_id && <Link href={"/dashboard/pipeline/"+item.application_id} className="underline">Open application</Link>}
        <Button size="sm" disabled={busy} onClick={()=>void decide(item,"confirm")}>{item.action==="confirm_opt_out"?"Confirm opt-out":"Confirm withdrawal"}</Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={()=>void decide(item,"dismiss")}>Dismiss</Button>
      </div>
    </article>)}
  </section>;
}
