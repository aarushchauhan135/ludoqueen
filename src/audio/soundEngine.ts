import type { AudioSettings, CutSoundPayload, RoomPlayer } from '@shared/types';

class LudoSoundEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmSource: AudioBufferSourceNode | null = null;
  private isUnlocked = false;
  private preloadStarted = false;

  private buffers = new Map<string, AudioBuffer>();
  private playerCutBuffers = new Map<string, { dataUrl: string; buffer: AudioBuffer }>();
  private defaultCutFallbackAudio: HTMLAudioElement | null = null;

  private settings: AudioSettings = {
    bgmEnabled: true,
    bgmVolume: 0.35,
    sfxVolume: 0.85,
    customCutSound: null,
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.settings.sfxVolume;
      this.sfxGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.settings.bgmEnabled ? this.settings.bgmVolume : 0;
      this.bgmGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public getAudioContext(): AudioContext | null {
    return this.ensureContext();
  }

  public getSfxVolume(): number {
    return this.settings.sfxVolume;
  }

  public async unlock(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Retry on next gesture
      }
    }
    if (!this.isUnlocked) {
      try {
        // Silent 1-sample unlock for iOS Safari
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
        this.isUnlocked = true;
      } catch {
        // Ignore
      }
    }

    if (!this.preloadStarted) {
      this.preloadStarted = true;
      void this.preloadAllAssets();
    } else if (this.settings.bgmEnabled && !this.bgmSource) {
      this.startBgmIfReady();
    }
  }

  private async fetchAndDecode(url: string): Promise<AudioBuffer | null> {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const ab = await res.arrayBuffer();
      return await ctx.decodeAudioData(ab);
    } catch {
      return null;
    }
  }

  private async decodeDataUrl(dataUrl: string): Promise<AudioBuffer | null> {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    try {
      const res = await fetch(dataUrl);
      const ab = await res.arrayBuffer();
      return await ctx.decodeAudioData(ab);
    } catch {
      return null;
    }
  }

  public async preloadAllAssets(): Promise<void> {
    const files: Array<[string, string]> = [
      ['dice', '/sounds/dice-roll.wav'],
      ['pop', '/sounds/token-pop.wav'],
      ['safe', '/sounds/safe-chime.wav'],
      ['win', '/sounds/win-fanfare.wav'],
      ['default-cut', '/sounds/default-cut.mp3'],
      ['bgm', '/sounds/bgm-royal.wav'],
    ];

    if (typeof Audio !== 'undefined' && !this.defaultCutFallbackAudio) {
      this.defaultCutFallbackAudio = new Audio('/sounds/default-cut.mp3');
      this.defaultCutFallbackAudio.preload = 'auto';
    }

    await Promise.all(
      files.map(async ([key, url]) => {
        if (this.buffers.has(key)) return;
        const buf = await this.fetchAndDecode(url);
        if (buf) this.buffers.set(key, buf);
      })
    );

    if (this.settings.customCutSound?.dataUrl) {
      const buf = await this.decodeDataUrl(this.settings.customCutSound.dataUrl);
      if (buf) this.buffers.set('local-custom-cut', buf);
    }

    if (this.settings.bgmEnabled) {
      this.startBgmIfReady();
    }
  }

  public applySettings(next: AudioSettings): void {
    const prevCustom = this.settings.customCutSound?.dataUrl;
    this.settings = next;

    const ctx = this.ensureContext();
    if (ctx && this.sfxGain && this.bgmGain) {
      const now = ctx.currentTime;
      this.sfxGain.gain.setTargetAtTime(next.sfxVolume, now, 0.03);
      this.bgmGain.gain.setTargetAtTime(next.bgmEnabled ? next.bgmVolume : 0, now, 0.05);
    }

    if (next.bgmEnabled) {
      this.startBgmIfReady();
    } else {
      this.stopBgm();
    }

    if (next.customCutSound?.dataUrl && next.customCutSound.dataUrl !== prevCustom) {
      void this.decodeDataUrl(next.customCutSound.dataUrl).then((buf) => {
        if (buf) this.buffers.set('local-custom-cut', buf);
      });
    } else if (!next.customCutSound) {
      this.buffers.delete('local-custom-cut');
    }
  }

  private startBgmIfReady(): void {
    const ctx = this.ensureContext();
    const bgmBuf = this.buffers.get('bgm');
    if (!ctx || !this.bgmGain || !bgmBuf || this.bgmSource || !this.settings.bgmEnabled) return;
    if (ctx.state === 'suspended') return;

    try {
      const src = ctx.createBufferSource();
      src.buffer = bgmBuf;
      src.loop = true;
      src.connect(this.bgmGain);
      src.start(0);
      this.bgmSource = src;
    } catch {
      // Ignore
    }
  }

  private stopBgm(): void {
    if (this.bgmSource) {
      try {
        this.bgmSource.stop();
        this.bgmSource.disconnect();
      } catch {
        // Ignore
      }
      this.bgmSource = null;
    }
  }

  private playBuffer(buf: AudioBuffer | undefined, rate = 1.0, volumeScale = 1.0): boolean {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !buf) return false;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      if (volumeScale !== 1.0) {
        const g = ctx.createGain();
        g.gain.value = volumeScale;
        src.connect(g);
        g.connect(this.sfxGain);
      } else {
        src.connect(this.sfxGain);
      }
      src.start(0);
      return true;
    } catch {
      return false;
    }
  }

  public playDiceRoll(): void {
    void this.unlock();
    if (!this.playBuffer(this.buffers.get('dice'))) {
      this.synthFallbackClick(280);
    }
  }

  public playTokenPop(stepIndex = 0): void {
    void this.unlock();
    // Subtle pitch rise across consecutive tile hops just like Ludo King
    const rate = 0.96 + Math.min(stepIndex, 6) * 0.025;
    if (!this.playBuffer(this.buffers.get('pop'), rate, 0.95)) {
      this.synthFallbackClick(520 + stepIndex * 35);
    }
  }

  public playReverseTokenPop(stepIndex = 0): void {
    void this.unlock();
    // Lower-pitched reversed hop sound for backward movement
    const ctx = this.ensureContext();
    const rate = Math.max(0.55, 0.74 - Math.min(stepIndex, 6) * 0.025);
    if (!this.playBuffer(this.buffers.get('pop'), rate, 0.9)) {
      this.synthFallbackClick(310 - stepIndex * 18);
    }
    if (ctx && this.sfxGain) {
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.09);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.11);
      } catch {
        // Ignore
      }
    }
  }

  public playRuneFlip(): void {
    void this.unlock();
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    try {
      const now = ctx.currentTime;
      [660, 440, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.07);
        osc.frequency.exponentialRampToValueAtTime(freq * (i === 1 ? 1.5 : 0.72), now + i * 0.07 + 0.16);
        gain.gain.setValueAtTime(0.18, now + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.22);
        osc.connect(gain);
        gain.connect(this.sfxGain!);
        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.24);
      });
    } catch {
      // Ignore
    }
  }

  public playFreezeChains(): void {
    void this.unlock();
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    try {
      const now = ctx.currentTime;
      [1180, 1520, 920].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, now + i * 0.055);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + i * 0.055 + 0.22);
        gain.gain.setValueAtTime(0.09, now + i * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.28);
        osc.connect(gain);
        gain.connect(this.sfxGain!);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.3);
      });
    } catch {
      // Ignore
    }
  }

  public setBgmRate(rate = 1.0): void {
    const ctx = this.ctx;
    if (!ctx || !this.bgmSource) return;
    try {
      this.bgmSource.playbackRate.setTargetAtTime(Math.max(0.75, Math.min(1.5, rate)), ctx.currentTime, 0.25);
    } catch {
      // Ignore
    }
  }

  public playCasinoChime(): void {
    void this.unlock();
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    try {
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + i * 0.08);
        g.gain.setValueAtTime(0.22, now + i * 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.36);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(now + i * 0.08);
        osc.stop(now + i * 0.08 + 0.38);
      });
    } catch {
      // Ignore
    }
  }

  public playExplosionSfx(): void {
    void this.unlock();
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    try {
      const now = ctx.currentTime;
      // Low sub boom
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.42);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.5);
      // Filtered noise burst
      const bufSize = Math.floor(ctx.sampleRate * 0.35);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.24, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      noise.connect(ng);
      ng.connect(this.sfxGain);
      noise.start(now);
    } catch {
      // Ignore
    }
  }

  public playAlarmSfx(): void {
    void this.unlock();
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    try {
      const now = ctx.currentTime;
      [0, 0.16, 0.32].forEach((offset, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(i % 2 === 0 ? 880 : 620, now + offset);
        g.gain.setValueAtTime(0.18, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(now + offset);
        osc.stop(now + offset + 0.15);
      });
    } catch {
      // Ignore
    }
  }

  public playShieldSfx(): void {
    void this.unlock();
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    try {
      const now = ctx.currentTime;
      [440, 660, 1320].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + i * 0.04);
        g.gain.setValueAtTime(0.14, now + i * 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(now + i * 0.04);
        osc.stop(now + 0.48);
      });
    } catch {
      // Ignore
    }
  }

  public playGongSfx(): void {
    void this.unlock();
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    try {
      const now = ctx.currentTime;
      // Deep metallic temple gong harmonic stack for Culling "RULE #X ADDED"
      const freqs = [98, 146.8, 220, 311.1, 466.2];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f * 1.03, now);
        osc.frequency.exponentialRampToValueAtTime(f, now + 0.28);
        const amp = idx === 0 ? 0.34 : 0.14 / (idx + 0.5);
        gain.gain.setValueAtTime(amp, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.55);
        osc.connect(gain);
        gain.connect(this.sfxGain!);
        osc.start(now);
        osc.stop(now + 1.6);
      });
    } catch {
      // Ignore
    }
  }

  public playSafeChime(): void {
    void this.unlock();
    this.playBuffer(this.buffers.get('safe'), 1.0, 0.85);
  }

  public playWinFanfare(): void {
    void this.unlock();
    this.playBuffer(this.buffers.get('win'), 1.0, 0.95);
  }

  /**
   * Cache custom cut sound buffers for every player in an online room so playback is instant.
   */
  public async syncRoomCutSounds(players: RoomPlayer[]): Promise<void> {
    this.ensureContext();
    await Promise.all(
      players.map(async (p) => {
        if (!p.cutSound?.dataUrl) {
          this.playerCutBuffers.delete(p.id);
          return;
        }
        const existing = this.playerCutBuffers.get(p.id);
        if (existing && existing.dataUrl === p.cutSound.dataUrl) return;
        const buf = await this.decodeDataUrl(p.cutSound.dataUrl);
        if (buf) {
          this.playerCutBuffers.set(p.id, { dataUrl: p.cutSound.dataUrl, buffer: buf });
        }
      })
    );
  }

  /**
   * Play cut sound:
   * - Online mode: plays attackerId's equipped custom cut sound (or default-cut.mp3 if attacker uses default).
   * - Offline mode: plays local user's equipped custom cut sound (or default-cut.mp3) when human cuts, or default for bots.
   */
  public playCutSound(options?: { attackerId?: string | null; isOfflineHuman?: boolean }): void {
    void this.unlock();

    if (options?.attackerId) {
      const roomCustom = this.playerCutBuffers.get(options.attackerId);
      if (roomCustom) {
        this.playBuffer(roomCustom.buffer, 1.0, 1.0);
        return;
      }
    }

    if (options?.isOfflineHuman && this.buffers.has('local-custom-cut')) {
      this.playBuffer(this.buffers.get('local-custom-cut'), 1.0, 1.0);
      return;
    }

    if (!this.playBuffer(this.buffers.get('default-cut'), 1.0, 1.0)) {
      if (this.defaultCutFallbackAudio) {
        this.defaultCutFallbackAudio.volume = this.settings.sfxVolume;
        this.defaultCutFallbackAudio.currentTime = 0;
        void this.defaultCutFallbackAudio.play().catch(() => {});
      }
    }
  }

  public async previewLocalCutSound(custom?: CutSoundPayload | null): Promise<void> {
    await this.unlock();
    if (custom?.dataUrl) {
      const buf = await this.decodeDataUrl(custom.dataUrl);
      if (buf) {
        this.playBuffer(buf, 1.0, 1.0);
        return;
      }
    }
    this.playCutSound();
  }

  public async validateAndEncodeCustomCutSound(file: File): Promise<CutSoundPayload> {
    const allowedExt = /\.(mp3|wav|ogg|m4a|mpeg)$/i;
    if (!file.type.startsWith('audio/') && !allowedExt.test(file.name)) {
      throw new Error('Please upload an .mp3, .wav, or .ogg audio file.');
    }
    if (file.size > 1_800_000) {
      throw new Error('Audio file is too large (max 1.8 MB). Please use a short clip up to 6 seconds.');
    }

    await this.unlock();
    const ctx = this.ensureContext();
    if (!ctx) {
      throw new Error('Web Audio API is unavailable in this browser.');
    }

    const arrayBuf = await file.arrayBuffer();
    let decoded: AudioBuffer;
    try {
      decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
    } catch {
      throw new Error('Could not decode this audio file. Try a standard MP3, WAV, or OGG file.');
    }

    if (decoded.duration > 6.6) {
      throw new Error(`Cut sound is ${decoded.duration.toFixed(1)}s long. Please keep it within 6.5 seconds.`);
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read audio file.'));
      reader.readAsDataURL(file);
    });

    this.buffers.set('local-custom-cut', decoded);

    return {
      name: file.name.slice(0, 60),
      dataUrl,
    };
  }

  private synthFallbackClick(freq: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.4, ctx.currentTime + 0.04);
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start();
      osc.stop(ctx.currentTime + 0.07);
    } catch {
      // Ignore
    }
  }
}

export const soundEngine = new LudoSoundEngine();
