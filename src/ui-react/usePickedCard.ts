import { useEffect, useRef, useState } from "react";
import type { PickedCard } from "./playBotHandHistory";

/*
 * A click anywhere else on the screen clears the picked card. A played card's
 * own click is left to its handler: a render between the two would undo a
 * second tap.
 */
export function usePickedCard() {
  const [picked, setPicked] = useState<PickedCard | null>(null);
  const screenRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const screen = screenRef.current as HTMLElement;
    const clearFromElsewhere = ({ target }: Event) => {
      if ((target as Element).closest("li button[aria-pressed]") === null) {
        setPicked(null);
      }
    };
    screen.addEventListener("click", clearFromElsewhere);
    return () => {
      screen.removeEventListener("click", clearFromElsewhere);
    };
  }, []);

  return { picked, screenRef, setPicked };
}
