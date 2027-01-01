import { useEffect, useState } from "react";

export const STATUS_DELAY_MS = 500;

/*
 * VoiceOver drops a polite update made along with a focus move, so the news is
 * written only after focus has settled. Null keeps what was last written.
 */
export function useSettledStatus(news: string | null): string {
  const [status, setStatus] = useState("");
  // Emptied at once, so that the next hand's region never starts with old news.
  if (news === "" && status !== "") {
    setStatus("");
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      if (news !== null) {
        setStatus(news);
      }
    }, STATUS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [news]);

  return status;
}
