import { describe, expect, it, jest } from "@jest/globals";
import type { DealtCard } from "../game/DealtCard";
import { act } from "react";
import { renderHook } from "@testing-library/react";
import { usePracticeNavigation } from "./usePracticeNavigation";

const board: readonly DealtCard[] = [];

const readNoticeWithBlockedStorage = () => {
  const storage = jest.spyOn(window, "sessionStorage", "get");
  storage.mockImplementation(() => {
    throw new DOMException("Storage unavailable");
  });
  try {
    const { result } = renderHook(() =>
      usePracticeNavigation(board, true, jest.fn()),
    );
    window.dispatchEvent(new Event("pagehide"));
    return result.current.showRestoredHandNotice;
  } finally {
    storage.mockRestore();
  }
};

describe("practice navigation", () => {
  it("expires the notice after showing the restored board", () => {
    const clearDrill = jest.fn();
    const { result } = renderHook(() =>
      usePracticeNavigation(board, true, clearDrill),
    );
    jest.useFakeTimers();
    try {
      act(() => result.current.endDrillForNavigation(board));

      expect(clearDrill).toHaveBeenCalledTimes(1);
      expect(result.current.showRestoredHandNotice).toBe(true);

      act(() => jest.runOnlyPendingTimers());
    } finally {
      jest.useRealTimers();
    }

    expect(result.current.showRestoredHandNotice).toBe(false);
  });

  it("allows navigation with session storage blocked", () => {
    expect(readNoticeWithBlockedStorage()).toBe(false);
  });
});
