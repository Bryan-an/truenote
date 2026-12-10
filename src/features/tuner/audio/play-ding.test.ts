import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DING_ATTACK_SECONDS,
  DING_DURATION_SECONDS,
  DING_END_GAIN,
  DING_FREQUENCY_HZ,
  DING_PEAK_GAIN,
} from "./constants";
import { playDing } from "./play-ding";
import { installFakeAudio, type FakeAudioContext } from "./testing/fake-audio";

// An arbitrary moment on the context's clock, to tell "now" apart from 0.
const NOW_SECONDS = 12.5;

// `playDing` gets the context as the engine does, and the test reads the fake behind it.
function createContext(): { context: AudioContext; fake: FakeAudioContext } {
  const audio = installFakeAudio();
  const context = new AudioContext();
  const [fake] = audio.contexts;

  fake.currentTime = NOW_SECONDS;

  return { context, fake };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("playDing", () => {
  it("creates a sine oscillator at the ding's frequency", () => {
    const { context, fake } = createContext();

    playDing(context);

    expect(fake.oscillators).toHaveLength(1);
    expect(fake.oscillators[0].type).toBe("sine");
    expect(fake.oscillators[0].frequency.value).toBe(DING_FREQUENCY_HZ);
  });

  it("sends the oscillator through a gain node to the context's destination", () => {
    const { context, fake } = createContext();

    playDing(context);

    const [oscillator] = fake.oscillators;
    const [gain] = fake.gains;

    expect(fake.gains).toHaveLength(1);
    expect(oscillator.connect).toHaveBeenCalledTimes(1);
    expect(oscillator.connect).toHaveBeenCalledWith(gain);
    expect(gain.connect).toHaveBeenCalledTimes(1);
    expect(gain.connect).toHaveBeenCalledWith(fake.destination);
  });

  it("starts now and stops when the ding's duration has passed", () => {
    const { context, fake } = createContext();

    playDing(context);

    const [oscillator] = fake.oscillators;

    expect(oscillator.start).toHaveBeenCalledTimes(1);
    expect(oscillator.start).toHaveBeenCalledWith(NOW_SECONDS);
    expect(oscillator.stop).toHaveBeenCalledTimes(1);

    expect(oscillator.stop).toHaveBeenCalledWith(
      NOW_SECONDS + DING_DURATION_SECONDS,
    );
  });

  it("fades in from silence to the peak over the attack", () => {
    const { context, fake } = createContext();

    playDing(context);

    const { gain } = fake.gains[0];

    expect(gain.setValueAtTime).toHaveBeenCalledTimes(1);
    expect(gain.setValueAtTime).toHaveBeenCalledWith(0, NOW_SECONDS);
    expect(gain.linearRampToValueAtTime).toHaveBeenCalledTimes(1);

    expect(gain.linearRampToValueAtTime).toHaveBeenCalledWith(
      DING_PEAK_GAIN,
      NOW_SECONDS + DING_ATTACK_SECONDS,
    );
  });

  it("then decays exponentially until the oscillator stops", () => {
    const { context, fake } = createContext();

    playDing(context);

    const { gain } = fake.gains[0];

    expect(gain.exponentialRampToValueAtTime).toHaveBeenCalledTimes(1);

    expect(gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(
      DING_END_GAIN,
      NOW_SECONDS + DING_DURATION_SECONDS,
    );

    // The fade-in is scheduled first, so the decay starts from the peak.
    expect(
      gain.linearRampToValueAtTime.mock.invocationCallOrder[0],
    ).toBeLessThan(
      gain.exponentialRampToValueAtTime.mock.invocationCallOrder[0],
    );
  });

  it("ends on a gain an exponential ramp can reach, which 0 is not", () => {
    expect(DING_END_GAIN).toBeGreaterThan(0);
    expect(DING_END_GAIN).toBeLessThan(DING_PEAK_GAIN);
  });

  it("plays each ding on nodes of its own", () => {
    const { context, fake } = createContext();

    playDing(context);
    playDing(context);

    expect(fake.oscillators).toHaveLength(2);
    expect(fake.gains).toHaveLength(2);
    expect(fake.oscillators[1].connect).toHaveBeenCalledWith(fake.gains[1]);
  });
});
