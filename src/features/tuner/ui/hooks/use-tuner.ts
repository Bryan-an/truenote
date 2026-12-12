import { useCallback, useSyncExternalStore } from "react";
import type { TunerEngine, TunerSnapshot } from "../../audio/tuner-engine";

export type UseTunerResult = {
  snapshot: TunerSnapshot;
  // Call it from a tap: iOS only unlocks audio and the microphone inside a user gesture.
  start: () => void;
};

// Connects a component to the engine. The component renders again each time the engine publishes
// a snapshot, which while listening is once per animation frame.
export function useTuner(engine: TunerEngine): UseTunerResult {
  // Stable for as long as the engine is the same, so React subscribes once and not on every render.
  const subscribe = useCallback(
    (listener: () => void) => engine.subscribe(listener),
    [engine],
  );
  const snapshot = useSyncExternalStore(subscribe, () => engine.getSnapshot());

  const start = useCallback(() => {
    // The engine reports a failed start through its snapshot, so there is nothing to await.
    void engine.start();
  }, [engine]);

  return { snapshot, start };
}
