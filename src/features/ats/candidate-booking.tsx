"use client";

import { useCallback, useEffect, useState } from "react";
import { ConfirmActionDialog } from "@/components/confirm-action-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Booking = {
  title: string; starts_at: string | null; slots: string[];
  confirm_phone?: boolean; held_slot?: string | null; consent_notice: string; can_reschedule: boolean;
};
type CallConsent = "given" | "withdrawn";
const format = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", weekday: "short", month: "short", day: "numeric",
  hour: "numeric", minute: "numeric", timeZoneName: "short",
});

/** After the call the link no longer books, but it still lets the candidate withdraw consent. */
async function callConsent(url: string, signal: AbortSignal): Promise<CallConsent | undefined> {
  try {
    const res = await fetch(url + "/consent", { signal, cache: "no-store" });
    const payload = res.ok ? await res.json() : undefined;
    return payload?.consent === "given" || payload?.consent === "withdrawn" ? payload.consent : undefined;
  } catch {
    return undefined;
  }
}

export function CandidateBooking({ token }: { token: string }) {
  const url = "/api/screening-booking/" + token;
  const [data, setData] = useState<Booking>();
  const [phone, setPhone] = useState("");
  const [slot, setSlot] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState("");
  const [cancelled, setCancelled] = useState(false);
  const [review, setReview] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [afterCall, setAfterCall] = useState<CallConsent>();
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [error, setError] = useState("");

  /** Loads the booking and returns a problem message instead of throwing. */
  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch(url, { signal, cache: "no-store" });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error?.message ?? "This booking link is unavailable.");
      if (payload.held_slot) {
        payload.slots = [payload.held_slot, ...payload.slots.filter((time:string) => time !== payload.held_slot)];
      }
      setSlot((current) => current && payload.slots.includes(current) ? current : payload.held_slot ?? "");
      setData(payload);
    } catch (cause) {
      return cause instanceof Error ? cause.message : "Booking is unavailable.";
    }
  }, [url]);

  useEffect(() => {
    const signal = new AbortController();
    void load(signal.signal).then(async (problem) => {
      if (!problem) return;
      const consent = await callConsent(url, signal.signal);
      if (signal.signal.aborted) return;
      if (consent) setAfterCall(consent);
      else setError(problem);
    });
    return () => signal.abort();
  }, [load, url]);

  async function submit(withdraw: boolean) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url + (withdraw ? "/withdraw" : ""), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withdraw ? {} : { phone, starts_at: slot, consent }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error?.message ?? "The booking could not be updated.");
      if (withdraw) setCancelled(true);
      else if (payload.status === "phone_review") setReview(true);
      else setSaved(payload.starts_at);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Booking could not be updated.");
      // The chosen time may have been taken meanwhile; the submit error above stays on screen.
      if (!withdraw) await load();
    } finally {
      setBusy(false);
    }
  }

  // A failure, such as a call still in progress, closes the dialog and shows the reason on the page.
  async function withdrawConsent() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url + "/withdraw-consent", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: "{}",
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error?.message ?? "Your consent could not be withdrawn.");
      setAfterCall("withdrawn");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your consent could not be withdrawn.");
    } finally {
      setBusy(false);
    }
  }

  const booked = saved || (!data?.confirm_phone && data?.starts_at);
  return <main className="mx-auto min-h-svh max-w-xl px-5 py-12">
    <section className="space-y-5 rounded-2xl border bg-card p-6">
      <div>
        <h1 className="text-2xl font-semibold">Screening booking</h1>
        {data && <p className="mt-1 text-muted-foreground">{data.title}</p>}
      </div>
      {!data && !error && !afterCall && <p role="status">Checking available times…</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {afterCall === "withdrawn" && <p role="status">You withdrew your consent. Your call recording and transcript have been deleted.</p>}
      {afterCall === "given" && <div className="space-y-3">
        <p>This link can no longer book a call, but you can still withdraw your consent to the screening call.</p>
        <Button variant="outline" disabled={busy} onClick={() => setConfirmWithdraw(true)}>Withdraw consent and delete my call data</Button>
        <ConfirmActionDialog open={confirmWithdraw} onOpenChange={setConfirmWithdraw} pending={busy}
          title="Withdraw your consent?" description="We delete your call recording, transcript and the answers quoted from it. This cannot be undone."
          cancelLabel="Keep my call data" confirmLabel="Withdraw and delete" confirmVariant="destructive"
          onConfirm={withdrawConsent} />
      </div>}
      {cancelled ? <p role="status">Your screening has been cancelled.</p> :
        data && <>
          {review && <div role="status" className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
            <strong>Waiting for the recruiter to check your number</strong>
            <p>{data.confirm_phone ? "Your call is on hold." : "We couldn’t confirm your selected time."} The recruiter has received your number for review.</p>
            <p>Reply to your invitation email to confirm the best number to call. Once the recruiter approves it, reopen this link to finish booking.</p>
            {!data.confirm_phone && <Button variant="outline" onClick={() => {
              setReview(false);
              setPhone("");
              setConsent(false);
            }}>Enter a different number</Button>}
          </div>}
          {!review && !saved && data.confirm_phone && <p role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">Enter the new phone number you gave your recruiter. {data.held_slot ? "Keep the time shown or choose another time." : "Choose a time for your call."} Your call will stay on hold until you confirm.</p>}
          {booked && <div className="rounded-lg border bg-muted/30 p-4">
            <p role="status"><strong>Booked</strong> · {format.format(new Date(booked))}</p>
            <Button className="mt-3" variant="outline" disabled={busy} onClick={() => setConfirmCancel(true)}>Cancel and withdraw consent</Button>
            <ConfirmActionDialog open={confirmCancel} onOpenChange={setConfirmCancel} pending={busy}
              title="Cancel your screening?" description="Your booked time is released and Frontdesk will not call you."
              cancelLabel="Keep my booking" confirmLabel="Cancel screening" confirmVariant="destructive"
              onConfirm={() => submit(true)} />
          </div>}
          {!review && !saved && (!booked || data.can_reschedule) && (data.slots.length ? <form className="space-y-4"
            onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <label className="block text-sm font-medium">{booked ? "Choose a new time" : "Choose a time"}
              <select required value={slot} onChange={(event) => setSlot(event.target.value)}
                className="mt-2 block w-full rounded-md border bg-background p-2">
                <option value="">Select a time</option>
                {data.slots.map((time) => <option value={time} key={time}>{format.format(new Date(time))}</option>)}
              </select>
            </label>
            <label htmlFor="booking-phone" className="block text-sm font-medium">Phone number
              <Input id="booking-phone" className="mt-2" required type="tel" autoComplete="tel" maxLength={32}
                placeholder="+91" value={phone} onChange={(event) => setPhone(event.target.value)} />
            </label>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)} />
              <span>{data.consent_notice}</span>
            </label>
            <Button type="submit" loading={busy} disabled={!slot || !phone.trim() || !consent}>
              {booked ? "Confirm new time" : "Confirm screening"}
            </Button>
          </form> : <p>There are no available times. Reply to your invitation for help.</p>)}
        </>}
    </section>
  </main>;
}
