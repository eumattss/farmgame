/**
 * Efeitos sonoros procedurais leves (Web Audio API) com variação sutil de pitch.
 */
export class SfxPlayer {
  private ctx: AudioContext | null = null;

  private ensure_context(): AudioContext | null {
    if (typeof window === "undefined" || !("AudioContext" in window)) {
      return null;
    }
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private play_tone(
    freq_start: number,
    freq_end: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensure_context();
    if (!ctx) return;

    const pitch_jitter = 0.93 + Math.random() * 0.14;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq_start * pitch_jitter, now);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(30, freq_end * pitch_jitter),
      now + duration
    );

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  play_obstacle_hit(obstacle_id: string): void {
    if (obstacle_id === "rock") {
      this.play_tone(780, 420, 0.09, "triangle", 0.12);
    } else if (obstacle_id === "bush") {
      this.play_tone(320, 180, 0.08, "sine", 0.1);
    } else {
      this.play_tone(210, 95, 0.1, "triangle", 0.16);
    }
  }

  play_obstacle_cleared(): void {
    this.play_tone(380, 560, 0.11, "triangle", 0.12, 0);
    this.play_tone(560, 740, 0.12, "sine", 0.1, 0.06);
  }

  play_road_placed(): void {
    this.play_tone(180, 260, 0.09, "sine", 0.12);
  }

  play_plant(): void {
    this.play_tone(260, 420, 0.07, "sine", 0.1);
  }

  play_water(): void {
    this.play_tone(520, 340, 0.09, "sine", 0.08);
    this.play_tone(640, 480, 0.07, "sine", 0.06, 0.03);
  }

  play_harvest(): void {
    this.play_tone(460, 680, 0.08, "triangle", 0.12, 0);
    this.play_tone(680, 920, 0.1, "sine", 0.09, 0.04);
  }

  play_plot_unlocked(): void {
    this.play_tone(523.25, 523.25, 0.16, "triangle", 0.13, 0);
    this.play_tone(659.25, 659.25, 0.16, "triangle", 0.13, 0.09);
    this.play_tone(783.99, 1046.5, 0.28, "triangle", 0.15, 0.18);
  }

  play_error(): void {
    this.play_tone(190, 130, 0.12, "sawtooth", 0.07);
  }
}
