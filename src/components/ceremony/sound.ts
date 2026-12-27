// Sons da cerimônia gerados na hora (Web Audio), sem arquivos.

export type CeremonySound = {
  play(sound: "drumroll" | "fanfare"): void;
  stop(): void;
  /** De 0 a 1; vale também para o som que já está tocando. */
  setVolume(volume: number): void;
  close(): void;
};

/** Criar no clique que começa a cerimônia. Sem Web Audio, não faz nada. */
export function createCeremonySound(volume: number): CeremonySound {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  try {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = volume;
    master.connect(context.destination);
  } catch {
    context = null;
  }
  // Saída do som em andamento: desligá-la cala também o que ainda ia tocar.
  let output: GainNode | null = null;

  function tone(
    audio: AudioContext,
    to: GainNode,
    frequency: number,
    delay: number,
    duration: number,
    type: OscillatorType,
    volume: number,
  ) {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const start = audio.currentTime + delay;
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain);
    gain.connect(to);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }

  function stop() {
    output?.disconnect();
    output = null;
  }

  return {
    play(sound) {
      stop();
      if (!context || !master) return;
      void context.resume().catch(() => {});
      output = context.createGain();
      output.connect(master);
      if (sound === "drumroll") {
        for (let i = 0; i < 36; i++) {
          tone(context, output, 90 + (i % 2) * 14, i * 0.07, 0.09, "triangle", 0.08 + i * 0.006);
        }
      } else {
        [523, 659, 784, 1047].forEach((frequency, i) =>
          tone(context!, output!, frequency, i * 0.11, 0.7, "square", 0.07),
        );
      }
    },
    stop,
    setVolume(next) {
      if (master) master.gain.value = next;
    },
    close() {
      stop();
      void context?.close().catch(() => {});
      context = null;
    },
  };
}
