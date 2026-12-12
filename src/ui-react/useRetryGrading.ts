import { useEffect, useMemo } from "react";
import { createRetryQueue } from "./retryQueue";

// One queue for the life of the page; its timers deliberately outlive the component that set them.
export const useRetryGrading = () => {
  const queue = useMemo(() => createRetryQueue(), []);
  useEffect(() => {
    queue.recover();
  }, [queue]);
  return queue;
};
