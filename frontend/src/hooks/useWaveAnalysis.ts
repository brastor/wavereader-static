"use client";

import { useState, useEffect } from "react";
import { api, WaveHierarchy, EntryGrade } from "@/lib/api";

export function useWaveAnalysis(ticker: string) {
  const [wave, setWave] = useState<WaveHierarchy | null>(null);
  const [grade, setGrade] = useState<EntryGrade | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetch() {
      setLoading(true);
      setError(null);
      try {
        const [w, g] = await Promise.all([
          api.wave.hierarchy(ticker),
          api.grade.get(ticker),
        ]);
        if (!cancelled) {
          setWave(w);
          setGrade(g);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unknown error");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetch();
    return () => {
      cancelled = true;
    };
  }, [ticker]);

  return { wave, grade, loading, error };
}
