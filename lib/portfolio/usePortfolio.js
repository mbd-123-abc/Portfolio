"use client";

import { useEffect, useState } from "react";
import { parsePortfolioResponse } from "./parse";

const EMPTY = { fresh: [], works: [] };

/** Fetch /api/portfolio once and return `{ fresh, works }` (empty on any failure). */
export function usePortfolio() {
  const [data, setData] = useState(EMPTY);

  useEffect(() => {
    const controller = new AbortController();
    let query = "";
    try {
      if (process.env.NODE_ENV === "development") {
        const sample = new URLSearchParams(window.location.search).get("sample");
        if (sample !== null) query = `?sample=${encodeURIComponent(sample)}`;
      }
    } catch {
      query = "";
    }

    (async () => {
      try {
        const res = await fetch(`/api/portfolio${query}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = await res.json();
        if (controller.signal.aborted) return;
        setData(parsePortfolioResponse(json));
      } catch {
        // Keep the empty state on any failure or abort.
      }
    })();

    return () => controller.abort();
  }, []);

  return data;
}

export default usePortfolio;
