/**
 * Web Audio API synthesized sound effects — zero external audio assets required.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.85;
  private vibrationEnabled = true;

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(volume01: number) {
    this.volume = Math.max(0, Math.min(1, volume01));
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVibrationEnabled(enabled: boolean) {
    this.vibrationEnabled = enabled;
  }

  public vibrate(ms = 10) {
    if (!this.vibrationEnabled || typeof navigator === 'undefined') return;
    try {
      navigator.vibrate?.(ms);
    } catch {
      // Ignore vibration blocks
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted || this.volume <= 0 || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.12,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    const scaledVol = Math.max(0.0001, volume * this.volume);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(scaledVol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Tactile UI pop */
  public playPop() {
    this.vibrate(8);
    this.playTone(460, 0.075, 'triangle', 0.1, 0, 680);
  }

  /** Crisp filtered noise burst mimicking paper folding / rustling */
  public playPaperRustle() {
    this.vibrate(10);
    const ctx = this.getContext();
    if (!ctx) return;

    const duration = 0.16;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i += 1) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.45;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, ctx.currentTime);
    filter.Q.setValueAtTime(1.4, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22 * this.volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  /** Claiming a folded chit */
  public playChitClaim() {
    this.playPaperRustle();
    this.playTone(523.25, 0.1, 'triangle', 0.09, 0.04, 659.25);
  }

  /** Police badge reveal whistle / siren pulse */
  public playPoliceReveal() {
    this.playTone(620, 0.14, 'triangle', 0.12, 0, 880);
    this.playTone(880, 0.14, 'triangle', 0.12, 0.14, 660);
    this.playTone(660, 0.18, 'triangle', 0.12, 0.28, 940);
  }

  /** Police caught the Kallan */
  public playCatchSuccess() {
    this.playTone(523.25, 0.12, 'triangle', 0.12, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.12, 0.09);
    this.playTone(783.99, 0.16, 'triangle', 0.12, 0.18);
    this.playTone(1046.5, 0.28, 'sine', 0.13, 0.27);
  }

  /** Police accused the wrong person — comical Ayyo slide */
  public playCatchMiss() {
    this.playTone(440, 0.16, 'sawtooth', 0.07, 0, 310);
    this.playTone(300, 0.26, 'triangle', 0.1, 0.14, 175);
  }

  /** Subtle countdown tick */
  public playTick() {
    this.playTone(780, 0.04, 'sine', 0.05, 0);
  }

  /** Reaction bar bubble */
  public playReaction() {
    this.playTone(540, 0.08, 'sine', 0.08, 0, 820);
  }

  /** Celebratory podium fanfare */
  public playFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, 'triangle', 0.11, idx * 0.09);
    });
  }

  /** Ballpoint pen ink stroke for Kattakali */
  public playInkStroke() {
    this.playTone(340, 0.06, 'triangle', 0.09, 0, 520);
  }

  /** Box captured chime for Kattakali */
  public playBoxClaim() {
    this.playTone(587.33, 0.1, 'triangle', 0.11, 0);
    this.playTone(880, 0.16, 'sine', 0.12, 0.07);
  }

  /** Spinning letter wheel tick */
  public playWheelTick() {
    this.playTone(680, 0.03, 'square', 0.04, 0, 420);
  }

  /** Bat-on-ball knock for Hand Cricket (extra sparkle for 4 or 6) */
  public playCricketHit(runs: number) {
    this.playTone(220, 0.08, 'triangle', 0.14, 0, 120);
    if (runs >= 6) {
      this.playTone(523.25, 0.12, 'triangle', 0.11, 0.05);
      this.playTone(783.99, 0.14, 'triangle', 0.11, 0.13);
      this.playTone(1046.5, 0.24, 'sine', 0.12, 0.21);
    } else if (runs === 4) {
      this.playTone(587.33, 0.12, 'triangle', 0.1, 0.05);
      this.playTone(880, 0.2, 'sine', 0.11, 0.13);
    } else {
      this.playTone(440 + runs * 45, 0.09, 'sine', 0.08, 0.04);
    }
  }

  /** Wicket rattle / OUT cue for Hand Cricket */
  public playWicketOut() {
    this.playTone(380, 0.14, 'sawtooth', 0.09, 0, 220);
    this.playTone(240, 0.28, 'triangle', 0.12, 0.12, 110);
  }

  /** Coir rope pull tension thud for Vadamvali */
  public playRopePull(power = false) {
    this.playTone(power ? 260 : 185, 0.08, 'triangle', power ? 0.14 : 0.09, 0, power ? 380 : 135);
    if (power) {
      this.playTone(520, 0.09, 'sine', 0.08, 0.04, 680);
    }
  }

  /** Single Manjadi seed drop into wooden pit */
  public playSeedDrop() {
    this.playTone(540 + Math.random() * 110, 0.045, 'triangle', 0.07, 0, 420);
  }

  /** Capturing Manjadi seeds into wooden store */
  public playSeedCapture() {
    this.playTone(523.25, 0.09, 'triangle', 0.11, 0);
    this.playTone(659.25, 0.11, 'triangle', 0.11, 0.06);
    this.playTone(783.99, 0.16, 'sine', 0.12, 0.12);
  }

  /** Correct guess chime for Varayum Oohavum */
  public playGuessCorrect() {
    this.playTone(659.25, 0.09, 'triangle', 0.11, 0);
    this.playTone(987.77, 0.18, 'sine', 0.12, 0.08);
  }

  /** Connect 4 disc drop clack */
  public playDiscDrop() {
    this.playTone(320, 0.07, 'triangle', 0.12, 0, 170);
    this.playTone(210, 0.06, 'sine', 0.09, 0.05, 140);
  }

  /** Battleship cannon hit explosion */
  public playCannonHit() {
    this.playTone(180, 0.16, 'sawtooth', 0.12, 0, 75);
    this.playTone(520, 0.12, 'triangle', 0.1, 0.04, 240);
  }

  /** Battleship ink-water splash miss */
  public playCannonSplash() {
    this.playTone(460, 0.1, 'sine', 0.08, 0, 260);
  }

  /** Word Chain heart lost buzz */
  public playEliminate() {
    this.playTone(280, 0.14, 'sawtooth', 0.08, 0, 140);
    this.playTone(170, 0.22, 'triangle', 0.1, 0.1, 95);
  }

  /** Card flip paper snap */
  public playFlipCard() {
    this.playTone(390, 0.06, 'triangle', 0.08, 0, 560);
  }

  /** Bomb ink-splat explosion for Minesweeper Duel */
  public playBombSplat() {
    this.playTone(140, 0.2, 'sawtooth', 0.13, 0, 55);
    this.playTone(220, 0.15, 'square', 0.07, 0.03, 75);
  }

  /** Thumb war pin strike thud */
  public playPinStrike() {
    this.playTone(250, 0.11, 'triangle', 0.14, 0, 110);
    this.playTone(520, 0.09, 'sine', 0.09, 0.05, 720);
  }

  /** Cowrie shell clatter for Ashtapadam */
  public playCowrieToss() {
    this.playTone(720, 0.04, 'triangle', 0.09, 0, 520);
    this.playTone(860, 0.04, 'triangle', 0.09, 0.05, 610);
    this.playTone(640, 0.05, 'triangle', 0.09, 0.1, 480);
  }

  /** Air hockey puck hit */
  public playHockeyHit() {
    this.playTone(300, 0.045, 'triangle', 0.1, 0, 180);
  }

  /** Air hockey goal horn */
  public playHockeyGoal() {
    this.playTone(440, 0.14, 'triangle', 0.13, 0);
    this.playTone(554.37, 0.14, 'triangle', 0.13, 0.1);
    this.playTone(659.25, 0.24, 'sine', 0.14, 0.2);
  }

  /** Snake fruit crunch */
  public playFruitEat() {
    this.playTone(520, 0.06, 'sine', 0.1, 0, 880);
  }

  /** Musical note for Pattern Echo pads */
  public playNote(freq: number, duration = 0.24) {
    this.playTone(freq, duration, 'triangle', 0.14, 0);
  }

  /** Funny descending cartoon slide whistle for Snake bite ("അയ്യോ!") */
  public playSnakeBite() {
    this.playTone(760, 0.36, 'sawtooth', 0.085, 0, 145);
    this.playTone(460, 0.28, 'triangle', 0.1, 0.1, 110);
    if (this.vibrationEnabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([60, 40, 80]);
      } catch {
        // Ignore unsupported vibration
      }
    }
  }

  /** Cheerful ascending xylophone arpeggio for Ladder climb */
  public playLadderClimb() {
    const notes = [523.25, 587.33, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.12, 'triangle', 0.11, idx * 0.055);
    });
  }

  /** Short playful two-tone siren chirp when Police catches Kallan */
  public playPoliceSiren() {
    this.playTone(740, 0.12, 'triangle', 0.11, 0, 980);
    this.playTone(980, 0.12, 'triangle', 0.11, 0.12, 740);
    this.playTone(740, 0.14, 'triangle', 0.11, 0.24, 1040);
  }

  /** Energetic Chenda percussion roll on match victory */
  public playVictoryChenda() {
    [0, 0.07, 0.14, 0.22, 0.31].forEach((offset, idx) => {
      this.playTone(idx % 2 === 0 ? 190 : 260, 0.08, 'triangle', 0.16, offset, 110);
    });
    this.playFanfare();
  }

  /** Playful boing/pop sound for quick Malayalam reaction chips */
  public playReactionPop() {
    this.playTone(420, 0.11, 'sine', 0.12, 0, 860);
    this.playTone(620, 0.08, 'triangle', 0.08, 0.06, 940);
  }
}

export const soundEngine = new SoundEngine();
