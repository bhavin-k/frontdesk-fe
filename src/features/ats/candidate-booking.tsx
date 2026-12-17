"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Booking = {
  title: string; starts_at: string | null; slots: string[];
  consent_notice: string; can_reschedule: boolean;
};
const format = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", weekday: "short", month: "short", day: "numeric",
  hour: "numeric", minute: "numeric", timeZoneName: "short",
});

export function CandidateBooking({ token }: { token: string }) {
  const url = "/api/screening-booking/" + token;
  const [data, setData] = useState<Booking>();
  const [phone, setPhone] = useState("");
  const [slot, setSlot] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState("");
  const [cancelled, setCancelled] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const signal = new AbortController();
    void (async () => {
      try {
        const res = await fetch(url, { signal: signal.signal, cache: "no-store" });
        const payload = await res.json();
        if (!res.ok) throw new Error(payload.error?.message ?? "This booking link is unavailable.");
        setData(payload);
      } catch (cause) {
        if (!signal.signal.aborted) setError(cause instanceof Error ? cause.message : "Booking is unavailable.");
      }
    })();
    return () => signal.abort();
  }, [url]);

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
      else setSaved(payload.starts_at);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Booking could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  const booked = saved || data?.starts_at;
  return <main className="mx-auto min-h-svh max-w-xl px-5 py-12">
    <section className="space-y-5 rounded-2xl border bg-card p-6">
      <div>
        <h1 className="text-2xl font-semibold">Screening booking</h1>
        {data && <p className="mt-1 text-muted-foreground">{data.title}</p>}
      </div>
      {!data && !error && <p role="status">Checking available times…</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {cancelled ? <p role="status">Your screening has been cancelled.</p> :
        data && <>
          {booked && <div className="rounded-lg border bg-muted/30 p-4">
            <p role="status"><strong>Booked</strong> · {format.format(new Date(booked))}</p>
            <Button className="mt-3" variant="outline" disabled={busy} onClick={() => void submit(true)}>Cancel and withdraw consent</Button>
          </div>}
          {!saved && (!booked || data.can_reschedule) && (data.slots.length ? <form className="space-y-4"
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
