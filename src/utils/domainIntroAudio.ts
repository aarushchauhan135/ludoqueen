import type { DomainIntroThemeId } from '@shared/constants';
import { soundEngine } from '@/audio/soundEngine';

export interface DomainAudioHandle {
  stop: () => void;
  contextState: AudioContextState | 'unavailable';
}

let cachedNoiseBuf: AudioBuffer | null = null;
let cachedNoiseRate = 0;
let cachedHallIr: AudioBuffer | null = null;
let cachedHallRate = 0;

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuf && cachedNoiseRate === ctx.sampleRate) {
    return cachedNoiseBuf;
  }
  const length = Math.floor(ctx.sampleRate * 3.0);
  const buf = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }
  cachedNoiseBuf = buf;
  cachedNoiseRate = ctx.sampleRate;
  return buf;
}

function getHallReverbIr(ctx: AudioContext): AudioBuffer {
  if (cachedHallIr && cachedHallRate === ctx.sampleRate) {
    return cachedHallIr;
  }
  const duration = 2.6;
  const length = Math.floor(ctx.sampleRate * duration);
  const buf = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const n = i / length;
      const env = Math.pow(1 - n, 2.55) * (i < 420 ? i / 420 : 1);
      // Slight stereo decorrelation
      data[i] = (Math.random() * 2 - 1) * env;
    }
  }
  cachedHallIr = buf;
  cachedHallRate = ctx.sampleRate;
  return buf;
}

function makeSoftClipCurve(amount = 3.2): Float32Array<ArrayBuffer> {
  const n = 512;
  const ab = new ArrayBuffer(n * 4);
  const curve = new Float32Array(ab);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  return curve;
}

export function getDomainAudioState(): AudioContextState | 'unavailable' {
  const ctx = soundEngine.getAudioContext();
  return ctx ? ctx.state : 'unavailable';
}

export function isDomainAudioSuspended(): boolean {
  const state = getDomainAudioState();
  return state === 'suspended';
}

export async function unlockDomainAudio(): Promise<AudioContextState | 'unavailable'> {
  await soundEngine.unlock();
  return getDomainAudioState();
}

interface CueScheduler {
  ctx: AudioContext;
  dry: GainNode;
  wet: GainNode;
  t0: number;
  offset: number;
  nodes: AudioNode[];
  track: <T extends AudioNode>(node: T) => T;
  panNode: (pan: number) => AudioNode;
  scheduleOsc: (opts: {
    start: number;
    end: number;
    type: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    peak: number;
    attack?: number;
    decay?: number;
    wet?: number;
    pan?: number;
    expFreq?: boolean;
  }) => void;
  scheduleNoise: (opts: {
    start: number;
    end: number;
    filterType: BiquadFilterType;
    freqStart: number;
    freqEnd?: number;
    q?: number;
    peak: number;
    attack?: number;
    wet?: number;
    pan?: number;
    drive?: boolean;
    noiseOffset?: number;
  }) => void;
}

function createScheduler(
  ctx: AudioContext,
  dry: GainNode,
  wet: GainNode,
  offsetSec: number
): CueScheduler {
  const nodes: AudioNode[] = [];
  const t0 = ctx.currentTime + 0.015;
  const track = <T extends AudioNode>(node: T): T => {
    nodes.push(node);
    return node;
  };
  const panNode = (pan: number): AudioNode => {
    if (typeof ctx.createStereoPanner === 'function') {
      const p = track(ctx.createStereoPanner());
      p.pan.value = Math.max(-1, Math.min(1, pan));
      return p;
    }
    const g = track(ctx.createGain());
    g.gain.value = 1;
    return g;
  };

  const toCtxTime = (cueSec: number) => t0 + Math.max(0, cueSec - offsetSec);

  const scheduleOsc: CueScheduler['scheduleOsc'] = (opts) => {
    if (opts.end <= offsetSec + 0.01) return;
    const isMidCue = opts.start < offsetSec;
    const s = toCtxTime(opts.start);
    const e = toCtxTime(opts.end);
    const dur = Math.max(0.02, e - s);
    const atk = Math.min(isMidCue ? 0.02 : (opts.attack ?? 0.012), dur * 0.45);

    const osc = track(ctx.createOscillator());
    const gain = track(ctx.createGain());
    const out = panNode(opts.pan ?? 0);

    osc.type = opts.type;
    const startFreq = opts.freqStart;
    const endFreq = opts.freqEnd ?? startFreq;
    if (isMidCue && opts.freqEnd !== undefined) {
      const frac = Math.min(1, (offsetSec - opts.start) / Math.max(0.01, opts.end - opts.start));
      const cur = opts.expFreq !== false
        ? startFreq * Math.pow(Math.max(1, endFreq) / Math.max(1, startFreq), frac)
        : startFreq + (endFreq - startFreq) * frac;
      osc.frequency.setValueAtTime(Math.max(18, cur), s);
    } else {
      osc.frequency.setValueAtTime(Math.max(18, startFreq), s);
    }
    if (opts.freqEnd !== undefined && Math.abs(endFreq - startFreq) > 0.2) {
      if (opts.expFreq !== false && startFreq > 10 && endFreq > 10) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(18, endFreq), e);
      } else {
        osc.frequency.linearRampToValueAtTime(Math.max(18, endFreq), e);
      }
    }

    gain.gain.setValueAtTime(0.0001, s);
    gain.gain.linearRampToValueAtTime(opts.peak, s + atk);
    if (opts.decay !== undefined) {
      const dEnd = Math.min(e, s + atk + opts.decay);
      gain.gain.exponentialRampToValueAtTime(0.0001, Math.max(s + atk + 0.01, dEnd));
    } else {
      gain.gain.exponentialRampToValueAtTime(0.0001, Math.max(s + atk + 0.01, e));
    }

    osc.connect(gain);
    gain.connect(out);
    out.connect(dry);

    if (opts.wet && opts.wet > 0) {
      const send = track(ctx.createGain());
      send.gain.value = opts.wet;
      out.connect(send);
      send.connect(wet);
    }

    osc.start(s);
    osc.stop(e + 0.04);
  };

  const scheduleNoise: CueScheduler['scheduleNoise'] = (opts) => {
    if (opts.end <= offsetSec + 0.01) return;
    const isMidCue = opts.start < offsetSec;
    const s = toCtxTime(opts.start);
    const e = toCtxTime(opts.end);
    const dur = Math.max(0.02, e - s);
    const atk = Math.min(isMidCue ? 0.015 : (opts.attack ?? 0.008), dur * 0.45);

    const src = track(ctx.createBufferSource());
    src.buffer = getNoiseBuffer(ctx);
    const filter = track(ctx.createBiquadFilter());
    filter.type = opts.filterType;
    filter.Q.value = opts.q ?? 2.0;
    const startFreq = Math.max(40, opts.freqStart);
    const endFreq = Math.max(40, opts.freqEnd ?? startFreq);
    filter.frequency.setValueAtTime(startFreq, s);
    if (opts.freqEnd !== undefined && Math.abs(endFreq - startFreq) > 5) {
      filter.frequency.exponentialRampToValueAtTime(endFreq, e);
    }

    const gain = track(ctx.createGain());
    gain.gain.setValueAtTime(0.0001, s);
    gain.gain.linearRampToValueAtTime(opts.peak, s + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, Math.max(s + atk + 0.01, e));

    const out = panNode(opts.pan ?? 0);

    src.connect(filter);
    if (opts.drive) {
      const shaper = track(ctx.createWaveShaper());
      shaper.curve = makeSoftClipCurve(4.2);
      filter.connect(shaper);
      shaper.connect(gain);
    } else {
      filter.connect(gain);
    }
    gain.connect(out);
    out.connect(dry);

    if (opts.wet && opts.wet > 0) {
      const send = track(ctx.createGain());
      send.gain.value = opts.wet;
      out.connect(send);
      send.connect(wet);
    }

    src.start(s, (opts.noiseOffset ?? Math.random() * 1.4) % 1.8, dur + 0.05);
    src.stop(e + 0.04);
  };

  return { ctx, dry, wet, t0, offset: offsetSec, nodes, track, panNode, scheduleOsc, scheduleNoise };
}

function scheduleMalevolentShrine(s: CueScheduler): void {
  // 0.0s–1.1s: Deep resonant sub-bass drop + ominous air rush as hands glide in
  s.scheduleOsc({
    start: 0.0,
    end: 1.25,
    type: 'sine',
    freqStart: 96,
    freqEnd: 34,
    peak: 0.56,
    attack: 0.04,
    wet: 0.25,
  });
  s.scheduleOsc({
    start: 0.0,
    end: 1.15,
    type: 'triangle',
    freqStart: 144,
    freqEnd: 51,
    peak: 0.14,
    attack: 0.06,
    wet: 0.35,
  });
  s.scheduleNoise({
    start: 0.05,
    end: 1.0,
    filterType: 'bandpass',
    freqStart: 190,
    freqEnd: 680,
    q: 1.6,
    peak: 0.09,
    attack: 0.3,
    wet: 0.2,
    pan: -0.5,
  });
  s.scheduleNoise({
    start: 0.05,
    end: 1.0,
    filterType: 'bandpass',
    freqStart: 190,
    freqEnd: 680,
    q: 1.6,
    peak: 0.09,
    attack: 0.3,
    wet: 0.2,
    pan: 0.5,
  });

  // 0.96s: Crisp Enmaten mudra hand clasp snap
  s.scheduleNoise({
    start: 0.95,
    end: 1.12,
    filterType: 'bandpass',
    freqStart: 1450,
    freqEnd: 620,
    q: 2.2,
    peak: 0.34,
    attack: 0.004,
    wet: 0.38,
  });
  s.scheduleOsc({
    start: 0.95,
    end: 1.32,
    type: 'sine',
    freqStart: 155,
    freqEnd: 46,
    peak: 0.42,
    attack: 0.006,
    wet: 0.2,
  });

  // 1.1s–2.3s: Ringing brass bonsho temple bell / gong with inharmonic beating partials
  const bellBase = 116.54; // Bb2
  const partials: Array<[number, number, number, number]> = [
    [1.0, 0.42, 3.1, 0],
    [1.006, 0.19, 2.8, 0.35],
    [2.0, 0.21, 2.4, -0.35],
    [2.756, 0.15, 2.0, 0.5],
    [4.07, 0.1, 1.55, -0.5],
    [5.43, 0.06, 1.15, 0.25],
  ];
  for (const [ratio, amp, dur, pan] of partials) {
    s.scheduleOsc({
      start: 1.1,
      end: 1.1 + dur,
      type: ratio === 1.0 ? 'sine' : 'triangle',
      freqStart: bellBase * ratio * 1.022,
      freqEnd: bellBase * ratio,
      peak: amp,
      attack: 0.014,
      wet: 0.65,
      pan,
    });
  }
  // Gong strike transient
  s.scheduleNoise({
    start: 1.09,
    end: 1.36,
    filterType: 'bandpass',
    freqStart: 920,
    freqEnd: 280,
    q: 1.4,
    peak: 0.22,
    attack: 0.005,
    wet: 0.5,
  });

  // 2.3s–3.5s: Demonic jaws materialization rumble + menacing clamp snap at 3.18s
  s.scheduleOsc({
    start: 2.3,
    end: 3.18,
    type: 'sawtooth',
    freqStart: 58,
    freqEnd: 92,
    peak: 0.11,
    attack: 0.35,
    wet: 0.3,
  });
  s.scheduleNoise({
    start: 2.32,
    end: 3.12,
    filterType: 'lowpass',
    freqStart: 220,
    freqEnd: 620,
    q: 3.2,
    peak: 0.14,
    attack: 0.3,
    wet: 0.35,
  });
  // Violent jaw CLAMP shut at 3.16s
  s.scheduleOsc({
    start: 3.16,
    end: 3.55,
    type: 'sine',
    freqStart: 190,
    freqEnd: 38,
    peak: 0.58,
    attack: 0.004,
    wet: 0.3,
  });
  s.scheduleNoise({
    start: 3.16,
    end: 3.36,
    filterType: 'highpass',
    freqStart: 1100,
    freqEnd: 3600,
    q: 1.2,
    peak: 0.44,
    attack: 0.003,
    wet: 0.45,
    drive: true,
  });
  s.scheduleNoise({
    start: 3.17,
    end: 3.3,
    filterType: 'bandpass',
    freqStart: 2600,
    freqEnd: 900,
    q: 3.0,
    peak: 0.32,
    attack: 0.002,
    wet: 0.3,
  });

  // 3.5s–4.5s: Crisp high-velocity metallic slash sweeps (left-down & right-up tear)
  const slashes: Array<[number, number, number, number, number]> = [
    [3.52, 3.86, 480, 4200, -0.75],
    [3.68, 4.02, 5200, 620, 0.75],
    [4.04, 4.38, 720, 5600, -0.5],
    [4.2, 4.48, 6000, 820, 0.55],
  ];
  for (const [st, en, f1, f2, pan] of slashes) {
    s.scheduleNoise({
      start: st,
      end: en,
      filterType: 'bandpass',
      freqStart: f1,
      freqEnd: f2,
      q: 4.5,
      peak: 0.32,
      attack: 0.02,
      wet: 0.45,
      pan,
      drive: true,
    });
    s.scheduleOsc({
      start: st + 0.01,
      end: en + 0.08,
      type: 'sawtooth',
      freqStart: Math.max(220, f1 * 0.42),
      freqEnd: Math.max(180, f2 * 0.32),
      peak: 0.08,
      attack: 0.012,
      wet: 0.5,
      pan,
    });
  }

  // 4.5s–5.2s: Thunderous crimson impact crack (sakuga impact frame)
  s.scheduleOsc({
    start: 4.5,
    end: 5.55,
    type: 'sine',
    freqStart: 135,
    freqEnd: 29,
    peak: 0.72,
    attack: 0.004,
    wet: 0.4,
  });
  s.scheduleOsc({
    start: 4.5,
    end: 5.2,
    type: 'sawtooth',
    freqStart: 220,
    freqEnd: 48,
    peak: 0.16,
    attack: 0.005,
    wet: 0.5,
  });
  s.scheduleNoise({
    start: 4.5,
    end: 5.18,
    filterType: 'lowpass',
    freqStart: 7800,
    freqEnd: 340,
    q: 0.9,
    peak: 0.48,
    attack: 0.003,
    wet: 0.55,
    drive: true,
  });
  // Secondary diagonal slash sparks at 4.86s & 5.02s
  s.scheduleNoise({
    start: 4.84,
    end: 5.16,
    filterType: 'bandpass',
    freqStart: 1600,
    freqEnd: 6800,
    q: 5.0,
    peak: 0.28,
    attack: 0.008,
    wet: 0.5,
    pan: -0.65,
  });
  s.scheduleNoise({
    start: 4.98,
    end: 5.28,
    filterType: 'bandpass',
    freqStart: 6400,
    freqEnd: 1400,
    q: 5.0,
    peak: 0.28,
    attack: 0.008,
    wet: 0.5,
    pan: 0.65,
  });

  // 5.2s–6.5s: Blazing crimson shrine wind sustain & final clean slice reveal
  s.scheduleOsc({
    start: 5.2,
    end: 6.48,
    type: 'sine',
    freqStart: 58.27, // Bb1
    freqEnd: 55.0,
    peak: 0.28,
    attack: 0.08,
    wet: 0.6,
  });
  s.scheduleOsc({
    start: 5.22,
    end: 6.42,
    type: 'triangle',
    freqStart: 174.61, // F3
    freqEnd: 174.61,
    peak: 0.09,
    attack: 0.25,
    wet: 0.72,
    pan: -0.3,
  });
  s.scheduleNoise({
    start: 5.88,
    end: 6.38,
    filterType: 'bandpass',
    freqStart: 420,
    freqEnd: 3600,
    q: 2.6,
    peak: 0.18,
    attack: 0.03,
    wet: 0.5,
  });
}

function scheduleInfiniteVoid(s: CueScheduler): void {
  // 0.0s–1.3s: Bright crystalline harmonic chimes (Lydian sparkle)
  const introChimes: Array<[number, number, number, number]> = [
    [0.06, 659.25, 0.14, -0.45], // E5
    [0.24, 987.77, 0.13, 0.4],   // B5
    [0.44, 1244.5, 0.12, -0.25], // D#6
    [0.66, 1479.98, 0.11, 0.3],  // F#6
  ];
  for (const [st, freq, amp, pan] of introChimes) {
    s.scheduleOsc({
      start: st,
      end: st + 1.4,
      type: 'sine',
      freqStart: freq,
      peak: amp,
      attack: 0.015,
      wet: 0.72,
      pan,
    });
    s.scheduleOsc({
      start: st,
      end: st + 0.75,
      type: 'triangle',
      freqStart: freq * 2.0,
      peak: amp * 0.25,
      attack: 0.01,
      wet: 0.65,
      pan: -pan,
    });
  }

  // 0.88s: Crisp crossed-finger spark burst
  s.scheduleNoise({
    start: 0.87,
    end: 1.15,
    filterType: 'highpass',
    freqStart: 2800,
    freqEnd: 7200,
    q: 1.8,
    peak: 0.24,
    attack: 0.004,
    wet: 0.58,
  });
  s.scheduleOsc({
    start: 0.87,
    end: 1.65,
    type: 'sine',
    freqStart: 1975.5, // B6
    freqEnd: 1479.98,
    peak: 0.13,
    attack: 0.005,
    wet: 0.8,
  });

  // 1.3s–2.6s: Rising ethereal cosmic synth swell (hard stops at 2.62s for vacuum silence!)
  const swellChord = [164.81, 246.94, 311.13, 369.99, 493.88]; // Emaj9
  swellChord.forEach((f, idx) => {
    const pan = (idx - 2) * 0.36;
    s.scheduleOsc({
      start: 1.25,
      end: 2.61, // clean cutoff before 0.3s silent vacuum drop
      type: idx % 2 === 0 ? 'sine' : 'triangle',
      freqStart: f * 0.94,
      freqEnd: f * 1.06,
      peak: 0.085,
      attack: 0.72,
      decay: 0.58,
      wet: 0.55,
      pan,
    });
  });
  // Rising luminous shimmer sweep (sucks inward right before silence)
  s.scheduleNoise({
    start: 1.35,
    end: 2.6,
    filterType: 'bandpass',
    freqStart: 500,
    freqEnd: 4600,
    q: 3.4,
    peak: 0.13,
    attack: 0.9,
    wet: 0.35,
  });

  // 2.62s–2.95s: INTENTIONAL 0.3s VACUUM SILENCE (no new sound, dry reverb ducked!)
  // Quick negative-pressure micro-suction at 2.45s–2.61s
  s.scheduleOsc({
    start: 2.4,
    end: 2.6,
    type: 'sine',
    freqStart: 320,
    freqEnd: 52,
    peak: 0.24,
    attack: 0.02,
    wet: 0.0,
  });

  // 2.98s–5.3s: Singularity eruption -> deep luminous bass bloom + hyperspace tunnel
  s.scheduleOsc({
    start: 2.98,
    end: 5.4,
    type: 'sine',
    freqStart: 120,
    freqEnd: 41.2, // E1
    peak: 0.62,
    attack: 0.015,
    wet: 0.42,
  });
  s.scheduleOsc({
    start: 3.0,
    end: 5.2,
    type: 'triangle',
    freqStart: 82.41, // E2
    freqEnd: 123.47, // B2
    peak: 0.16,
    attack: 0.14,
    wet: 0.68,
    pan: -0.25,
  });
  s.scheduleOsc({
    start: 3.0,
    end: 5.2,
    type: 'sine',
    freqStart: 246.94,
    freqEnd: 329.63,
    peak: 0.1,
    attack: 0.28,
    wet: 0.78,
    pan: 0.25,
  });

  // Hyperspace warp wind rush
  s.scheduleNoise({
    start: 2.98,
    end: 5.3,
    filterType: 'bandpass',
    freqStart: 240,
    freqEnd: 3800,
    q: 1.5,
    peak: 0.22,
    attack: 0.18,
    wet: 0.62,
    pan: -0.4,
  });
  s.scheduleNoise({
    start: 3.04,
    end: 5.26,
    filterType: 'bandpass',
    freqStart: 320,
    freqEnd: 4400,
    q: 1.8,
    peak: 0.19,
    attack: 0.22,
    wet: 0.62,
    pan: 0.45,
  });

  // Sparkling star-streaks passing camera
  const warpNotes = [659.25, 830.61, 987.77, 1318.5, 1479.98, 1661.2, 1975.5, 2489.0];
  for (let i = 0; i < 12; i++) {
    const st = 3.15 + i * 0.17;
    const freq = warpNotes[i % warpNotes.length];
    s.scheduleOsc({
      start: st,
      end: st + 0.62,
      type: 'sine',
      freqStart: freq,
      freqEnd: freq * 1.03,
      peak: 0.065,
      attack: 0.012,
      wet: 0.82,
      pan: Math.sin(i * 1.7) * 0.75,
    });
  }

  // 5.3s–6.5s: Prismatic impact flash + lush shimmering stereo reverb tail
  const finalChord = [329.63, 493.88, 659.25, 987.77, 1244.5, 1479.98];
  finalChord.forEach((f, idx) => {
    s.scheduleOsc({
      start: 5.3,
      end: 6.5,
      type: idx < 2 ? 'sine' : 'triangle',
      freqStart: f,
      peak: 0.095 - idx * 0.008,
      attack: 0.018,
      wet: 0.88,
      pan: (idx - 2.5) * 0.28,
    });
  });
  s.scheduleNoise({
    start: 5.3,
    end: 5.9,
    filterType: 'highpass',
    freqStart: 2200,
    freqEnd: 6500,
    q: 1.0,
    peak: 0.2,
    attack: 0.008,
    wet: 0.8,
  });
}

function scheduleShibuyaIncident(s: CueScheduler): void {
  // 0.0s–1.4s: Clean 2-note Tokyo subway chime + subtle electric neon buzz
  const subwayNotes: Array<[number, number]> = [
    [0.14, 1174.66], // D6
    [0.44, 880.0],   // A5
  ];
  for (const [st, f] of subwayNotes) {
    s.scheduleOsc({
      start: st,
      end: st + 0.88,
      type: 'sine',
      freqStart: f,
      peak: 0.2,
      attack: 0.01,
      wet: 0.58,
    });
    s.scheduleOsc({
      start: st,
      end: st + 0.45,
      type: 'triangle',
      freqStart: f * 2,
      peak: 0.06,
      attack: 0.008,
      wet: 0.45,
    });
  }
  // Subtle neon buzzing flicker
  s.scheduleOsc({
    start: 0.0,
    end: 1.65,
    type: 'sawtooth',
    freqStart: 120,
    peak: 0.032,
    attack: 0.08,
    wet: 0.15,
    pan: -0.35,
  });
  s.scheduleNoise({
    start: 0.05,
    end: 1.35,
    filterType: 'bandpass',
    freqStart: 3200,
    freqEnd: 2400,
    q: 6.0,
    peak: 0.028,
    attack: 0.06,
    wet: 0.1,
    pan: 0.35,
  });

  // 1.4s–3.4s: Sweeping resonant bass liquid-ink Cursed Veil drop + rune ignitions
  s.scheduleOsc({
    start: 1.4,
    end: 3.45,
    type: 'sawtooth',
    freqStart: 138.59,
    freqEnd: 46.25, // F#1
    peak: 0.2,
    attack: 0.12,
    wet: 0.42,
  });
  s.scheduleOsc({
    start: 1.42,
    end: 3.45,
    type: 'sine',
    freqStart: 110,
    freqEnd: 41.2,
    peak: 0.44,
    attack: 0.08,
    wet: 0.32,
  });
  s.scheduleNoise({
    start: 1.42,
    end: 3.2,
    filterType: 'bandpass',
    freqStart: 1800,
    freqEnd: 260,
    q: 3.2,
    peak: 0.22,
    attack: 0.18,
    wet: 0.55,
  });
  // Sequential mystical barrier rune ignitions
  const runeFreqs = [554.37, 659.25, 830.61, 1108.73];
  runeFreqs.forEach((f, idx) => {
    const st = 2.0 + idx * 0.28;
    s.scheduleOsc({
      start: st,
      end: st + 0.55,
      type: 'triangle',
      freqStart: f,
      freqEnd: f * 1.015,
      peak: 0.11,
      attack: 0.01,
      wet: 0.68,
      pan: (idx - 1.5) * 0.42,
    });
  });

  // 3.4s–5.0s: Neon energy overdrive & rhythmic shockwave pulses
  const pulseTimes = [3.42, 3.82, 4.22, 4.6];
  pulseTimes.forEach((pt, idx) => {
    s.scheduleOsc({
      start: pt,
      end: pt + 0.36,
      type: 'sine',
      freqStart: 145 + idx * 14,
      freqEnd: 38,
      peak: 0.42,
      attack: 0.005,
      wet: 0.28,
    });
    s.scheduleNoise({
      start: pt,
      end: pt + 0.28,
      filterType: 'bandpass',
      freqStart: 900 + idx * 450,
      freqEnd: 4600,
      q: 3.0,
      peak: 0.16,
      attack: 0.01,
      wet: 0.45,
      pan: idx % 2 === 0 ? -0.5 : 0.5,
    });
  });
  const overdriveArp = [277.18, 329.63, 415.3, 554.37, 659.25, 830.61];
  overdriveArp.forEach((f, idx) => {
    const st = 3.45 + idx * 0.24;
    s.scheduleOsc({
      start: st,
      end: st + 0.42,
      type: 'sawtooth',
      freqStart: f,
      freqEnd: f * 1.01,
      peak: 0.06,
      attack: 0.015,
      wet: 0.62,
      pan: Math.cos(idx * 1.3) * 0.6,
    });
  });

  // 5.0s–6.5s: Blinding vertical lightning crack + crystal veil shatter pings + neon fade
  s.scheduleNoise({
    start: 5.0,
    end: 5.55,
    filterType: 'highpass',
    freqStart: 950,
    freqEnd: 5200,
    q: 1.0,
    peak: 0.5,
    attack: 0.002,
    wet: 0.62,
    drive: true,
  });
  s.scheduleOsc({
    start: 5.0,
    end: 5.65,
    type: 'sine',
    freqStart: 165,
    freqEnd: 32,
    peak: 0.6,
    attack: 0.004,
    wet: 0.38,
  });
  // High crystal shatter tinkles
  for (let i = 0; i < 10; i++) {
    const st = 5.04 + i * 0.065;
    const f = 1400 + ((i * 731) % 2400);
    s.scheduleOsc({
      start: st,
      end: st + 0.42,
      type: 'sine',
      freqStart: f,
      freqEnd: f * 0.96,
      peak: 0.075,
      attack: 0.003,
      wet: 0.78,
      pan: Math.sin(i * 2.1) * 0.85,
    });
  }
  // Shimmering neon tail
  [277.18, 415.3, 554.37, 830.61].forEach((f, idx) => {
    s.scheduleOsc({
      start: 5.25,
      end: 6.45,
      type: 'sine',
      freqStart: f,
      peak: 0.075,
      attack: 0.04,
      wet: 0.85,
      pan: (idx - 1.5) * 0.3,
    });
  });
}

export function playDomainIntroAudio(
  theme: DomainIntroThemeId,
  startOffsetSec = 0
): DomainAudioHandle {
  const ctx = soundEngine.getAudioContext();
  if (!ctx) {
    return { stop: () => {}, contextState: 'unavailable' };
  }

  if (ctx.state === 'suspended') {
    // Attempt non-blocking resume; caller also shows "Tap for Sound" if it stays suspended
    void ctx.resume().catch(() => {});
  }

  const vol = Math.max(0.05, Math.min(1, soundEngine.getSfxVolume()));
  const master = ctx.createGain();
  master.gain.setValueAtTime(vol * 0.92, ctx.currentTime);

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.knee.value = 18;
  comp.ratio.value = 4.5;
  comp.attack.value = 0.004;
  comp.release.value = 0.16;

  const dry = ctx.createGain();
  dry.gain.value = 0.9;

  const convolver = ctx.createConvolver();
  convolver.buffer = getHallReverbIr(ctx);
  const wet = ctx.createGain();
  wet.gain.value = 0.42;

  dry.connect(comp);
  wet.connect(convolver);
  convolver.connect(comp);
  comp.connect(master);
  master.connect(ctx.destination);

  // Schedule crisp 0.3s vacuum duck on Infinite Void so even reverb tail goes dead silent!
  if (theme === 'infinite-void' && startOffsetSec < 2.95) {
    const t0 = ctx.currentTime + 0.015;
    const duckStart = t0 + Math.max(0, 2.58 - startOffsetSec);
    const duckEnd = t0 + Math.max(0, 2.94 - startOffsetSec);
    const targetVol = vol * 0.92;
    if (startOffsetSec < 2.58) {
      master.gain.setValueAtTime(targetVol, duckStart);
      master.gain.linearRampToValueAtTime(0.0001, duckStart + 0.045);
    } else {
      master.gain.setValueAtTime(0.0001, t0);
    }
    master.gain.setValueAtTime(0.0001, duckEnd);
    master.gain.linearRampToValueAtTime(targetVol, duckEnd + 0.025);
  }

  const scheduler = createScheduler(ctx, dry, wet, startOffsetSec);

  if (theme === 'malevolent-shrine') {
    scheduleMalevolentShrine(scheduler);
  } else if (theme === 'infinite-void') {
    scheduleInfiniteVoid(scheduler);
  } else {
    scheduleShibuyaIncident(scheduler);
  }

  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    try {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0.0001, now + 0.06);
      window.setTimeout(() => {
        for (const node of scheduler.nodes) {
          try {
            if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
              (node as OscillatorNode).stop();
            }
          } catch {
            // Already stopped
          }
          try {
            node.disconnect();
          } catch {
            // Ignore
          }
        }
        try {
          dry.disconnect();
          wet.disconnect();
          convolver.disconnect();
          comp.disconnect();
          master.disconnect();
        } catch {
          // Ignore
        }
      }, 90);
    } catch {
      // Ignore cleanup errors
    }
  };

  return { stop, contextState: ctx.state };
}
