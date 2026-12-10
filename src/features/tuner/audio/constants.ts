// The raw input, with no voice processing. Echo cancellation, noise suppression and automatic gain
// are made for speech and distort a sustained guitar note. On iOS, `echoCancellation: false` is also
// what selects the non-voice-processed microphone.
export const MICROPHONE_CONSTRAINTS = {
  audio: {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
  },
  video: false,
} as const satisfies MediaStreamConstraints;

// Samples per analysed frame. At 44.1 and 48 kHz this holds two periods of the lowest pitch the
// detector looks for, which is what it needs to compare one period with the next.
export const ANALYSER_FFT_SIZE = 2048;

// The ding that confirms a string is in tune: a short, soft bell. E6 is two octaves above the high
// E string, high enough to stand out over a ringing guitar.
export const DING_FREQUENCY_HZ = 1318.51;
// A fade-in this short still sounds instant, and avoids the click of a tone that starts at full
// volume.
export const DING_ATTACK_SECONDS = 0.01;
export const DING_DURATION_SECONDS = 0.4;
// Out of 1, the full volume. The ding should confirm, not startle.
export const DING_PEAK_GAIN = 0.3;
// Where the fade-out ends. An exponential ramp cannot reach 0, and this is already inaudible.
export const DING_END_GAIN = 0.001;
