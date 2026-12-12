import type { MusicMood } from '../types/lovio';

class AmbientMusicPlayer {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private playing = false;

  public start(mood: MusicMood) {
    if (mood === 'none') return;
    this.stop();
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.playing = true;

      const progressions: Record<Exclude<MusicMood, 'none'>, number[][]> = {
        waltz: [
          [261.63, 329.63, 392.0, 493.88], // Cmaj7
          [220.0, 261.63, 329.63, 392.0], // Am7
          [174.61, 220.0, 261.63, 329.63], // Fmaj7
          [196.0, 246.94, 293.66, 392.0], // G6
        ],
        lullaby: [
          [293.66, 349.23, 440.0, 523.25], // Dm7
          [196.0, 246.94, 349.23, 440.0], // G9
          [261.63, 329.63, 392.0, 523.25], // Cmaj7
          [220.0, 261.63, 329.63, 440.0], // Am
        ],
        twilight: [
          [246.94, 293.66, 369.99, 440.0], // Bm7
          [196.0, 246.94, 293.66, 369.99], // Gmaj7
          [220.0, 277.18, 329.63, 440.0], // A
          [185.0, 220.0, 277.18, 369.99], // F#m
        ],
      };

      const chords = progressions[mood];
      let step = 0;

      const playNext = () => {
        if (!this.ctx || !this.playing) return;
        const chord = chords[step % chords.length];
        step += 1;
        const now = this.ctx.currentTime;

        chord.forEach((freq, idx) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = idx === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.14);

          gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
          gain.gain.exponentialRampToValueAtTime(0.035, now + idx * 0.14 + 0.35);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 2.5);

          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now + idx * 0.14);
          osc.stop(now + idx * 0.14 + 2.6);
        });
      };

      playNext();
      this.timer = window.setInterval(playNext, 2600);
    } catch {
      this.playing = false;
    }
  }

  public stop() {
    this.playing = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  public isPlaying() {
    return this.playing;
  }
}

export const ambientPlayer = new AmbientMusicPlayer();
