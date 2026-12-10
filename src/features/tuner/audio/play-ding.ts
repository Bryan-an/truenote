import {
  DING_ATTACK_SECONDS,
  DING_DURATION_SECONDS,
  DING_END_GAIN,
  DING_FREQUENCY_HZ,
  DING_PEAK_GAIN,
} from "./constants";

const SINE_WAVE = "sine";

// Plays the sound that confirms a string is in tune: one sine tone that fades in almost at once
// and then rings out, like a small bell. It is scheduled on the context's own clock, so it plays
// to the end with no timers. The context must be running, which it is while the tuner listens.
export function playDing(context: AudioContext): void {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const startSeconds = context.currentTime;
  const endSeconds = startSeconds + DING_DURATION_SECONDS;

  oscillator.type = SINE_WAVE;
  oscillator.frequency.value = DING_FREQUENCY_HZ;

  gain.gain.setValueAtTime(0, startSeconds);
  gain.gain.linearRampToValueAtTime(
    DING_PEAK_GAIN,
    startSeconds + DING_ATTACK_SECONDS,
  );
  gain.gain.exponentialRampToValueAtTime(DING_END_GAIN, endSeconds);

  oscillator.connect(gain);
  gain.connect(context.destination);

  oscillator.start(startSeconds);
  oscillator.stop(endSeconds);
}
