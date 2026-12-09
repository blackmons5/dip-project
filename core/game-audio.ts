const sounds = {
  tick: [[950, 0, 0.035, 0.025]],
  tock: [[650, 0, 0.035, 0.025]],
  submitted: [[660, 0, 0.075, 0.07]],
  correct: [
    [523, 0, 0.13, 0.09],
    [659, 0.09, 0.15, 0.09],
    [784, 0.18, 0.22, 0.09],
  ],
  incorrect: [
    [392, 0, 0.12, 0.07],
    [294, 0.09, 0.2, 0.07],
  ],
  reveal: [
    [523, 0, 0.12, 0.08],
    [698, 0.1, 0.19, 0.08],
  ],
} as const;

let context: AudioContext | undefined;

// Start audio during the player's or host's click to respect autoplay rules.
export async function enableGameAudio() {
  try {
    context ??= new AudioContext();
    if (context.state !== "running") await context.resume();
  } catch {
    // Gameplay continues when audio is unavailable or blocked.
  }
}

export function playGameSound(cue: keyof typeof sounds) {
  const audio = context;
  if (!audio || audio.state !== "running") return;

  const start = audio.currentTime;
  for (const [frequency, offset, duration, volume] of sounds[cue]) {
    const from = start + offset;
    const to = from + duration;
    const note = audio.createOscillator();
    const gain = audio.createGain();

    note.type = "triangle";
    note.frequency.value = frequency;
    gain.gain.setValueAtTime(0.001, from);
    gain.gain.linearRampToValueAtTime(volume, from + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, to);
    note.connect(gain);
    gain.connect(audio.destination);
    note.onended = () => {
      note.disconnect();
      gain.disconnect();
    };
    note.start(from);
    note.stop(to);
  }
}
