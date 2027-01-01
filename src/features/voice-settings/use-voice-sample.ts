"use client";

import { useEffect, useRef, useState } from "react";
import type { Language, Provider } from "./types";

type Sample = { provider: Provider; voice: string; language: Language };
type Playback = { id: string; phase: "loading" | "playing" };

const sampleId = ({ provider, voice, language }: Sample) => `${provider}:${voice}:${language}`;

/** Play one voice sample at a time; starting another stops the first. */
export function useVoiceSample(base: string | null, fallbackError: string) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const urls = useRef(new Map<string, string>());
  const wanted = useRef<string | null>(null);
  const [playback, setPlayback] = useState<Playback>();
  const [error, setError] = useState<string>();

  function stop() {
    wanted.current = null;
    audio.current?.pause();
    setPlayback(undefined);
  }

  useEffect(() => {
    const saved = urls.current;
    return () => {
      wanted.current = null;
      audio.current?.pause();
      for (const url of saved.values()) URL.revokeObjectURL(url);
      saved.clear();
    };
  }, [base]);

  async function load(sample: Sample, id: string) {
    const saved = urls.current.get(id);
    if (saved) return saved;
    const query = new URLSearchParams({ voice: sample.voice, language: sample.language });
    const response = await fetch(
      `/api/recruitment${base}/voice-settings/${sample.provider}/sample?${query}`,
      { cache: "no-store" },
    );
    if (!response.ok) {
      const payload = await response.json().catch(() => undefined);
      throw new Error(payload?.error?.message ?? fallbackError);
    }
    const url = URL.createObjectURL(await response.blob());
    urls.current.set(id, url);
    return url;
  }

  async function toggle(sample: Sample) {
    const id = sampleId(sample);
    const active = playback?.id === id;
    stop();
    setError(undefined);
    if (active) return;
    wanted.current = id;
    setPlayback({ id, phase: "loading" });
    try {
      const url = await load(sample, id);
      // Another sample was started, or the page closed, while this one loaded.
      if (wanted.current !== id) return;
      const player = (audio.current ??= new Audio());
      player.src = url;
      player.onended = stop;
      await player.play();
      if (wanted.current === id) setPlayback({ id, phase: "playing" });
    } catch (cause) {
      if (wanted.current !== id) return;
      stop();
      setError(cause instanceof Error && cause.message ? cause.message : fallbackError);
    }
  }

  const phase = (sample: Sample) =>
    playback?.id === sampleId(sample) ? playback.phase : undefined;
  return { toggle, stop, phase, error };
}

export type VoiceSampler = ReturnType<typeof useVoiceSample>;
