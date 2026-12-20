import React, { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import type { DomainIntroThemeId } from '@shared/constants';
import {
  cameraShake,
  clamp01,
  easeAnticipateSnap,
  easeBackOut,
  easeInExpo,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  lerp,
  MalevolentShrineArtwork,
  seg,
  SHIBUYA_RUNES,
  ShibuyaSkylineArtwork,
  ShrineHandArtwork,
  ShrineLowerJawArtwork,
  ShrineUpperJawArtwork,
  SixEyesArtwork,
  springSettle,
  VoidHandArtwork,
} from '@/components/domainIntroArt';
import {
  isDomainAudioSuspended,
  playDomainIntroAudio,
  unlockDomainAudio,
  type DomainAudioHandle,
} from '@/utils/domainIntroAudio';

export interface DomainIntroOverlayProps {
  theme: DomainIntroThemeId;
  onComplete: () => void;
}

const TOTAL_DURATION_SEC = 6.5;
const KANJI_FONT =
  '"Noto Serif JP", "Hiragino Mincho ProN", "Yu Mincho", "MS PMincho", "Noto Sans CJK JP", serif';

/* Pre-seeded deterministic particle / hyperspace / ember data for zero GC churn */
interface HyperspaceStreak {
  angle: number;
  speed: number;
  phase: number;
  len: number;
  width: number;
  color: string;
  isBokeh: boolean;
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
  seed: number;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildHyperspaceStreaks(): HyperspaceStreak[] {
  const rng = makeRng(202607);
  const palette = ['#00F5FF', '#38BDF8', '#FFFFFF', '#E040FB', '#2AFADF', '#A855F7', '#7DD3FC'];
  const list: HyperspaceStreak[] = [];
  for (let i = 0; i < 280; i++) {
    list.push({
      angle: rng() * Math.PI * 2,
      speed: 0.48 + rng() * 1.65,
      phase: rng(),
      len: 0.08 + rng() * 0.24,
      width: 1.2 + rng() * 4.2,
      color: palette[Math.floor(rng() * palette.length)],
      isBokeh: false,
    });
  }
  for (let i = 0; i < 55; i++) {
    list.push({
      angle: rng() * Math.PI * 2,
      speed: 0.25 + rng() * 0.75,
      phase: rng(),
      len: 0.01,
      width: 5 + rng() * 18,
      color: palette[Math.floor(rng() * palette.length)],
      isBokeh: true,
    });
  }
  return list;
}

function buildEmbers(palette: string[], count: number, seed: number): EmberParticle[] {
  const rng = makeRng(seed);
  const out: EmberParticle[] = [];
  for (let i = 0; i < count; i++) {
    out.push({
      x: rng(),
      y: rng(),
      vx: (rng() - 0.5) * 0.08,
      vy: -(0.14 + rng() * 0.34),
      size: 1.8 + rng() * 5.2,
      alpha: 0.55 + rng() * 0.45,
      color: palette[Math.floor(rng() * palette.length)],
      seed: rng() * Math.PI * 2,
    });
  }
  return out;
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  rotation = 0
): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = rotation + (i * Math.PI) / 4;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function buildLightningPoints(
  x: number,
  y0: number,
  y1: number,
  steps: number,
  jitter: number,
  seed: number
): Array<{ x: number; y: number }> {
  const rng = makeRng(seed);
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const p = i / steps;
    const edgeDamp = Math.sin(p * Math.PI);
    const dx = i === 0 || i === steps ? 0 : (rng() - 0.5) * 2 * jitter * edgeDamp;
    pts.push({ x: x + dx, y: lerp(y0, y1, p) });
  }
  return pts;
}

export const DomainIntroOverlay: React.FC<DomainIntroOverlayProps> = ({ theme, onComplete }) => {
  const [showSkip, setShowSkip] = useState(false);
  const [audioMutedByPolicy, setAudioMutedByPolicy] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const leftSplitRef = useRef<HTMLDivElement | null>(null);
  const rightSplitRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Malevolent Shrine SVG refs
  const shrineLeftHandRef = useRef<SVGGElement | null>(null);
  const shrineRightHandRef = useRef<SVGGElement | null>(null);
  const shrineGhostLeftRefs = useRef<Array<SVGGElement | null>>([]);
  const shrineGhostRightRefs = useRef<Array<SVGGElement | null>>([]);
  const shrineKanjiRef = useRef<HTMLDivElement | null>(null);
  const shrineUpperJawRef = useRef<SVGGElement | null>(null);
  const shrineLowerJawRef = useRef<SVGGElement | null>(null);
  const shrineSilRef = useRef<SVGGElement | null>(null);
  const shrineSilBottomRef = useRef<SVGGElement | null>(null);
  const shrineBottomSkyRef = useRef<HTMLDivElement | null>(null);

  // Infinite Void SVG refs
  const voidHandWrapRef = useRef<SVGGElement | null>(null);
  const voidIndexFingerRef = useRef<SVGGElement | null>(null);
  const voidMiddleFingerRef = useRef<SVGGElement | null>(null);
  const voidKanjiRef = useRef<HTMLDivElement | null>(null);
  const voidEyeWrapRef = useRef<SVGGElement | null>(null);
  const voidPupilRef = useRef<SVGGElement | null>(null);
  const voidIrisRotRef = useRef<SVGGElement | null>(null);

  // Shibuya Incident SVG refs
  const shibuyaSkylineRef = useRef<SVGGElement | null>(null);
  const shibuyaLedRef = useRef<HTMLDivElement | null>(null);
  const shibuyaRuneRefs = useRef<Array<SVGGElement | null>>([]);

  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const elapsedRef = useRef(0);
  const audioHandleRef = useRef<DomainAudioHandle | null>(null);

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    audioHandleRef.current?.stop();
    audioHandleRef.current = null;
    onCompleteRef.current();
  };

  const handleTapForSound = async () => {
    const state = await unlockDomainAudio();
    if (state === 'running') {
      audioHandleRef.current?.stop();
      audioHandleRef.current = playDomainIntroAudio(theme, elapsedRef.current);
      setAudioMutedByPolicy(false);
    }
  };

  useEffect(() => {
    completedRef.current = false;
    elapsedRef.current = 0;

    // Start procedural Web Audio API SFX immediately
    audioHandleRef.current = playDomainIntroAudio(theme, 0);
    if (audioHandleRef.current.contextState === 'suspended') {
      setAudioMutedByPolicy(true);
    } else {
      setAudioMutedByPolicy(false);
    }

    const audioCheckTimer = window.setTimeout(() => {
      if (!completedRef.current) {
        setAudioMutedByPolicy(isDomainAudioSuspended());
      }
    }, 180);

    const canvas = canvasRef.current;
    if (!canvas) return () => {};
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return () => {};

    // Pre-allocate deterministic particle buffers
    const hyperspaceStreaks = buildHyperspaceStreaks();
    const shrineEmbers = buildEmbers(['#FFE066', '#FF9E1B', '#FF2442', '#FFFFFF', '#FF4D6D'], 90, 1111);
    const shibuyaEmbers = buildEmbers(['#FF2BD6', '#00F5FF', '#C084FC', '#FFFFFF', '#FFBE0B'], 95, 2222);
    const voidStars = buildEmbers(['#FFFFFF', '#00F5FF', '#7DD3FC', '#E040FB'], 90, 3333);
    const mainCrackPts = buildLightningPoints(0, 0, 1, 22, 0.032, 99123);
    const branchA = buildLightningPoints(-0.015, 0.25, 0.56, 10, 0.085, 5541);
    const branchB = buildLightningPoints(0.015, 0.42, 0.78, 10, 0.09, 8821);

    let viewW = window.innerWidth || 1080;
    let viewH = window.innerHeight || 1920;
    let dpr = Math.min(window.devicePixelRatio || 1, 3);

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      viewW = Math.max(1, window.innerWidth);
      viewH = Math.max(1, window.innerHeight);
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let skipShown = false;
    let rafId = 0;
    const startMs = performance.now();

    const renderShrine = (t: number) => {
      const cx = viewW * 0.5;
      const cy = viewH * 0.5;
      const maxDim = Math.hypot(viewW, viewH);

      // Compute camera shake from clasp, jaw clamp, and sakuga impact frame
      const shake1 = cameraShake(t, 0.96, 0.24, 9);
      const shake2 = cameraShake(t, 3.16, 0.34, 20);
      const shake3 = cameraShake(t, 4.5, 0.48, 28);
      const shakeX = shake1.x + shake2.x + shake3.x;
      const shakeY = shake1.y + shake2.y + shake3.y;
      const shakeRot = shake1.rot + shake2.rot + shake3.rot;

      if (stageRef.current) {
        stageRef.current.style.transform = `translate3d(${shakeX.toFixed(1)}px, ${shakeY.toFixed(1)}px, 0) rotate(${shakeRot.toFixed(2)}deg)`;
      }

      /* ─── BACKGROUND SKY / VIGNETTE ─── */
      if (t < 4.5) {
        ctx.fillStyle = '#070104';
        ctx.fillRect(0, 0, viewW, viewH);
        const pulse = 0.55 + 0.16 * Math.sin(t * 4.2) + seg(t, 1.1, 2.3) * 0.22;
        const bgGrad = ctx.createRadialGradient(cx, cy * 0.96, 0, cx, cy, maxDim * 0.65);
        bgGrad.addColorStop(0, `rgba(220, 14, 46, ${(0.28 + pulse * 0.32).toFixed(3)})`);
        bgGrad.addColorStop(0.55, `rgba(92, 4, 20, ${(0.22 + pulse * 0.16).toFixed(3)})`);
        bgGrad.addColorStop(1, 'rgba(6, 1, 3, 0.98)');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, viewW, viewH);
      } else if (t < 5.2) {
        // High-contrast blazing crimson-gold-white sakuga impact background
        const p = seg(t, 4.5, 5.2);
        const strobe = t < 4.62 ? (Math.floor((t - 4.5) * 42) % 2 === 0 ? 1 : 0) : 0;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxDim * 0.65);
        if (strobe) {
          g.addColorStop(0, '#FFFFFF');
          g.addColorStop(0.35, '#FFE066');
          g.addColorStop(0.75, '#FF1A3A');
          g.addColorStop(1, '#120104');
        } else {
          g.addColorStop(0, `rgba(255, 240, 160, ${(1 - p * 0.3).toFixed(3)})`);
          g.addColorStop(0.4, '#FF1744');
          g.addColorStop(0.82, '#8F031D');
          g.addColorStop(1, '#0A0103');
        }
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, viewW, viewH);
      } else {
        // Ultra-bright vivid crimson-scarlet sky with blazing golden-amber horizon
        const reveal = seg(t, 5.2, 5.65);
        const sky = ctx.createLinearGradient(0, 0, 0, viewH);
        sky.addColorStop(0, '#FF2042');
        sky.addColorStop(0.38, '#E60F30');
        sky.addColorStop(0.72, '#FF4519');
        sky.addColorStop(0.92, '#FFAE19');
        sky.addColorStop(1, '#FFE66D');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, viewW, viewH);

        // Luminous solar halo bloom behind central horned peak
        const sun = ctx.createRadialGradient(cx, viewH * 0.56, 0, cx, viewH * 0.56, maxDim * 0.5);
        sun.addColorStop(0, `rgba(255, 250, 180, ${(0.58 * easeOutCubic(reveal)).toFixed(3)})`);
        sun.addColorStop(0.45, `rgba(255, 68, 34, ${(0.42 * easeOutCubic(reveal)).toFixed(3)})`);
        sun.addColorStop(1, 'rgba(255, 20, 60, 0)');
        ctx.fillStyle = sun;
        ctx.fillRect(0, 0, viewW, viewH);
      }

      /* ─── BEAT 2: FORESHORTENED PERSPECTIVE WATER-INK RIPPLES (1.0s–4.5s) ─── */
      if (t >= 0.94 && t < 4.55) {
        const ripFade = t > 3.7 ? 1 - seg(t, 3.7, 4.5) : 1;
        const floorY = viewH * 0.72;
        for (let i = 0; i < 6; i++) {
          const birth = 0.96 + i * 0.38;
          if (t < birth) continue;
          const age = (t - birth) / 1.85;
          if (age > 1.2) continue;
          const p = clamp01(age);
          const rx = easeOutCubic(p) * Math.min(viewW * 0.58, viewH * 0.56) + 28;
          const ry = rx * 0.21;
          const alpha = (1 - clamp01(age / 1.15)) * ripFade * 0.9;
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(cx, floorY, rx, ry, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 32, 72, ${(alpha * 0.65).toFixed(3)})`;
          ctx.lineWidth = (1 - p * 0.5) * 9;
          ctx.stroke();
          ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
          ctx.lineWidth = (1 - p * 0.55) * 3.2;
          ctx.stroke();
          ctx.restore();
        }
      }

      /* ─── HANDS MOTION (Entry -> Clasp Bounce -> Breathe -> Diagonal Tear!) ─── */
      const entry = easeOutExpo(seg(t, 0.0, 0.96));
      const claspBounce = t >= 0.96 ? (1 - springSettle(seg(t, 0.96, 1.38), 18, 8)) * 18 : 0;
      const breatheY = t > 1.0 && t < 3.5 ? Math.sin(t * 2.8) * 6 : 0;
      const tearP = easeAnticipateSnap(seg(t, 3.5, 4.46), 0.08);
      const handsVisible = t < 4.56;
      const handsAlpha = handsVisible ? (t > 4.2 ? 1 - seg(t, 4.2, 4.55) : 1) : 0;

      const calcLeft = (pTear: number, pEntry: number) => ({
        x: lerp(-460, 0, pEntry) - claspBounce - pTear * 490,
        y: 66 + breatheY + pTear * 320,
        rot: lerp(-10, 0, pEntry) - pTear * 28,
        scale: 1 + pTear * 0.16,
      });
      const calcRight = (pTear: number, pEntry: number) => ({
        x: lerp(460, 0, pEntry) + claspBounce + pTear * 490,
        y: 66 + breatheY - pTear * 310,
        rot: lerp(10, 0, pEntry) - pTear * 24,
        scale: 1 + pTear * 0.16,
      });

      const leftT = calcLeft(tearP, entry);
      const rightT = calcRight(tearP, entry);

      if (shrineLeftHandRef.current) {
        shrineLeftHandRef.current.style.opacity = handsAlpha.toFixed(3);
        shrineLeftHandRef.current.style.transform = `translate(${leftT.x.toFixed(1)}px, ${leftT.y.toFixed(1)}px) rotate(${leftT.rot.toFixed(2)}deg) scale(${leftT.scale.toFixed(3)})`;
      }
      if (shrineRightHandRef.current) {
        shrineRightHandRef.current.style.opacity = handsAlpha.toFixed(3);
        shrineRightHandRef.current.style.transform = `translate(${rightT.x.toFixed(1)}px, ${rightT.y.toFixed(1)}px) rotate(${rightT.rot.toFixed(2)}deg) scale(${rightT.scale.toFixed(3)})`;
      }

      // Ghost ink afterimages during fast entry & diagonal tear!
      const showGhost = (t > 0.1 && t < 0.98) || (t > 3.55 && t < 4.52);
      for (let g = 0; g < 4; g++) {
        const dt = (g + 1) * 0.038;
        const tp = Math.max(0, t - dt);
        const gEntry = easeOutExpo(seg(tp, 0.0, 0.96));
        const gTear = easeAnticipateSnap(seg(tp, 3.5, 4.46), 0.08);
        const gL = calcLeft(gTear, gEntry);
        const gR = calcRight(gTear, gEntry);
        const ga = showGhost ? (0.48 - g * 0.1) * handsAlpha : 0;
        const lEl = shrineGhostLeftRefs.current[g];
        const rEl = shrineGhostRightRefs.current[g];
        if (lEl) {
          lEl.style.opacity = ga.toFixed(3);
          lEl.style.transform = `translate(${gL.x.toFixed(1)}px, ${gL.y.toFixed(1)}px) rotate(${gL.rot.toFixed(2)}deg) scale(${gL.scale.toFixed(3)})`;
        }
        if (rEl) {
          rEl.style.opacity = ga.toFixed(3);
          rEl.style.transform = `translate(${gR.x.toFixed(1)}px, ${gR.y.toFixed(1)}px) rotate(${gR.rot.toFixed(2)}deg) scale(${gR.scale.toFixed(3)})`;
        }
      }

      // Crisp clasp impact ring at t = 0.96s
      if (t >= 0.94 && t < 1.55) {
        const rp = seg(t, 0.94, 1.55);
        const r = easeOutExpo(rp) * Math.min(viewW, viewH) * 0.42;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy * 0.92, r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 255, 255, ${((1 - rp) * 0.95).toFixed(3)})`;
        ctx.lineWidth = (1 - rp) * 10 + 1;
        ctx.stroke();
        ctx.restore();
      }

      /* ─── BEAT 2: GLOWING KANJI 伏魔御厨子 ─── */
      if (shrineKanjiRef.current) {
        const kIn = easeOutBackSafe(seg(t, 1.08, 1.55));
        const kOut = seg(t, 3.85, 4.48);
        const alpha = t < 1.08 ? 0 : (1 - kOut) * clamp01(seg(t, 1.08, 1.38));
        shrineKanjiRef.current.style.opacity = alpha.toFixed(3);
        const sc = lerp(0.76, 1.0, kIn) + kOut * 0.35;
        shrineKanjiRef.current.style.transform = `translate(-50%, -50%) scale(${sc.toFixed(3)})`;
      }

      /* ─── BEAT 3: HAND-DRAWN DEMONIC JAWS (Anticipate Widen -> Clamp Shut!) ─── */
      if (shrineUpperJawRef.current && shrineLowerJawRef.current) {
        if (t < 2.25 || t > 4.55) {
          shrineUpperJawRef.current.style.opacity = '0';
          shrineLowerJawRef.current.style.opacity = '0';
        } else {
          const jIn = easeOutCubic(seg(t, 2.28, 2.75));
          const widen = easeOutCubic(seg(t, 2.42, 2.94));
          const clampP = easeInExpo(seg(t, 2.94, 3.18));
          const postBounce = t >= 3.18 ? Math.sin(seg(t, 3.18, 3.48) * Math.PI) * 14 : 0;
          const jOut = seg(t, 3.8, 4.45);
          const alpha = jIn * (1 - jOut);

          const openDist = lerp(240, 315, widen);
          const closedOffset = 104;
          const dy = lerp(openDist, closedOffset, clampP) + postBounce + jOut * 80;

          shrineUpperJawRef.current.style.opacity = alpha.toFixed(3);
          shrineLowerJawRef.current.style.opacity = alpha.toFixed(3);
          shrineUpperJawRef.current.style.transform = `translate(0px, ${(-dy).toFixed(1)}px) scale(${(1 + jOut * 0.14).toFixed(3)})`;
          shrineLowerJawRef.current.style.transform = `translate(0px, ${dy.toFixed(1)}px) scale(${(1 + jOut * 0.14).toFixed(3)})`;
        }
      }

      // Jaw clamp scarlet-white bite flash & splatter droplets
      if (t >= 3.15 && t < 3.65) {
        const bp = seg(t, 3.15, 3.65);
        ctx.save();
        ctx.fillStyle = `rgba(255, 25, 65, ${((1 - bp) * 0.42).toFixed(3)})`;
        ctx.fillRect(0, 0, viewW, viewH);
        const rng = makeRng(7001);
        for (let i = 0; i < 28; i++) {
          const ang = (i / 28) * Math.PI * 2 + rng() * 0.18;
          const dist = easeOutExpo(bp) * maxDim * (0.2 + rng() * 0.25);
          const px = cx + Math.cos(ang) * dist;
          const py = cy + Math.sin(ang) * dist * 0.52;
          ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#FF1E42';
          ctx.globalAlpha = 1 - bp;
          ctx.beginPath();
          ctx.arc(px, py, (1 - bp) * (3 + rng() * 6), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      /* ─── BEAT 4: CHALKY WHITE & BRIGHT CRIMSON INK SMEAR TRAILS (3.5s–4.55s) ─── */
      if (t >= 3.52 && t < 4.58) {
        const sp = seg(t, 3.52, 4.5);
        const fade = sp < 0.72 ? 1 : 1 - seg(sp, 0.72, 1);
        ctx.save();
        ctx.lineCap = 'round';
        // Down-left sweeping smear ribbon
        const lEndX = lerp(cx, cx - viewW * 0.58, easeOutExpo(sp));
        const lEndY = lerp(cy, cy + viewH * 0.42, easeOutExpo(sp));
        ctx.strokeStyle = `rgba(255, 24, 62, ${(fade * 0.88).toFixed(3)})`;
        ctx.lineWidth = (1 - sp * 0.45) * 44;
        ctx.beginPath();
        ctx.moveTo(cx + 30, cy - 20);
        ctx.quadraticCurveTo(cx - viewW * 0.16, cy + viewH * 0.12, lEndX, lEndY);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${(fade * 0.94).toFixed(3)})`;
        ctx.lineWidth = (1 - sp * 0.5) * 16;
        ctx.beginPath();
        ctx.moveTo(cx + 15, cy - 10);
        ctx.quadraticCurveTo(cx - viewW * 0.16, cy + viewH * 0.12, lEndX, lEndY);
        ctx.stroke();

        // Up-right whipping smear ribbon
        const rEndX = lerp(cx, cx + viewW * 0.58, easeOutExpo(sp));
        const rEndY = lerp(cy, cy - viewH * 0.42, easeOutExpo(sp));
        ctx.strokeStyle = `rgba(255, 24, 62, ${(fade * 0.88).toFixed(3)})`;
        ctx.lineWidth = (1 - sp * 0.45) * 44;
        ctx.beginPath();
        ctx.moveTo(cx - 30, cy + 20);
        ctx.quadraticCurveTo(cx + viewW * 0.16, cy - viewH * 0.12, rEndX, rEndY);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${(fade * 0.94).toFixed(3)})`;
        ctx.lineWidth = (1 - sp * 0.5) * 16;
        ctx.beginPath();
        ctx.moveTo(cx - 15, cy + 10);
        ctx.quadraticCurveTo(cx + viewW * 0.16, cy - viewH * 0.12, rEndX, rEndY);
        ctx.stroke();
        ctx.restore();
      }

      /* ─── BEAT 5: VIVID SAKUGA IMPACT FRAME (4.5s–5.2s) ─── */
      if (t >= 4.5 && t < 5.25) {
        const ip = seg(t, 4.5, 5.25);
        ctx.save();
        ctx.translate(cx, cy);

        // Blazing bright golden-amber, white-hot, and vivid scarlet energy beams
        const beamCount = 26;
        const rng = makeRng(4545);
        for (let i = 0; i < beamCount; i++) {
          const ang = (i / beamCount) * Math.PI * 2 + ip * 0.35 + rng() * 0.1;
          const width = (0.04 + rng() * 0.085) * (1 - ip * 0.25);
          const color =
            i % 3 === 0 ? '#FFE066' : i % 3 === 1 ? '#FFFFFF' : '#FF1E3C';
          ctx.fillStyle = color;
          ctx.globalAlpha = (1 - ip * 0.72) * (0.72 + rng() * 0.28);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ang - width) * maxDim, Math.sin(ang - width) * maxDim);
          ctx.lineTo(Math.cos(ang + width) * maxDim, Math.sin(ang + width) * maxDim);
          ctx.closePath();
          ctx.fill();
        }

        // Jagged black ink cross-splatter frame (classic JJK sakuga impact contrast!)
        ctx.globalAlpha = 1 - seg(ip, 0.55, 1.0);
        ctx.fillStyle = '#080103';
        drawFourPointStar(ctx, 0, 0, maxDim * 0.34 * (1 + ip * 0.4), maxDim * 0.048, Math.PI / 4);
        ctx.fill();

        // Blinding pure-white 4-point starburst center
        ctx.fillStyle = '#FFFFFF';
        drawFourPointStar(ctx, 0, 0, maxDim * 0.42 * (1 - ip * 0.18), maxDim * 0.045, 0);
        ctx.fill();

        ctx.restore();

        // Razor-sharp bright red & pure-white diagonal slash streaks (4.72s–5.22s)
        if (t >= 4.7) {
          const slp = seg(t, 4.7, 5.22);
          const slashAngles = [-0.58, 0.46, -0.18, 0.85, -1.04];
          slashAngles.forEach((ang, idx) => {
            const delay = idx * 0.055;
            if (t < 4.7 + delay) return;
            const localP = seg(t, 4.7 + delay, 4.98 + delay);
            const alpha = localP < 0.7 ? 1 : 1 - seg(localP, 0.7, 1);
            ctx.save();
            ctx.translate(cx + (idx - 2) * 65, cy + (idx % 2 === 0 ? -40 : 40));
            ctx.rotate(ang);
            ctx.fillStyle = idx % 2 === 0 ? '#FFFFFF' : '#FF1744';
            ctx.globalAlpha = alpha * (1 - slp * 0.3);
            const w = lerp(0, maxDim * 1.4, easeOutExpo(localP));
            const h = (1 - localP * 0.6) * (idx % 2 === 0 ? 11 : 18);
            ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
            ctx.restore();
          });
        }
      }

      /* ─── BEAT 6: BLAZING CRIMSON SHRINE SILHOUETTE + GOLD/RED EMBERS (5.2s–6.5s) ─── */
      if (shrineSilRef.current) {
        if (t < 5.18) {
          shrineSilRef.current.style.opacity = '0';
          if (shrineSilBottomRef.current) shrineSilBottomRef.current.style.opacity = '0';
        } else {
          const rise = easeOutExpo(seg(t, 5.18, 5.78));
          const yOff = lerp(340, 62, rise);
          const scale = lerp(0.94, 1.06, rise);
          const tf = `translate(0px, ${yOff.toFixed(1)}px) scale(${scale.toFixed(3)})`;
          shrineSilRef.current.style.opacity = '1';
          shrineSilRef.current.style.transform = tf;
          if (shrineSilBottomRef.current) {
            shrineSilBottomRef.current.style.opacity = t >= 5.95 ? '1' : '0';
            shrineSilBottomRef.current.style.transform = tf;
          }
        }
      }

      if (t >= 5.18) {
        const ep = seg(t, 5.18, 6.5);
        ctx.save();
        for (const e of shrineEmbers) {
          const xNorm = ((e.x + e.vx * ep + Math.sin(t * 3 + e.seed) * 0.02) % 1 + 1) % 1;
          const yNorm = ((e.y + e.vy * ep * 2.1) % 1 + 1) % 1;
          const px = xNorm * viewW;
          const py = yNorm * viewH;
          ctx.globalAlpha = e.alpha;
          ctx.fillStyle = e.color;
          ctx.beginPath();
          ctx.arc(px, py, e.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Final clean diagonal center slice parting BOTH halves smoothly off-screen!
      if (t >= 5.95) {
        const sp = easeInExpo(seg(t, 5.95, 6.5));
        const shiftPx = sp * viewH * 0.62;
        if (leftSplitRef.current && rightSplitRef.current) {
          leftSplitRef.current.style.clipPath = 'polygon(0% 0%, 100% 0%, 100% 46%, 0% 54%)';
          leftSplitRef.current.style.transform = `translate3d(0px, ${(-shiftPx).toFixed(1)}px, 0)`;

          rightSplitRef.current.style.clipPath = 'polygon(0% 54%, 100% 46%, 100% 100%, 0% 100%)';
          rightSplitRef.current.style.transform = `translate3d(0px, ${shiftPx.toFixed(1)}px, 0)`;
          rightSplitRef.current.style.opacity = '1';
        }
        if (shrineBottomSkyRef.current) {
          shrineBottomSkyRef.current.style.opacity = '1';
        }
        // White-gold slash glint line flashing across the cut right as it splits
        if (t < 6.28) {
          const lp = seg(t, 5.95, 6.28);
          ctx.save();
          ctx.strokeStyle = '#FFE066';
          ctx.lineWidth = (1 - lp) * 20 + 3;
          ctx.beginPath();
          ctx.moveTo(0, viewH * 0.54);
          ctx.lineTo(viewW, viewH * 0.46);
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = (1 - lp) * 9 + 1.5;
          ctx.stroke();
          ctx.restore();
        }
      } else {
        if (leftSplitRef.current) {
          leftSplitRef.current.style.clipPath = '';
          leftSplitRef.current.style.transform = '';
        }
        if (rightSplitRef.current) {
          rightSplitRef.current.style.opacity = '0';
          rightSplitRef.current.style.transform = '';
        }
        if (shrineBottomSkyRef.current) {
          shrineBottomSkyRef.current.style.opacity = '0';
        }
      }
    };

    const renderVoid = (t: number) => {
      const cx = viewW * 0.5;
      const cy = viewH * 0.5;
      const maxDim = Math.hypot(viewW, viewH);

      const shake1 = cameraShake(t, 0.9, 0.18, 6);
      const shake2 = cameraShake(t, 2.98, 0.42, 18);
      const shake3 = cameraShake(t, 5.3, 0.35, 16);
      if (stageRef.current) {
        stageRef.current.style.transform = `translate3d(${(shake1.x + shake2.x + shake3.x).toFixed(1)}px, ${(shake1.y + shake2.y + shake3.y).toFixed(1)}px, 0)`;
      }

      /* ─── BACKGROUND ─── */
      // Solid opaque cosmic base fill FIRST so underlying UI NEVER bleeds through!
      ctx.fillStyle = '#020514';
      ctx.fillRect(0, 0, viewW, viewH);

      const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxDim * 0.72);
      if (t < 2.98) {
        bg.addColorStop(0, '#0C2D6B');
        bg.addColorStop(0.5, '#051130');
        bg.addColorStop(1, '#020512');
      } else {
        const bp = seg(t, 2.98, 3.6);
        bg.addColorStop(0, `rgba(14, 165, 233, ${(0.45 * bp + 0.15).toFixed(3)})`);
        bg.addColorStop(0.42, '#0A1E5A');
        bg.addColorStop(0.8, '#1B0642');
        bg.addColorStop(1, '#020410');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, viewW, viewH);

      // Ambient drifting starlight before hyperspace erupts
      if (t < 3.0) {
        ctx.save();
        for (const st of voidStars) {
          const sx = ((st.x + st.vx * t * 0.15) % 1 + 1) % 1;
          const sy = ((st.y - t * 0.04) % 1 + 1) % 1;
          ctx.globalAlpha = (0.35 + 0.45 * Math.sin(t * 3 + st.seed)) * (1 - seg(t, 2.6, 2.98));
          ctx.fillStyle = st.color;
          ctx.beginPath();
          ctx.arc(sx * viewW, sy * viewH, st.size * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      /* ─── BEAT 1: HAND-DRAWN CROSSED-FINGERS SIGN (0.0s–1.56s) ─── */
      if (voidHandWrapRef.current) {
        if (t > 1.56) {
          voidHandWrapRef.current.style.opacity = '0';
        } else {
          const rise = easeOutExpo(seg(t, 0.0, 0.72));
          const fadeOut = seg(t, 1.24, 1.55);
          const breathe = Math.sin(t * 3.1) * 5;
          voidHandWrapRef.current.style.opacity = (1 - fadeOut).toFixed(3);
          voidHandWrapRef.current.style.transform = `translate(0px, ${(lerp(420, 62, rise) + breathe - fadeOut * 45).toFixed(1)}px) scale(${(1 + fadeOut * 0.08).toFixed(3)})`;
        }
      }
      // Smoothly cross middle finger over index finger (0.48s–0.90s)!
      if (voidMiddleFingerRef.current && voidIndexFingerRef.current) {
        const crossP = easeAnticipateSnap(seg(t, 0.46, 0.9), 0.1);
        voidMiddleFingerRef.current.style.transform = `translate(${(-crossP * 32).toFixed(1)}px, ${(crossP * 8).toFixed(1)}px) rotate(${(-crossP * 14).toFixed(2)}deg)`;
        voidIndexFingerRef.current.style.transform = `rotate(${(crossP * 3.5).toFixed(2)}deg)`;
      }
      // Luminous cyan spark burst at fingertips (0.86s–1.35s)
      if (t >= 0.86 && t < 1.42) {
        const sp = seg(t, 0.86, 1.42);
        const fx = cx + 2;
        const fy = cy - Math.min(viewW, viewH) * 0.16;
        ctx.save();
        ctx.globalAlpha = 1 - sp;
        ctx.fillStyle = '#FFFFFF';
        drawFourPointStar(ctx, fx, fy, easeOutExpo(sp) * 140, easeOutExpo(sp) * 18, sp * 0.8);
        ctx.fill();
        ctx.strokeStyle = '#00F5FF';
        ctx.lineWidth = (1 - sp) * 8 + 1;
        ctx.beginPath();
        ctx.arc(fx, fy, easeOutExpo(sp) * 135, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      /* ─── BEAT 2: LUMINOUS KANJI 無量空処 + SIX EYES FLASH (1.1s–2.5s) ─── */
      if (voidKanjiRef.current) {
        const kIn = easeOutCubic(seg(t, 1.08, 1.45));
        const kOut = seg(t, 2.18, 2.48);
        voidKanjiRef.current.style.opacity = (kIn * (1 - kOut)).toFixed(3);
        voidKanjiRef.current.style.transform = `translate(-50%, -50%) scale(${(lerp(0.84, 1.0, kIn) + kOut * 0.2).toFixed(3)})`;
      }

      if (voidEyeWrapRef.current) {
        if (t < 1.58 || t > 2.66) {
          voidEyeWrapRef.current.style.opacity = '0';
        } else {
          const eIn = easeOutExpo(seg(t, 1.58, 1.98));
          const eCollapse = easeInExpo(seg(t, 2.34, 2.66));
          const eyeAlpha = eIn * (1 - eCollapse);
          const scale = lerp(0.86, 1.04, eIn) + eCollapse * 0.9;
          voidEyeWrapRef.current.style.opacity = eyeAlpha.toFixed(3);
          voidEyeWrapRef.current.style.transform = `translate(0px, 28px) scale(${scale.toFixed(3)})`;
        }
      }
      if (voidIrisRotRef.current) {
        voidIrisRotRef.current.style.transform = `rotate(${((t - 1.5) * 18).toFixed(2)}deg)`;
      }
      if (voidPupilRef.current) {
        const dilate = lerp(0.75, 1.48, easeInOutCubic(seg(t, 1.85, 2.48)));
        voidPupilRef.current.style.transform = `scale(${dilate.toFixed(3)})`;
      }

      // Luminous lens flare streak across Six Eyes iris
      if (t >= 1.66 && t < 2.52) {
        const fp = seg(t, 1.66, 2.52);
        const fAlpha = Math.sin(fp * Math.PI) * 0.65;
        ctx.save();
        const fl = ctx.createLinearGradient(0, cy, viewW, cy);
        fl.addColorStop(0, 'rgba(0,245,255,0)');
        fl.addColorStop(0.42, `rgba(0,245,255,${(fAlpha * 0.5).toFixed(3)})`);
        fl.addColorStop(0.5, `rgba(255,255,255,${fAlpha.toFixed(3)})`);
        fl.addColorStop(0.58, `rgba(0,245,255,${(fAlpha * 0.5).toFixed(3)})`);
        fl.addColorStop(1, 'rgba(0,245,255,0)');
        ctx.fillStyle = fl;
        ctx.fillRect(0, cy - 3, viewW, 6);
        ctx.restore();
      }

      /* ─── BEAT 3: VACUUM SILENCE & BRIGHT ACCRETION SINGULARITY (2.38s–3.15s) ─── */
      if (t >= 2.38 && t < 3.22) {
        const sp = seg(t, 2.38, 2.98);
        const erupt = seg(t, 2.98, 3.22);
        const minDim = Math.min(viewW, viewH);
        const baseR =
          t < 2.98
            ? lerp(minDim * 0.34, minDim * 0.068, easeInOutCubic(sp))
            : lerp(minDim * 0.068, maxDim * 0.95, easeInExpo(erupt));

        // Blinding electric-cyan + neon-violet accretion halo
        ctx.save();
        const halo = ctx.createRadialGradient(cx, cy, baseR * 0.85, cx, cy, baseR * 2.45);
        halo.addColorStop(0, 'rgba(255, 255, 255, 1)');
        halo.addColorStop(0.28, 'rgba(0, 245, 255, 0.96)');
        halo.addColorStop(0.58, 'rgba(192, 75, 255, 0.82)');
        halo.addColorStop(1, 'rgba(14, 165, 233, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, baseR * 2.45, 0, Math.PI * 2);
        ctx.fill();

        // Swirling bright plasma crescent arcs
        for (let a = 0; a < 3; a++) {
          ctx.beginPath();
          const startAng = t * (3.5 + a * 1.4) + (a * Math.PI * 2) / 3;
          ctx.arc(cx, cy, baseR * (1.28 + a * 0.14), startAng, startAng + 1.5);
          ctx.strokeStyle = a === 0 ? '#FFFFFF' : a === 1 ? '#00F5FF' : '#E040FB';
          ctx.lineWidth = Math.max(2, baseR * 0.08);
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        // Razor-sharp black event horizon center
        if (t < 3.04) {
          ctx.fillStyle = '#010105';
          ctx.beginPath();
          ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3.5;
          ctx.stroke();
        }
        ctx.restore();
      }

      /* ─── BEAT 4: HYPERSPACE STARBURST & NEBULA TUNNEL (2.98s–5.45s) ─── */
      if (t >= 2.98 && t < 5.75) {
        const tp = seg(t, 2.98, 5.45);
        const fadeOut = t > 5.3 ? 1 - seg(t, 5.3, 5.75) : 1;

        // Luminous swirling nebula core
        const neb = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxDim * 0.56);
        neb.addColorStop(0, `rgba(255, 255, 255, ${(0.85 * fadeOut).toFixed(3)})`);
        neb.addColorStop(0.22, `rgba(0, 245, 255, ${(0.55 * fadeOut).toFixed(3)})`);
        neb.addColorStop(0.55, `rgba(192, 64, 251, ${(0.34 * fadeOut).toFixed(3)})`);
        neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = neb;
        ctx.fillRect(0, 0, viewW, viewH);

        ctx.save();
        ctx.lineCap = 'round';
        for (const st of hyperspaceStreaks) {
          const z = (st.phase + (t - 2.98) * st.speed * (0.65 + tp * 0.85)) % 1;
          const rStart = Math.pow(z, 2.2) * maxDim * 0.72;
          const rEnd = Math.pow(Math.min(1, z + st.len), 2.2) * maxDim * 0.72;
          const alpha = Math.sin(z * Math.PI) * fadeOut;
          if (alpha <= 0.02) continue;

          if (st.isBokeh) {
            const px = cx + Math.cos(st.angle) * rStart;
            const py = cy + Math.sin(st.angle) * rStart;
            ctx.globalAlpha = alpha * 0.55;
            ctx.fillStyle = st.color;
            ctx.beginPath();
            ctx.arc(px, py, st.width * (0.4 + z * 1.4), 0, Math.PI * 2);
            ctx.fill();
          } else {
            const x1 = cx + Math.cos(st.angle) * rStart;
            const y1 = cy + Math.sin(st.angle) * rStart;
            const x2 = cx + Math.cos(st.angle) * rEnd;
            const y2 = cy + Math.sin(st.angle) * rEnd;
            ctx.globalAlpha = alpha * 0.92;
            ctx.strokeStyle = st.color;
            ctx.lineWidth = st.width * (0.35 + z * 1.6);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      /* ─── BEAT 5: PRISMATIC VOID REVEAL (5.3s–6.5s) ─── */
      if (t >= 5.3) {
        const rp = seg(t, 5.3, 6.5);
        const flashAlpha = t < 5.7 ? 1 - easeOutCubic(seg(t, 5.3, 5.7)) : 0;

        if (flashAlpha > 0.01) {
          ctx.save();
          ctx.fillStyle = `rgba(224, 248, 255, ${(flashAlpha * 0.95).toFixed(3)})`;
          ctx.fillRect(0, 0, viewW, viewH);
          ctx.fillStyle = '#00F5FF';
          drawFourPointStar(ctx, cx, cy, maxDim * 0.48 * flashAlpha, maxDim * 0.05 * flashAlpha, rp * 0.5);
          ctx.fill();
          ctx.restore();
        }

        // 5 concentric glowing energy rings sweeping outward
        const ringColors = ['#FFFFFF', '#00F5FF', '#38BDF8', '#E040FB', '#A855F7'];
        for (let i = 0; i < 5; i++) {
          const rStart = 5.32 + i * 0.09;
          if (t < rStart) continue;
          const p = seg(t, rStart, 6.45);
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, easeOutExpo(p) * maxDim * 0.78, 0, Math.PI * 2);
          ctx.strokeStyle = ringColors[i];
          ctx.globalAlpha = (1 - p) * 0.92;
          ctx.lineWidth = (1 - p) * 16 + 2;
          ctx.stroke();
          ctx.restore();
        }

        // Smooth circular iris reveal fading cleanly into the live Infinite Void board
        if (rootRef.current) {
          const fade = seg(t, 5.65, 6.5);
          rootRef.current.style.opacity = (1 - easeInOutCubic(fade)).toFixed(3);
          const iris = easeInExpo(seg(t, 5.42, 6.5)) * 120;
          if (iris > 0.5) {
            ctx.save();
            ctx.globalCompositeOperation = 'destination-out';
            ctx.beginPath();
            ctx.arc(cx, cy, (iris / 100) * maxDim * 0.65, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
    };

    const renderShibuya = (t: number) => {
      const cx = viewW * 0.5;
      const cy = viewH * 0.5;
      const maxDim = Math.hypot(viewW, viewH);

      const shake1 = cameraShake(t, 3.4, 0.25, 7);
      const shake2 = cameraShake(t, 5.0, 0.42, 24);
      if (stageRef.current) {
        stageRef.current.style.transform = `translate3d(${(shake1.x + shake2.x).toFixed(1)}px, ${(shake1.y + shake2.y).toFixed(1)}px, 0)`;
      }

      /* ─── BACKGROUND: BLAZING TOKYO NEON NIGHT ─── */
      const sky = ctx.createLinearGradient(0, 0, 0, viewH);
      sky.addColorStop(0, '#1B033A');
      sky.addColorStop(0.45, '#3E0668');
      sky.addColorStop(0.78, '#7A0CA6');
      sky.addColorStop(1, '#FF2BD6');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, viewW, viewH);

      // Atmospheric neon horizon glow pools
      const leftGlow = ctx.createRadialGradient(viewW * 0.2, viewH * 0.62, 0, viewW * 0.2, viewH * 0.62, maxDim * 0.42);
      leftGlow.addColorStop(0, 'rgba(255, 43, 214, 0.52)');
      leftGlow.addColorStop(1, 'rgba(255, 43, 214, 0)');
      ctx.fillStyle = leftGlow;
      ctx.fillRect(0, 0, viewW, viewH);

      const rightGlow = ctx.createRadialGradient(viewW * 0.8, viewH * 0.52, 0, viewW * 0.8, viewH * 0.52, maxDim * 0.42);
      rightGlow.addColorStop(0, 'rgba(0, 245, 255, 0.48)');
      rightGlow.addColorStop(1, 'rgba(0, 245, 255, 0)');
      ctx.fillStyle = rightGlow;
      ctx.fillRect(0, 0, viewW, viewH);

      /* ─── BEAT 1: SKYLINE + STATION LED BANNER (0.0s–1.4s+) ─── */
      if (shibuyaSkylineRef.current) {
        const sIn = easeOutExpo(seg(t, 0.0, 0.72));
        const hideAfterCrack = t >= 5.0 ? 0 : 1;
        shibuyaSkylineRef.current.style.opacity = hideAfterCrack.toString();
        shibuyaSkylineRef.current.style.transform = `translate(0px, ${lerp(120, 0, sIn).toFixed(1)}px) scale(${lerp(1.08, 1.0, sIn).toFixed(3)})`;
      }

      if (shibuyaLedRef.current) {
        const flicker =
          t < 0.45
            ? Math.sin(t * 78) > -0.15
              ? seg(t, 0.0, 0.4)
              : 0.22
            : 1;
        const fadeOut = seg(t, 1.85, 2.35);
        shibuyaLedRef.current.style.opacity = ((1 - fadeOut) * flicker).toFixed(3);
        const sc = lerp(0.88, 1.0, easeOutBackSafe(seg(t, 0.05, 0.55)));
        shibuyaLedRef.current.style.transform = `translate(-50%, -50%) scale(${sc.toFixed(3)})`;
      }

      /* ─── BEAT 2: FLUID HAND-DRAWN LIQUID-INK CURSED VEIL DROP (1.4s–5.0s) ─── */
      if (t >= 1.4 && t < 5.02) {
        const dropP = easeInOutCubic(seg(t, 1.4, 2.85));
        const baseCurtainY = dropP * (viewH + 140);
        const waveAmp = (1 - dropP * 0.45) * 64 + 18;

        ctx.save();
        // Build organic undulating liquid-ink curtain path
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(viewW, 0);
        ctx.lineTo(viewW, baseCurtainY);
        const steps = 32;
        for (let i = steps; i >= 0; i--) {
          const p = i / steps;
          const x = p * viewW;
          const wave =
            Math.sin(p * Math.PI * 5 + t * 5.2) * waveAmp * 0.55 +
            Math.cos(p * Math.PI * 9 - t * 3.8) * waveAmp * 0.35 +
            Math.sin(p * Math.PI * 15 + t * 7.4) * waveAmp * 0.18;
          ctx.lineTo(x, baseCurtainY + wave);
        }
        ctx.closePath();

        const veilGrad = ctx.createLinearGradient(0, 0, viewW, viewH);
        veilGrad.addColorStop(0, 'rgba(56, 7, 118, 0.88)');
        veilGrad.addColorStop(0.5, 'rgba(124, 24, 198, 0.86)');
        veilGrad.addColorStop(1, 'rgba(21, 5, 62, 0.9)');
        ctx.fillStyle = veilGrad;
        ctx.fill();

        // Blazing bright ultraviolet + neon fuchsia glowing drip rim
        ctx.strokeStyle = '#FF2BD6';
        ctx.lineWidth = 14;
        ctx.stroke();
        ctx.strokeStyle = '#F5D0FE';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Trailing viscous ink droplets dripping off wave crests
        for (let d = 0; d < 12; d++) {
          const px = ((d + 0.5) / 12) * viewW;
          const waveY =
            baseCurtainY +
            Math.sin(((d + 0.5) / 12) * Math.PI * 5 + t * 5.2) * waveAmp * 0.55;
          const dropOff = 16 + ((Math.sin(t * 6.4 + d * 2.1) + 1) * 0.5) * 42;
          ctx.fillStyle = d % 2 === 0 ? '#FF2BD6' : '#A855F7';
          ctx.beginPath();
          ctx.ellipse(px, waveY + dropOff, 5, 11 + (d % 3) * 4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      /* ─── SEQUENTIAL CALLIGRAPHIC BARRIER RUNES (2.0s–5.0s) ─── */
      SHIBUYA_RUNES.forEach((_, idx) => {
        const el = shibuyaRuneRefs.current[idx];
        if (!el) return;
        const birth = 1.65 + idx * 0.14;
        if (t < birth || t >= 5.02) {
          el.style.opacity = '0';
          return;
        }
        const rIn = easeBackOut(seg(t, birth, birth + 0.3), 2.1);
        const pulse = 0.9 + 0.1 * Math.sin(t * 7 + idx);
        el.style.opacity = (clamp01(seg(t, birth, birth + 0.12)) * pulse).toFixed(3);
        el.style.transform = `scale(${lerp(0.45, 1.0, rIn).toFixed(3)}) rotate(${(Math.sin(t * 1.4 + idx) * 8).toFixed(2)}deg)`;
      });

      /* ─── BEAT 3: NEON ENERGY OVERDRIVE & SHOCKWAVES (3.4s–5.0s) ─── */
      if (t >= 3.4 && t < 5.02) {
        const op = seg(t, 3.4, 5.0);
        // Perspective surging neon magenta & cyber-cyan light beams
        ctx.save();
        for (let i = 0; i < 18; i++) {
          const ang = (i / 18) * Math.PI * 2 + op * 0.25;
          const beamLen = easeOutExpo(clamp01(op * 1.6)) * maxDim * 0.8;
          ctx.strokeStyle = i % 2 === 0 ? '#FF2BD6' : '#00F5FF';
          ctx.globalAlpha = 0.65 * (0.6 + 0.4 * Math.sin(t * 18 + i));
          ctx.lineWidth = i % 3 === 0 ? 7 : 3.5;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * beamLen, cy + Math.sin(ang) * beamLen);
          ctx.stroke();
        }
        ctx.restore();

        // Pulsing shockwave rings
        const ringTimes = [3.42, 3.82, 4.22, 4.6];
        ringTimes.forEach((rt, idx) => {
          if (t < rt) return;
          const p = seg(t, rt, rt + 0.72);
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, easeOutExpo(p) * maxDim * 0.65, 0, Math.PI * 2);
          ctx.strokeStyle = idx % 2 === 0 ? '#FF2BD6' : '#00F5FF';
          ctx.globalAlpha = (1 - p) * 0.95;
          ctx.lineWidth = (1 - p) * 14 + 2;
          ctx.stroke();
          ctx.restore();
        });
      }

      /* ─── BEAT 4: VERTICAL LIGHTNING CRACK & VEIL SHATTER REVEAL (5.0s–6.5s) ─── */
      if (t >= 5.0) {
        const sp = seg(t, 5.0, 6.5);
        const partP = easeInExpo(seg(t, 5.22, 6.42));

        // Clear canvas underneath split halves so live Shibuya board gleams through!
        ctx.clearRect(0, 0, viewW, viewH);

        // Draw parting left & right shattered veil halves directly on Canvas 2D
        const drawHalf = (isRight: boolean) => {
          ctx.save();
          const shift = (isRight ? 1 : -1) * partP * viewW * 0.68;
          ctx.translate(shift, 0);
          ctx.beginPath();
          if (!isRight) {
            ctx.moveTo(-40, 0);
            for (const pt of mainCrackPts) {
              ctx.lineTo(cx + pt.x * viewW, pt.y * viewH);
            }
            ctx.lineTo(-40, viewH);
          } else {
            ctx.moveTo(viewW + 40, 0);
            for (const pt of mainCrackPts) {
              ctx.lineTo(cx + pt.x * viewW, pt.y * viewH);
            }
            ctx.lineTo(viewW + 40, viewH);
          }
          ctx.closePath();

          const halfGrad = ctx.createLinearGradient(0, 0, viewW, viewH);
          halfGrad.addColorStop(0, '#380776');
          halfGrad.addColorStop(0.5, '#7C18C6');
          halfGrad.addColorStop(1, '#180542');
          ctx.fillStyle = halfGrad;
          ctx.fill();

          // Blazing fractured neon-fuchsia/white lightning edge
          ctx.strokeStyle = isRight ? '#00F5FF' : '#FF2BD6';
          ctx.lineWidth = 10;
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
        };

        drawHalf(false);
        drawHalf(true);

        // Blinding white-hot lightning crack flash (5.0s–5.38s)
        if (t < 5.38) {
          const lp = seg(t, 5.0, 5.38);
          ctx.save();
          ctx.strokeStyle = '#E040FB';
          ctx.lineWidth = (1 - lp) * 34 + 6;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          mainCrackPts.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(cx + pt.x * viewW, pt.y * viewH);
            else ctx.lineTo(cx + pt.x * viewW, pt.y * viewH);
          });
          ctx.stroke();

          // Branching arcs
          ctx.lineWidth = (1 - lp) * 10 + 2;
          [branchA, branchB].forEach((br) => {
            ctx.beginPath();
            br.forEach((pt, idx) => {
              if (idx === 0) ctx.moveTo(cx + pt.x * viewW, pt.y * viewH);
              else ctx.lineTo(cx + pt.x * viewW, pt.y * viewH);
            });
            ctx.stroke();
          });

          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = (1 - lp) * 12 + 2;
          ctx.beginPath();
          mainCrackPts.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(cx + pt.x * viewW, pt.y * viewH);
            else ctx.lineTo(cx + pt.x * viewW, pt.y * viewH);
          });
          ctx.stroke();
          ctx.restore();
        }

        // Brief blinding white-violet crack flash
        if (t < 5.14) {
          ctx.save();
          ctx.fillStyle = `rgba(255, 240, 255, ${(1 - seg(t, 5.0, 5.14)) * 0.85})`;
          ctx.fillRect(0, 0, viewW, viewH);
          ctx.restore();
        }

        // Bright glowing magenta, cyan & violet ember shower
        ctx.save();
        for (const e of shibuyaEmbers) {
          const px = cx + (e.x - 0.5) * viewW * (0.25 + sp * 1.45) + Math.sin(t * 5 + e.seed) * 28;
          const py = ((e.y + sp * (0.6 + e.size * 0.14)) % 1 + 1) % 1 * viewH;
          ctx.globalAlpha = e.alpha * (1 - seg(sp, 0.72, 1));
          ctx.fillStyle = e.color;
          ctx.beginPath();
          ctx.arc(px, py, e.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    };

    const tick = (nowMs: number) => {
      if (completedRef.current) return;
      const t = (nowMs - startMs) / 1000;
      elapsedRef.current = t;

      if (!skipShown && t >= 1.0) {
        skipShown = true;
        setShowSkip(true);
      }

      ctx.clearRect(0, 0, viewW, viewH);

      // Ensure Infinite Void opacity resets if replayed
      if (rootRef.current && theme === 'infinite-void' && t < 5.65) {
        rootRef.current.style.opacity = '1';
      }

      if (theme === 'malevolent-shrine') {
        renderShrine(t);
      } else if (theme === 'infinite-void') {
        renderVoid(t);
      } else {
        renderShibuya(t);
      }

      if (t >= TOTAL_DURATION_SEC) {
        finishIntro();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(audioCheckTimer);
      window.removeEventListener('resize', resize);
      audioHandleRef.current?.stop();
      audioHandleRef.current = null;
    };
  }, [theme]);

  return (
    <div className="fixed inset-0 z-[100] pointer-events-auto">
      <div
        ref={rootRef}
        className="fixed inset-0 z-50 overflow-hidden select-none touch-none"
        role="dialog"
        aria-modal="true"
        aria-label={`${theme} domain expansion intro`}
      >
        {/* Top/Bottom Split wrapper used for Malevolent Shrine final horizontal slice */}
        <div
          ref={leftSplitRef}
          className="absolute inset-0 will-change-transform"
        >
          {/* Full-bleed HiDPI Canvas 2D layer (sky, ripples, smear trails, impact beams, hyperspace, veil, lightning) */}
          <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

          {/* Camera-shake SVG & Calligraphic Typography Stage */}
          <div ref={stageRef} className="absolute inset-0 will-change-transform pointer-events-none">
            {/* ─── MALEVOLENT SHRINE ─── */}
            {theme === 'malevolent-shrine' && (
              <>
                <div
                  ref={shrineKanjiRef}
                  style={{ opacity: 0, left: '50%', top: '19%' }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 text-center whitespace-nowrap will-change-transform"
                >
                  <div
                    style={{
                      fontFamily: KANJI_FONT,
                      fontWeight: 900,
                      textShadow:
                        '0 0 18px #FF1744, 0 0 42px #FF4D1A, 0 0 78px rgba(255,20,60,0.9), 0 4px 0 #1A0206',
                    }}
                    className="text-[11.5vw] sm:text-7xl md:text-8xl tracking-[0.08em] text-[#FF3B5C] leading-none"
                  >
                    伏魔御厨子
                  </div>
                  <div
                    style={{
                      textShadow: '0 0 16px #FF1E42, 0 2px 6px rgba(0,0,0,0.9)',
                    }}
                    className="mt-2.5 text-xs sm:text-base font-black tracking-[0.42em] text-amber-200 uppercase"
                  >
                    MALEVOLENT SHRINE
                  </div>
                </div>

                <svg
                  viewBox="0 0 1000 1000"
                  preserveAspectRatio="xMidYMid meet"
                  className="absolute inset-0 w-full h-full overflow-visible"
                >
                  {/* Ghost ink afterimages */}
                  {[0, 1, 2, 3].map((idx) => (
                    <g
                      key={`gl-${idx}`}
                      ref={(el) => {
                        shrineGhostLeftRefs.current[idx] = el;
                      }}
                      style={{
                        opacity: 0,
                        transformOrigin: '420px 520px',
                        filter: idx % 2 === 0 ? 'brightness(2) saturate(0)' : 'sepia(1) hue-rotate(-52deg) saturate(8)',
                      }}
                    >
                      <ShrineHandArtwork side="left" />
                    </g>
                  ))}
                  {[0, 1, 2, 3].map((idx) => (
                    <g
                      key={`gr-${idx}`}
                      ref={(el) => {
                        shrineGhostRightRefs.current[idx] = el;
                      }}
                      style={{
                        opacity: 0,
                        transformOrigin: '580px 520px',
                        filter: idx % 2 === 0 ? 'brightness(2) saturate(0)' : 'sepia(1) hue-rotate(-52deg) saturate(8)',
                      }}
                    >
                      <ShrineHandArtwork side="right" />
                    </g>
                  ))}

                  {/* Primary Hands */}
                  <g ref={shrineLeftHandRef} style={{ transformOrigin: '420px 520px', willChange: 'transform' }}>
                    <ShrineHandArtwork side="left" />
                  </g>
                  <g ref={shrineRightHandRef} style={{ transformOrigin: '580px 520px', willChange: 'transform' }}>
                    <ShrineHandArtwork side="right" />
                  </g>

                  {/* Demonic Jaws */}
                  <g
                    ref={shrineUpperJawRef}
                    style={{ opacity: 0, transformOrigin: '500px 260px', willChange: 'transform' }}
                  >
                    <ShrineUpperJawArtwork />
                  </g>
                  <g
                    ref={shrineLowerJawRef}
                    style={{ opacity: 0, transformOrigin: '500px 740px', willChange: 'transform' }}
                  >
                    <ShrineLowerJawArtwork />
                  </g>

                  {/* Jagged Ink-Black Malevolent Shrine Reveal */}
                  <g
                    ref={shrineSilRef}
                    style={{ opacity: 0, transformOrigin: '500px 850px', willChange: 'transform' }}
                  >
                    <MalevolentShrineArtwork idPrefix="ms-top" />
                  </g>
                </svg>
              </>
            )}

            {/* ─── INFINITE VOID ─── */}
            {theme === 'infinite-void' && (
              <>
                <div
                  ref={voidKanjiRef}
                  style={{ opacity: 0, left: '50%', top: '18%' }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 text-center whitespace-nowrap will-change-transform"
                >
                  <div
                    style={{
                      fontFamily: KANJI_FONT,
                      fontWeight: 900,
                      textShadow:
                        '0 0 18px #FFFFFF, 0 0 42px #00F5FF, 0 0 80px rgba(56,189,248,0.95)',
                    }}
                    className="text-[12vw] sm:text-7xl md:text-8xl tracking-[0.12em] text-white leading-none"
                  >
                    無量空処
                  </div>
                  <div
                    style={{
                      textShadow: '0 0 16px #00F5FF, 0 2px 6px rgba(0,0,0,0.85)',
                    }}
                    className="mt-2.5 text-xs sm:text-base font-black tracking-[0.46em] text-cyan-200 uppercase"
                  >
                    INFINITE VOID
                  </div>
                </div>

                <svg
                  viewBox="0 0 1000 1000"
                  preserveAspectRatio="xMidYMid meet"
                  className="absolute inset-0 w-full h-full overflow-visible"
                >
                  <g
                    ref={voidHandWrapRef}
                    style={{ transformOrigin: '500px 520px', willChange: 'transform' }}
                  >
                    <VoidHandArtwork
                      indexRef={voidIndexFingerRef}
                      middleRef={voidMiddleFingerRef}
                    />
                  </g>
                  <g
                    ref={voidEyeWrapRef}
                    style={{ opacity: 0, transformOrigin: '500px 500px', willChange: 'transform' }}
                  >
                    <SixEyesArtwork pupilRef={voidPupilRef} irisRotRef={voidIrisRotRef} />
                  </g>
                </svg>
              </>
            )}

            {/* ─── SHIBUYA INCIDENT ─── */}
            {theme === 'shibuya-incident' && (
              <>
                <svg
                  viewBox="0 0 1000 1000"
                  preserveAspectRatio="xMidYMid meet"
                  className="absolute inset-0 w-full h-full overflow-visible"
                >
                  <g
                    ref={shibuyaSkylineRef}
                    style={{ transformOrigin: '500px 720px', willChange: 'transform' }}
                  >
                    <ShibuyaSkylineArtwork />
                  </g>

                  {/* 7 Calligraphic Onmyoji Barrier Runes */}
                  {SHIBUYA_RUNES.map((r, idx) => (
                    <g
                      key={r.char}
                      ref={(el) => {
                        shibuyaRuneRefs.current[idx] = el;
                      }}
                      style={{
                        opacity: 0,
                        transformOrigin: `${r.x}px ${r.y}px`,
                        willChange: 'transform',
                      }}
                    >
                      <circle
                        cx={r.x}
                        cy={r.y}
                        r={r.size * 0.94}
                        fill="rgba(16, 2, 34, 0.9)"
                        stroke={r.color}
                        strokeWidth="4.5"
                        strokeDasharray="14 6"
                      />
                      <circle
                        cx={r.x}
                        cy={r.y}
                        r={r.size * 0.72}
                        fill="none"
                        stroke="#FFFFFF"
                        strokeOpacity="0.7"
                        strokeWidth="2"
                      />
                      <text
                        x={r.x}
                        y={r.y + r.size * 0.34}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize={r.size}
                        fontWeight="900"
                        style={{
                          fontFamily: KANJI_FONT,
                          filter: `drop-shadow(0 0 12px ${r.color})`,
                        }}
                      >
                        {r.char}
                      </text>
                    </g>
                  ))}
                </svg>

                {/* Flickering Japanese Station LED Matrix Stamp (positioned cleanly above skyline!) */}
                <div
                  ref={shibuyaLedRef}
                  style={{ opacity: 0, left: '50%', top: '17%' }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-[90vw] max-w-xl px-4 py-3 rounded-2xl border-2 border-fuchsia-400 bg-[#0A0318]/94 shadow-[0_0_40px_rgba(255,43,214,0.65),0_0_70px_rgba(0,245,255,0.3)] text-center will-change-transform"
                >
                  <div
                    className="font-mono font-black text-base sm:text-2xl tracking-[0.18em] text-[#FF4FD8] whitespace-nowrap"
                    style={{
                      textShadow: '0 0 12px #FF2BD6, 0 0 26px #FF2BD6',
                    }}
                  >
                    10.31 &nbsp;20:31 —{' '}
                    <span
                      style={{
                        fontFamily: KANJI_FONT,
                        textShadow: '0 0 14px #00F5FF, 0 0 30px #00F5FF',
                      }}
                      className="text-cyan-200"
                    >
                      渋谷事変
                    </span>
                  </div>
                  <div
                    className="mt-1.5 text-[10px] sm:text-xs font-black tracking-[0.44em] text-amber-300 uppercase"
                    style={{ textShadow: '0 0 10px rgba(255,190,11,0.85)' }}
                  >
                    SHIBUYA INCIDENT
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Bottom slice companion for Malevolent Shrine final split (true parting halves!) */}
        {theme === 'malevolent-shrine' && (
          <div
            ref={rightSplitRef}
            className="absolute inset-0 pointer-events-none will-change-transform"
            style={{ opacity: 0, clipPath: 'polygon(0% 54%, 100% 46%, 100% 100%, 0% 100%)' }}
          >
            <div
              ref={shrineBottomSkyRef}
              className="absolute inset-0"
              style={{
                opacity: 0,
                background:
                  'linear-gradient(180deg, #FF2042 0%, #E60F30 38%, #FF4519 72%, #FFAE19 92%, #FFE66D 100%)',
              }}
            />
            <svg
              viewBox="0 0 1000 1000"
              preserveAspectRatio="xMidYMid meet"
              className="absolute inset-0 w-full h-full overflow-visible"
            >
              <g
                ref={shrineSilBottomRef}
                style={{ opacity: 0, transformOrigin: '500px 850px', willChange: 'transform' }}
              >
                <MalevolentShrineArtwork idPrefix="ms-bot" />
              </g>
            </svg>
          </div>
        )}

        {/* Glowing "Tap for Sound" pill when browser suspended AudioContext */}
        {audioMutedByPolicy && (
          <button
            type="button"
            onClick={() => void handleTapForSound()}
            style={{ top: 'max(1rem, env(safe-area-inset-top))' }}
            className="fixed left-4 z-[60] inline-flex items-center gap-2 px-4 py-2 rounded-full bg-black/75 border-2 border-amber-300 text-amber-100 text-xs font-black tracking-wider uppercase shadow-[0_0_24px_rgba(251,191,36,0.7)] animate-pulse cursor-pointer active:scale-95 transition"
          >
            <Volume2 className="w-4 h-4 text-amber-300" />
            Tap for Sound
          </button>
        )}

        {/* Sleek "Skip ▸" button appearing smoothly after 1.0s */}
        <button
          type="button"
          onClick={finishIntro}
          style={{
            top: 'max(1rem, env(safe-area-inset-top))',
            opacity: showSkip ? 1 : 0,
            pointerEvents: showSkip ? 'auto' : 'none',
            transform: showSkip ? 'translateY(0)' : 'translateY(-8px)',
          }}
          className="fixed right-4 z-[60] inline-flex items-center gap-1 px-4 py-2 rounded-full bg-black/65 hover:bg-black/85 backdrop-blur-md border border-white/40 text-white text-xs font-extrabold tracking-widest uppercase shadow-[0_4px_20px_rgba(0,0,0,0.65)] transition-all duration-300 active:scale-95 cursor-pointer"
        >
          Skip ▸
        </button>
      </div>
    </div>
  );
};

function easeOutBackSafe(x: number): number {
  return clamp01(easeBackOut(clamp01(x), 1.45));
}

export default DomainIntroOverlay;
