import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TUNER_ERROR } from "../../audio/tuner-error";
import { IDLE_SNAPSHOT, TUNER_STATUS } from "../../audio/tuner-engine";
import { STRING_ID } from "../../core/standard-tuning";
import {
  createFakeTunerEngine,
  createReading,
} from "../testing/fake-tuner-engine";
import { useTuner } from "./use-tuner";

describe("useTuner", () => {
  it("returns the engine's snapshot", () => {
    const engine = createFakeTunerEngine();
    const { result } = renderHook(() => useTuner(engine));

    expect(result.current.snapshot).toBe(engine.getSnapshot());
    expect(result.current.snapshot).toEqual(IDLE_SNAPSHOT);
  });

  it("returns the snapshot the engine already had", () => {
    const engine = createFakeTunerEngine({
      status: TUNER_STATUS.ERROR,
      error: TUNER_ERROR.PERMISSION_DENIED,
    });
    const { result } = renderHook(() => useTuner(engine));

    expect(result.current.snapshot.status).toBe(TUNER_STATUS.ERROR);
    expect(result.current.snapshot.error).toBe(TUNER_ERROR.PERMISSION_DENIED);
  });

  it("re-renders with the new snapshot on every emit", () => {
    const engine = createFakeTunerEngine();
    const { result } = renderHook(() => useTuner(engine));

    act(() => {
      engine.emit({ status: TUNER_STATUS.LISTENING });
    });

    expect(result.current.snapshot.status).toBe(TUNER_STATUS.LISTENING);
    expect(result.current.snapshot.reading).toBeNull();

    const reading = createReading(STRING_ID.A, -12);

    act(() => {
      engine.emit({ reading });
    });

    expect(result.current.snapshot.status).toBe(TUNER_STATUS.LISTENING);
    expect(result.current.snapshot.reading).toBe(reading);
    expect(result.current.snapshot).toBe(engine.getSnapshot());
  });

  it("starts the engine once per call to start", () => {
    const engine = createFakeTunerEngine();
    const { result } = renderHook(() => useTuner(engine));

    expect(engine.startCalls).toBe(0);

    act(() => {
      result.current.start();
    });

    expect(engine.startCalls).toBe(1);
  });

  it("does not start the engine by itself", () => {
    const engine = createFakeTunerEngine();
    const { rerender, unmount } = renderHook(() => useTuner(engine));

    rerender();
    unmount();

    expect(engine.startCalls).toBe(0);
  });

  it("keeps the same start function between renders", () => {
    const engine = createFakeTunerEngine();
    const { result } = renderHook(() => useTuner(engine));
    const firstStart = result.current.start;

    act(() => {
      engine.emit({ status: TUNER_STATUS.LISTENING });
    });

    expect(result.current.start).toBe(firstStart);
  });

  it("subscribes once and unsubscribes on unmount", () => {
    const engine = createFakeTunerEngine();
    const unsubscribe = vi.fn();
    const subscribe = vi
      .spyOn(engine, "subscribe")
      .mockReturnValue(unsubscribe);
    const { rerender, unmount } = renderHook(() => useTuner(engine));

    rerender();

    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(unsubscribe).not.toHaveBeenCalled();

    unmount();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("ignores what the engine publishes after unmount", () => {
    const engine = createFakeTunerEngine();
    const { result, unmount } = renderHook(() => useTuner(engine));

    unmount();
    engine.emit({ status: TUNER_STATUS.LISTENING });

    expect(result.current.snapshot).toEqual(IDLE_SNAPSHOT);
  });

  it("follows a different engine when it is given one", () => {
    const firstEngine = createFakeTunerEngine();
    const secondEngine = createFakeTunerEngine({
      status: TUNER_STATUS.LISTENING,
    });

    const { result, rerender } = renderHook(({ engine }) => useTuner(engine), {
      initialProps: { engine: firstEngine },
    });

    rerender({ engine: secondEngine });

    expect(result.current.snapshot.status).toBe(TUNER_STATUS.LISTENING);

    act(() => {
      result.current.start();
    });

    expect(firstEngine.startCalls).toBe(0);
    expect(secondEngine.startCalls).toBe(1);
  });
});
