import type { TuningReading } from "../core/tuning-state";

// The colour state of the screen. Components expose it as `data-tone` and map it to theme colours.
export const TONE = {
  // Nothing is sounding.
  IDLE: "idle",
  OUT_OF_TUNE: "out-of-tune",
  IN_TUNE: "in-tune",
} as const;

export type Tone = (typeof TONE)[keyof typeof TONE];

export function getTone(reading: TuningReading | null): Tone {
  if (reading === null) {
    return TONE.IDLE;
  }

  return reading.isInTune ? TONE.IN_TUNE : TONE.OUT_OF_TUNE;
}
