// Test-only stand-ins for the tuner engine and its readings, so that `ui` tests choose what the
// screen shows without a microphone or Web Audio.

import { STANDARD_TUNING, type StringId } from "../../core/standard-tuning";
import type { TuningReading } from "../../core/tuning-state";
import {
  IDLE_SNAPSHOT,
  type TunerEngine,
  type TunerSnapshot,
} from "../../audio/tuner-engine";

export type FakeTunerEngine = TunerEngine & {
  // Publishes the current snapshot with these fields replaced, as the real engine publishes a new
  // status or a new frame.
  emit(snapshot: Partial<TunerSnapshot>): void;
  // How many times `start()` was called. The fake `start()` does nothing else: the test decides
  // what happens next with `emit`.
  startCalls: number;
};

export function createFakeTunerEngine(
  initial: Partial<TunerSnapshot> = {},
): FakeTunerEngine {
  const listeners = new Set<() => void>();
  let snapshot: TunerSnapshot = { ...IDLE_SNAPSHOT, ...initial };

  function publish(nextSnapshot: TunerSnapshot): void {
    snapshot = nextSnapshot;

    for (const listener of listeners) {
      listener();
    }
  }

  const engine: FakeTunerEngine = {
    startCalls: 0,

    async start() {
      engine.startCalls += 1;
    },

    stop() {
      publish(IDLE_SNAPSHOT);
    },

    subscribe(listener) {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },

    getSnapshot() {
      return snapshot;
    },

    emit(partialSnapshot) {
      publish({ ...snapshot, ...partialSnapshot });
    },
  };

  return engine;
}

// A reading of one of the six strings, as the engine reports it while that string sounds.
export function createReading(
  stringId: StringId,
  offsetCents: number,
  isInTune = false,
): TuningReading {
  const string = STANDARD_TUNING.find(({ id }) => id === stringId);

  if (string === undefined) {
    throw new RangeError(`No string "${stringId}" in the standard tuning`);
  }

  return { string, offsetCents, isInTune };
}
