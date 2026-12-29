"use client";

import { useId,useRef,useState } from "react";
import { MailPlus, Reply, Phone, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useBusiness } from "@/features/dashboard/business-context";
import { api } from "@/features/recruitment/api";

type Candidate={id:string; candidate_id:string; name:string; title:string; email:string; phone_e164:string|null; stage:string; completed_screening:boolean; screening_id:string|null;screening_status:string|null};
type Props={row:Candidate; parent?:{id:string;subject?:string}; refresh:()=>Promise<unknown>};

export function ContactActions({row,parent,refresh}:Props){
  const {base}=useBusiness();
  const field=useId();
  const dialog=useRef<HTMLDialogElement>(null);
  const [mode,setMode]=useState("mail");
  const [decision,setDecision]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [request,setRequest]=useState("");
  const closed=["rejected","archived"].includes(row.stage);
  const mail=mode==="mail";
  const interview=decision==="interview"||decision==="reopen_interview";
  function open(kind:string){
    setMode(kind);
    setDecision(kind==="reopen"?"reopen":"");
    setRequest(crypto.randomUUID());
    setError("");
    dialog.current?.showModal();
  }
  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(!base||busy)return;
    const form=new FormData(e.currentTarget);
    const when=String(form.get("time")||"");
    const note=String(form.get("body")||"").trim();
    const reason=String(form.get("reason")||"").trim();
    const action={action:decision,request_id:request,reason,note:reason||note,
      screening_id:decision==="retake"?row.screening_id:undefined,
      interview_at:when?new Date(when+":00+05:30").toISOString():undefined};
    let path="/ats/applications/"+row.id+"/mail";
    let payload:object={request_id:request,subject:parent?.subject||form.get("subject"),body:note,
      reply_to:parent?.id,decision:decision?action:undefined};
    if(mode==="correct"){path="/ats/phones/"+row.candidate_id;payload={action:"correct",phone:form.get("phone")};}
    if(mode==="reopen"){path="/ats/applications/"+row.id+"/actions";payload={...action,note:note||reason};}
    if(decision && !reason){ setError("Enter your reason for this decision.");return; }
    if(mail && (!note || (!parent && !String(form.get("subject")||"").trim()))){
      setError("Enter a subject and a message.");return;
    }
    setBusy(true);
    setError("");
    try {
      await api(base+path,{method:"POST",body:JSON.stringify(payload)});
      dialog.current?.close();
      toast.success(mode==="correct"?"Confirmation email queued. Calls paused.":mode==="reopen"?"Application reopened.":"Email queued. Check the timeline for delivery.");
      await refresh();
    } catch(cause){setError((cause as Error).message);}
    finally {setBusy(false);}
  }
  return <>
    {parent?<Button variant="outline" size="sm" aria-label="Reply to email" onClick={()=>open("mail")}><Reply size={15}/>Reply</Button>:
      <>
        <Button variant="outline" onClick={()=>open("mail")}><MailPlus size={16}/>Email candidate</Button>
        {row.screening_id && !closed && row.stage!=="withdrawn" && <Button variant="outline" onClick={()=>open("correct")}><Phone size={15}/>Correct phone</Button>}
        {closed && <Button onClick={()=>open("reopen")}><RotateCcw size={15}/>Reopen application</Button>}
      </>}
    <dialog aria-labelledby={field+"-heading"} ref={dialog} className="fixed inset-0 m-auto max-h-[90dvh] w-[min(94vw,36rem)] overflow-auto rounded-2xl border bg-card p-6 text-card-foreground shadow-xl backdrop:bg-black/50" onCancel={e=>{if(busy)e.preventDefault();}}>
      <form key={request} onSubmit={submit} className="space-y-4 text-sm">
        <h2 id={field+"-heading"} className="text-xl font-semibold">{mail?parent?"Reply to candidate":"New email":mode==="correct"?"Correct phone number":"Reopen application"}</h2>
        <p className="break-words text-muted-foreground">{row.name} · {row.title}<br/>{row.email}</p>
        {mode==="correct"?<>
          <p>Current number · {row.phone_e164||"Missing"}</p>
          <label htmlFor={field+"-phone"} className="block">New phone number<Input id={field+"-phone"} name="phone" type="tel" required maxLength={24}/></label>
          <p>Upcoming calls for this person will pause across openings until they confirm by email.</p>
        </>:<>
          {mail && <label htmlFor={field+"-subject"} className="block">Subject<Input id={field+"-subject"} name="subject" defaultValue={parent?.subject||row.title} readOnly={!!parent} required maxLength={200}/></label>}
          <label className="block">{mail?"After sending":"Restore application"}
            <select className="mt-1 block w-full rounded-md border bg-background p-2" value={decision} onChange={e=>setDecision(e.target.value)}>
              {mail && <option value="">Send email only</option>}
              {closed && <option value="reopen">Reopen previous stage</option>}
              {row.stage!=="withdrawn" && row.stage!=="interview" && (!closed||row.completed_screening) &&
                <option value={closed?"reopen_interview":"interview"}>{closed?"Reopen and move":"Move"} to human interview</option>}
              {!closed && row.screening_status==="completed" && ["screening","screened"].includes(row.stage) &&
                <option value="retake">Approve a new attempt · keep previous results</option>}
              {["booked","awaiting_rebooking","needs_recruiter"].includes(row.screening_status||"") && ["shortlisted","screening"].includes(row.stage) && <option value="reschedule">Offer another screening slot</option>}
              {!closed && row.stage!=="withdrawn" && <option value="reject">Reject application</option>}
            </select></label>
          {decision && <label htmlFor={field+"-reason"} className="block">Internal reason<Input required id={field+"-reason"} name="reason" maxLength={500}/></label>}
          {interview && <label htmlFor={field+"-time"} className="block">Interview time (IST)<Input id={field+"-time"} name="time" type="datetime-local" required/></label>}
          {(mail||interview) && <label htmlFor={field+"-body"} className="block">{mail?"Message":"Note for the interview invitation"}
            <Textarea className="mt-1 min-h-40" id={field+"-body"} name="body" required maxLength={mail?10000:1000}/></label>}
          {decision && <p className="rounded-lg bg-muted p-3">Confirming updates this application immediately. {(decision==="reschedule"||decision==="retake")?"Frontdesk sends a separate booking link.":mail?"Your email is sent exactly as written. Include any appointment details.":interview?"Frontdesk sends the interview time and your note.":"Automation will stay paused."}</p>}
        </>}
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={()=>dialog.current?.close()}>Cancel</Button>
          <Button loading={busy} type="submit">{mode==="correct"?"Send confirmation link":mail?decision?"Confirm action and send":"Send email":interview?"Reopen and invite":"Reopen"}</Button></div>
      </form>
    </dialog>
  </>;
}
