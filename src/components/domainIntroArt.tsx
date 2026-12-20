import React from 'react';

/* ═══════════════════════════════════════════════════════════════════════════
   EASINGS & ANIME MOTION MATH (60 FPS SAKUGA TIMELINE HELPERS)
   ═══════════════════════════════════════════════════════════════════════════ */

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const seg = (t: number, start: number, end: number): number =>
  clamp01((t - start) / Math.max(0.0001, end - start));

export const easeOutExpo = (x: number): number =>
  x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);

export const easeInExpo = (x: number): number =>
  x <= 0 ? 0 : Math.pow(2, 10 * x - 10);

export const easeOutQuint = (x: number): number =>
  1 - Math.pow(1 - x, 5);

export const easeInCubic = (x: number): number => x * x * x;

export const easeOutCubic = (x: number): number => 1 - Math.pow(1 - x, 3);

export const easeInOutCubic = (x: number): number =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

export const easeBackOut = (x: number, s = 1.70158): number => {
  const c3 = s + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
};

/** Slight anticipation pull-back followed by explosive ease-out snap */
export const easeAnticipateSnap = (x: number, pullback = 0.14): number => {
  if (x < 0.24) {
    const p = x / 0.24;
    return -pullback * Math.sin(p * Math.PI);
  }
  const q = (x - 0.24) / 0.76;
  return easeOutExpo(q);
};

/** Spring settle oscillation for snappy hand clasp / jaw clamp micro-bounce */
export const springSettle = (x: number, freq = 14, damp = 7.5): number => {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return 1 - Math.exp(-damp * x) * Math.cos(freq * x);
};

/** Decaying camera shake vector (trauma-damped high frequency) */
export const cameraShake = (
  t: number,
  hitTime: number,
  duration: number,
  intensity: number
): { x: number; y: number; rot: number } => {
  if (t < hitTime || t > hitTime + duration) return { x: 0, y: 0, rot: 0 };
  const p = (t - hitTime) / duration;
  const amp = intensity * Math.pow(1 - p, 2.2);
  return {
    x: (Math.sin(t * 97.3) + 0.5 * Math.cos(t * 173.1)) * amp,
    y: (Math.cos(t * 113.7) - 0.45 * Math.sin(t * 191.4)) * amp * 0.85,
    rot: Math.sin(t * 141.2) * amp * 0.08,
  };
};

/* ═══════════════════════════════════════════════════════════════════════════
   1. MALEVOLENT SHRINE — HIGH-DETAIL ANATOMICAL MANGA HANDS (ENMATEN MUDRA)
   ═══════════════════════════════════════════════════════════════════════════ */

export const ShrineHandArtwork: React.FC<{ side: 'left' | 'right' }> = ({ side }) => {
  const isRight = side === 'right';
  const idPrefix = isRight ? 'sh-r' : 'sh-l';

  // Hand drawn natively as Left Hand whose inner palm & extended middle/index fingers
  // sit flush along x = 500; Right Hand is mirrored horizontally across x = 500 with
  // subtle distinct crease variation so both hands look individually inked.
  return (
    <g transform={isRight ? 'translate(1000, 0) scale(-1, 1)' : undefined}>
      <defs>
        <linearGradient id={`${idPrefix}-skin`} x1="0%" y1="0%" x2="100%" y2="85%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="68%" stopColor="#FFF7F8" />
          <stop offset="100%" stopColor="#F5CDD4" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-cel`} x1="0%" y1="20%" x2="100%" y2="60%">
          <stop offset="0%" stopColor="#E6B2BC" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-sleeve`} x1="0%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stopColor="#260A11" />
          <stop offset="55%" stopColor="#120408" />
          <stop offset="100%" stopColor="#070103" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-cuff`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="72%" stopColor="#F8E7EA" />
          <stop offset="100%" stopColor="#E6BAC2" />
        </linearGradient>
      </defs>

      {/* Outer Dark Haori/Kimono Sleeve sweeping far off canvas bottom-left so portrait phones never clip flat */}
      <path
        d="M -380,1080 L 185,638 C 206,620 228,617 248,628 L 352,704 C 367,717 372,739 360,759 L -18,1620 L -380,1620 Z"
        fill={`url(#${idPrefix}-sleeve)`}
        stroke="#080204"
        strokeWidth="6.5"
        strokeLinejoin="round"
      />
      {/* Sleeve draped fabric fold highlights (crimson rim light + black pleats) */}
      <path
        d="M -340,1115 C -120,930 65,775 212,648"
        fill="none"
        stroke="#FF2B55"
        strokeOpacity="0.58"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M -290,1260 C -60,1025 140,818 268,690 M -200,1360 C 10,1120 190,875 320,730"
        fill="none"
        stroke="#3D0F1B"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Inner White Kimono Sleeve Cuff with Twin Bold Black Stripe Bands */}
      <path
        d="M 218,626 C 242,605 270,598 294,612 L 382,676 C 397,688 399,713 382,735 L 348,768 C 325,748 278,708 214,660 Z"
        fill={`url(#${idPrefix}-cuff)`}
        stroke="#080204"
        strokeWidth="5.5"
        strokeLinejoin="round"
      />
      {/* Twin Bold Black Bands */}
      <path
        d="M 235,619 C 276,650 326,690 369,729"
        fill="none"
        stroke="#080204"
        strokeWidth="12"
        strokeLinecap="butt"
      />
      <path
        d="M 262,605 C 304,636 349,673 388,707"
        fill="none"
        stroke="#080204"
        strokeWidth="9.5"
        strokeLinecap="butt"
      />
      {/* Crisp cuff corner notch fold */}
      <path
        d="M 294,614 C 314,630 342,654 366,675"
        fill="none"
        stroke="#D4A6B0"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* Wrist & Lower Forearm transitioning smoothly into Palm */}
      <path
        d="M 290,616 L 352,554 C 368,536 376,512 379,486 L 444,504 L 465,642 L 392,692 C 362,664 328,638 290,616 Z"
        fill={`url(#${idPrefix}-skin)`}
        stroke="#080204"
        strokeWidth="5.5"
        strokeLinejoin="round"
      />
      {/* Forearm tendon contours + wrist crease triple ticks */}
      <path
        d="M 332,616 C 350,598 370,582 389,566 M 348,640 C 370,618 391,602 412,588"
        fill="none"
        stroke="#080204"
        strokeWidth="2"
        strokeOpacity="0.6"
        strokeLinecap="round"
      />
      <path
        d="M 366,574 C 384,588 400,602 415,619 M 378,561 C 394,573 408,586 422,602"
        fill="none"
        stroke="#080204"
        strokeWidth="1.8"
        strokeOpacity="0.48"
        strokeLinecap="round"
      />

      {/* Extended MIDDLE FINGER (tallest, positioned slightly behind index along x = 496) */}
      <path
        d="M 463,435 C 464,378 466,315 470,256 C 473,214 477,178 487,168 C 495,161 502,169 502,190 C 502,254 502,340 502,442 Z"
        fill={`url(#${idPrefix}-skin)`}
        stroke="#080204"
        strokeWidth="5.2"
        strokeLinejoin="round"
      />
      {/* Middle finger cel shading along outer curve */}
      <path
        d="M 472,262 C 470,315 468,370 467,430 L 478,430 C 478,368 479,310 481,256 C 483,214 486,185 491,175 C 480,180 475,212 472,262 Z"
        fill="#ECC0C8"
        opacity="0.7"
      />
      {/* Middle finger nail + glossy arc */}
      <path
        d="M 480,188 C 480,174 494,171 497,183 C 498,196 495,209 489,211 C 483,212 480,201 480,188 Z"
        fill="#FFF5F7"
        stroke="#080204"
        strokeWidth="2.4"
      />
      <path d="M 485,181 C 487,178 492,179 493,184" fill="none" stroke="#FFFFFF" strokeWidth="2" />
      {/* Middle finger DIP & PIP joint creases */}
      <path
        d="M 474,254 C 483,251 492,252 499,256 M 473,261 C 481,259 489,259 496,262"
        fill="none"
        stroke="#080204"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M 468,342 C 478,339 490,339 499,344 M 469,351 C 478,348 489,349 498,353"
        fill="none"
        stroke="#080204"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Extended INDEX FINGER (flanking closely against middle finger, slightly shorter) */}
      <path
        d="M 426,465 C 430,398 434,335 441,278 C 446,238 453,205 464,199 C 474,193 480,206 479,229 C 477,292 474,368 470,468 Z"
        fill={`url(#${idPrefix}-skin)`}
        stroke="#080204"
        strokeWidth="5.2"
        strokeLinejoin="round"
      />
      {/* Index outer cel shading */}
      <path
        d="M 443,280 C 436,338 432,395 429,460 L 440,460 C 443,395 446,340 452,285 C 455,248 460,218 466,208 C 455,214 447,243 443,280 Z"
        fill="#EBBCC5"
        opacity="0.72"
      />
      {/* Index almond fingernail */}
      <path
        d="M 454,221 C 456,207 469,205 473,217 C 474,230 470,242 464,244 C 457,245 453,234 454,221 Z"
        fill="#FFF5F7"
        stroke="#080204"
        strokeWidth="2.3"
      />
      {/* Index DIP & PIP creases */}
      <path
        d="M 444,288 C 454,285 466,287 474,292 M 445,295 C 454,293 465,295 472,299"
        fill="none"
        stroke="#080204"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M 436,374 C 448,371 460,373 469,378 M 436,383 C 447,380 459,382 467,386"
        fill="none"
        stroke="#080204"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Palm Body & Metacarpal Knuckle Ridge */}
      <path
        d="M 358,552 C 362,516 376,472 396,448 C 414,427 438,425 466,431 C 484,435 496,438 502,442 L 502,608 C 492,638 468,668 430,680 C 402,688 378,682 362,664 C 344,643 352,598 358,552 Z"
        fill={`url(#${idPrefix}-skin)`}
        stroke="#080204"
        strokeWidth="5.8"
        strokeLinejoin="round"
      />
      {/* Palm crimson bounce-shadow along heel & outer ridge */}
      <path
        d="M 366,554 C 368,608 380,656 414,672 C 392,682 368,672 359,645 C 350,618 357,576 366,554 Z"
        fill={`url(#${idPrefix}-cel)`}
      />
      {/* Crisp Anime Palm Creases (Heart, Head, Life lines) */}
      <path
        d="M 402,492 C 425,498 456,502 486,496"
        fill="none"
        stroke="#080204"
        strokeWidth="2.1"
        strokeOpacity="0.65"
        strokeLinecap="round"
      />
      <path
        d="M 384,536 C 410,545 438,560 458,588"
        fill="none"
        stroke="#080204"
        strokeWidth="2.3"
        strokeOpacity="0.72"
        strokeLinecap="round"
      />
      <path
        d="M 390,520 C 418,522 444,528 464,540"
        fill="none"
        stroke="#080204"
        strokeWidth="1.9"
        strokeOpacity="0.58"
        strokeLinecap="round"
      />
      {!isRight && (
        <path
          d="M 442,608 C 446,622 444,638 438,650"
          fill="none"
          stroke="#080204"
          strokeWidth="1.7"
          strokeOpacity="0.45"
          strokeLinecap="round"
        />
      )}

      {/* Curled RING FINGER tucked across front-center */}
      <path
        d="M 434,462 C 448,444 476,438 493,454 C 503,464 503,498 495,526 C 488,547 466,556 449,544 C 433,534 426,506 430,482 Z"
        fill={`url(#${idPrefix}-skin)`}
        stroke="#080204"
        strokeWidth="5.2"
        strokeLinejoin="round"
      />
      {/* Ring finger shaded crease + knuckle lines */}
      <path
        d="M 442,494 C 458,487 478,488 494,497 M 446,522 C 458,527 473,527 485,520"
        fill="none"
        stroke="#080204"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M 434,504 C 438,530 456,548 476,546 C 454,552 432,534 430,506 Z"
        fill="#E9B8C2"
        opacity="0.72"
      />

      {/* Curled PINKY FINGER tucked neatly below ring finger */}
      <path
        d="M 436,536 C 452,524 479,522 493,538 C 502,548 501,578 490,602 C 481,618 460,623 445,610 C 431,599 428,572 432,552 Z"
        fill={`url(#${idPrefix}-skin)`}
        stroke="#080204"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path
        d="M 444,568 C 458,563 476,564 489,572 M 447,592 C 459,597 472,597 482,591"
        fill="none"
        stroke="#080204"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M 436,576 C 439,598 456,614 474,612 C 454,618 434,602 431,578 Z"
        fill="#E9B8C2"
        opacity="0.72"
      />

      {/* Sculpted THUMB wrapping cleanly inward across base */}
      <path
        d="M 358,618 C 350,584 358,540 378,512 C 392,492 414,484 429,496 C 441,506 441,532 426,558 C 414,580 403,604 398,632 C 393,658 370,654 358,618 Z"
        fill={`url(#${idPrefix}-skin)`}
        stroke="#080204"
        strokeWidth="5.4"
        strokeLinejoin="round"
      />
      {/* Thumb shadow & IP knuckle crease */}
      <path
        d="M 368,614 C 362,584 369,552 382,530 C 378,560 375,595 384,626 Z"
        fill="#E8B7C0"
        opacity="0.65"
      />
      <path
        d="M 384,548 C 398,554 410,562 418,572 M 381,558 C 394,563 406,571 413,580"
        fill="none"
        stroke="#080204"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      {/* Thumb glossy nail */}
      <path
        d="M 402,497 C 411,490 425,495 426,508 C 425,521 415,528 406,522 C 399,517 397,504 402,497 Z"
        fill="#FFF5F7"
        stroke="#080204"
        strokeWidth="2.3"
      />
    </g>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   2. MALEVOLENT SHRINE — HAND-DRAWN DEMONIC UPPER & LOWER JAWS WITH FANGS
   ═══════════════════════════════════════════════════════════════════════════ */

const UPPER_TEETH_PATHS: Array<{ d: string; highlight: string }> = [
  // Far-left molars
  { d: 'M 136,246 L 148,292 C 154,306 168,308 176,294 L 184,252 Z', highlight: 'M 150,256 L 158,288' },
  { d: 'M 183,254 L 194,312 C 201,329 216,329 224,310 L 234,264 Z', highlight: 'M 197,264 L 204,306' },
  { d: 'M 234,266 L 244,332 C 251,352 266,352 276,328 L 288,274 Z', highlight: 'M 248,276 L 254,324' },
  // Left giant curved canine fang
  { d: 'M 284,274 C 288,334 294,398 310,452 C 327,400 338,342 346,286 Z', highlight: 'M 303,294 C 304,340 307,385 312,418' },
  // Left incisors
  { d: 'M 346,288 L 352,366 C 362,380 384,380 394,364 L 402,296 Z', highlight: 'M 362,300 L 364,358' },
  { d: 'M 402,297 L 407,382 C 419,396 444,396 456,380 L 463,300 Z', highlight: 'M 420,308 L 422,372' },
  // Center pair (menacing notched incisors)
  { d: 'M 463,300 L 468,390 C 480,404 494,404 500,390 L 500,301 Z', highlight: 'M 476,312 L 478,380' },
  { d: 'M 500,301 L 500,390 C 506,404 520,404 532,390 L 537,300 Z', highlight: 'M 516,312 L 518,380' },
  // Right incisors
  { d: 'M 537,300 L 544,380 C 556,396 581,396 593,382 L 598,297 Z', highlight: 'M 564,308 L 566,372' },
  { d: 'M 598,296 L 606,364 C 616,380 638,380 648,366 L 654,288 Z', highlight: 'M 624,300 L 626,358' },
  // Right giant curved canine fang
  { d: 'M 654,286 C 662,342 673,400 690,452 C 706,398 712,334 716,274 Z', highlight: 'M 692,294 C 690,340 688,385 685,418' },
  // Far-right molars
  { d: 'M 712,274 L 724,328 C 734,352 749,352 756,332 L 766,266 Z', highlight: 'M 744,276 L 740,324' },
  { d: 'M 766,264 L 776,310 C 784,329 799,329 806,312 L 817,254 Z', highlight: 'M 792,264 L 788,306' },
  { d: 'M 816,252 L 824,294 C 832,308 846,306 852,292 L 864,246 Z', highlight: 'M 840,256 L 836,288' },
];

const LOWER_TEETH_PATHS: Array<{ d: string; highlight: string }> = [
  { d: 'M 156,742 L 166,698 C 174,686 188,686 196,700 L 204,740 Z', highlight: 'M 176,732 L 180,702' },
  { d: 'M 204,736 L 214,682 C 222,664 238,664 246,682 L 256,728 Z', highlight: 'M 226,724 L 228,688' },
  { d: 'M 256,726 L 266,664 C 274,644 290,644 300,664 L 310,718 Z', highlight: 'M 278,712 L 280,670' },
  // Left lower curved vampire fang
  { d: 'M 310,718 C 318,660 330,602 346,554 C 362,602 372,658 378,712 Z', highlight: 'M 342,698 C 344,654 346,612 348,582' },
  { d: 'M 378,710 L 386,634 C 396,618 416,618 426,634 L 434,704 Z', highlight: 'M 402,696 L 404,640' },
  { d: 'M 434,704 L 440,624 C 450,610 468,610 478,624 L 484,702 Z', highlight: 'M 456,692 L 458,630' },
  { d: 'M 484,702 L 490,620 C 496,608 504,608 510,620 L 516,702 Z', highlight: 'M 499,690 L 500,626' },
  { d: 'M 516,702 L 522,624 C 532,610 550,610 560,624 L 566,704 Z', highlight: 'M 540,692 L 542,630' },
  { d: 'M 566,704 L 574,634 C 584,618 604,618 614,634 L 622,710 Z', highlight: 'M 594,696 L 596,640' },
  // Right lower curved fang
  { d: 'M 622,712 C 628,658 638,602 654,554 C 670,602 682,660 690,718 Z', highlight: 'M 656,698 C 654,654 652,612 650,582' },
  { d: 'M 690,718 L 700,664 C 710,644 726,644 734,664 L 744,726 Z', highlight: 'M 718,712 L 716,670' },
  { d: 'M 744,728 L 754,682 C 762,664 778,664 786,682 L 796,736 Z', highlight: 'M 772,724 L 770,688' },
  { d: 'M 796,740 L 804,700 C 812,686 826,686 834,698 L 844,742 Z', highlight: 'M 822,732 L 818,702' },
];

export const ShrineUpperJawArtwork: React.FC = () => (
  <g>
    <defs>
      <linearGradient id="jaw-gum-top" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#1A0206" />
        <stop offset="52%" stopColor="#6D091D" />
        <stop offset="100%" stopColor="#E11D48" />
      </linearGradient>
      <linearGradient id="jaw-tooth-top" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#E6BEC6" />
        <stop offset="30%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#FFF7F8" />
      </linearGradient>
    </defs>

    {/* Upper Gum Ridge Arch + Dark Palate Backdrop */}
    <path
      d="M 48,150 C 180,224 345,256 500,256 C 655,256 820,224 952,150 L 920,252 C 795,296 655,318 500,318 C 345,318 205,296 80,252 Z"
      fill="url(#jaw-gum-top)"
      stroke="#060102"
      strokeWidth="6.5"
      strokeLinejoin="round"
    />
    {/* Upper bright scarlet rim sheen */}
    <path
      d="M 102,246 C 232,290 368,310 500,310 C 632,310 768,290 898,246"
      fill="none"
      stroke="#FF335C"
      strokeWidth="3.5"
      strokeOpacity="0.85"
    />
    {/* Manga hatch lines inside upper palate */}
    <g stroke="#080102" strokeWidth="2.5" strokeOpacity="0.5">
      {Array.from({ length: 19 }).map((_, i) => {
        const x = 140 + i * 40;
        const archY = 236 + Math.sin((i / 18) * Math.PI) * 52;
        return <line key={i} x1={x} y1={archY - 46} x2={x + (x < 500 ? 6 : -6)} y2={archY - 8} />;
      })}
    </g>

    {/* Individually Sculpted Fangs & Molars */}
    {UPPER_TEETH_PATHS.map((t, i) => (
      <g key={i}>
        <path
          d={t.d}
          fill="url(#jaw-tooth-top)"
          stroke="#080204"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d={t.highlight}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeOpacity="0.9"
        />
      </g>
    ))}
  </g>
);

export const ShrineLowerJawArtwork: React.FC = () => (
  <g>
    <defs>
      <linearGradient id="jaw-gum-bot" x1="0%" y1="100%" x2="0%" y2="0%">
        <stop offset="0%" stopColor="#1A0206" />
        <stop offset="52%" stopColor="#6D091D" />
        <stop offset="100%" stopColor="#E11D48" />
      </linearGradient>
      <linearGradient id="jaw-tooth-bot" x1="0%" y1="100%" x2="0%" y2="0%">
        <stop offset="0%" stopColor="#E6BEC6" />
        <stop offset="32%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#FFF7F8" />
      </linearGradient>
    </defs>

    {/* Lower Teeth behind gumline edge */}
    {LOWER_TEETH_PATHS.map((t, i) => (
      <g key={i}>
        <path
          d={t.d}
          fill="url(#jaw-tooth-bot)"
          stroke="#080204"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d={t.highlight}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeOpacity="0.88"
        />
      </g>
    ))}

    {/* Lower Mandible Gum Arch */}
    <path
      d="M 86,748 C 222,704 360,686 500,686 C 640,686 778,704 914,748 L 952,854 C 815,786 658,754 500,754 C 342,754 185,786 48,854 Z"
      fill="url(#jaw-gum-bot)"
      stroke="#060102"
      strokeWidth="6.5"
      strokeLinejoin="round"
    />
    <path
      d="M 118,748 C 244,710 370,694 500,694 C 630,694 756,710 882,748"
      fill="none"
      stroke="#FF335C"
      strokeWidth="3.5"
      strokeOpacity="0.82"
    />
    {/* Manga hatch lines inside mandible */}
    <g stroke="#080102" strokeWidth="2.4" strokeOpacity="0.48">
      {Array.from({ length: 17 }).map((_, i) => {
        const x = 165 + i * 42;
        const archY = 768 - Math.sin((i / 16) * Math.PI) * 52;
        return <line key={i} x1={x} y1={archY + 12} x2={x + (x < 500 ? 6 : -6)} y2={archY + 46} />;
      })}
    </g>
  </g>
);

/* ═══════════════════════════════════════════════════════════════════════════
   3. MALEVOLENT SHRINE — JAGGED INK-BLACK PAGODA & HORNED SPIRE SILHOUETTE
   ═══════════════════════════════════════════════════════════════════════════ */

export const MalevolentShrineArtwork: React.FC<{ idPrefix?: string }> = ({ idPrefix = 'ms' }) => (
  <g>
    <defs>
      <radialGradient id={`${idPrefix}-core-glow`} cx="50%" cy="62%" r="45%">
        <stop offset="0%" stopColor="#FFF7B2" />
        <stop offset="35%" stopColor="#FFAE00" />
        <stop offset="72%" stopColor="#FF1A3A" />
        <stop offset="100%" stopColor="#6D0614" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`${idPrefix}-ink`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#0E0306" />
        <stop offset="70%" stopColor="#080103" />
        <stop offset="100%" stopColor="#040001" />
      </linearGradient>
    </defs>

    {/* Blazing inner altar radiance behind open shrine maw */}
    <ellipse cx="500" cy="640" rx="220" ry="180" fill={`url(#${idPrefix}-core-glow)`} />

    {/* Sweeping Distant Bone/Gate Torii Side Pillars */}
    <path
      d="M 88,920 L 116,660 L 146,660 L 136,920 Z M 854,920 L 884,660 L 914,660 L 882,920 Z"
      fill="#100205"
      stroke="#060102"
      strokeWidth="3"
    />
    {/* Distant jagged rib-fences flanking base (extended wide for landscape + deep for tall portrait) */}
    <path
      d="M -420,860 L 220,860 L 220,1650 L -420,1650 Z M 780,860 L 1420,860 L 1420,1650 L 780,1650 Z"
      fill="#080103"
    />
    {Array.from({ length: 18 }).map((_, i) => (
      <path
        key={`fl-${i}`}
        d={`M ${-345 + i * 32},862 L ${-334 + i * 32},790 L ${-325 + i * 32},862 Z`}
        fill="#0D0204"
      />
    ))}
    {Array.from({ length: 18 }).map((_, i) => (
      <path
        key={`fr-${i}`}
        d={`M ${795 + i * 32},862 L ${805 + i * 32},790 L ${815 + i * 32},862 Z`}
        fill="#0D0204"
      />
    ))}

    {/* Foundation Stone/Timber Platform & Stair Steps (anchored solidly off bottom edge) */}
    <path
      d="M 190,828 L 810,828 L 842,870 L 158,870 Z M 120,870 L 880,870 L 1160,1650 L -160,1650 Z"
      fill={`url(#${idPrefix}-ink)`}
      stroke="#FF2B4A"
      strokeOpacity="0.45"
      strokeWidth="2.5"
    />
    {/* Solid abyssal foundation fill across entire lower band so zero seam/gap ever shows */}
    <rect x="-420" y="940" width="1840" height="720" fill="#050002" />
    {/* Central Stepped Altar Stairway with Golden Edge Glint */}
    <path d="M 412,828 L 588,828 L 622,945 L 378,945 Z" fill="#090103" />
    {[0, 1, 2, 3, 4].map((step) => (
      <line
        key={step}
        x1={408 - step * 8}
        y1={845 + step * 18}
        x2={592 + step * 8}
        y2={845 + step * 18}
        stroke="#FF9E1B"
        strokeOpacity={0.55 - step * 0.08}
        strokeWidth="2.5"
      />
    ))}

    {/* Open Demon Shrine Chamber Pillars (Veranda Support) */}
    <path d="M 278,615 L 316,615 L 308,828 L 268,828 Z" fill="#0A0103" />
    <path d="M 684,615 L 722,615 L 732,828 L 692,828 Z" fill="#0A0103" />
    <path d="M 358,608 L 386,608 L 382,828 L 352,828 Z" fill="#120206" />
    <path d="M 614,608 L 642,608 L 648,828 L 618,828 Z" fill="#120206" />

    {/* Blazing open Shrine Mouth (inner chamber with hanging rib fangs) */}
    <path
      d="M 386,616 C 430,580 570,580 614,616 L 614,820 L 386,820 Z"
      fill={`url(#${idPrefix}-core-glow)`}
    />
    {/* Hanging upper & lower bone teeth framing the shrine chamber */}
    <path
      d="M 386,616 L 414,660 L 436,618 L 460,678 L 484,614 L 500,664 L 516,614 L 540,678 L 564,618 L 586,660 L 614,616 Z"
      fill="#080103"
    />
    <path
      d="M 392,822 L 420,768 L 444,820 L 468,780 L 492,820 L 508,820 L 532,780 L 556,820 L 580,768 L 608,822 Z"
      fill="#080103"
    />
    {/* Tiny glowing altar core skull silhouette */}
    <circle cx="500" cy="726" r="24" fill="#FFF3A1" opacity="0.95" />
    <path d="M 484,724 L 496,728 L 486,734 Z M 516,724 L 504,728 L 514,734 Z" fill="#FF1E3C" />

    {/* Lower Veranda Railing */}
    <path d="M 218,768 L 368,768 L 368,784 L 218,784 Z M 632,768 L 782,768 L 782,784 L 632,784 Z" fill="#0B0103" />

    {/* Lower Tier Sweeping Pagoda Roof (Jagged Oni Eaves) */}
    <path
      d="M 48,608 C 122,592 184,562 246,518 L 754,518 C 816,562 878,592 952,608 C 912,624 850,628 796,622 L 732,638 C 680,620 620,618 564,624 L 500,636 L 436,624 C 380,618 320,620 268,638 L 204,622 C 150,628 88,624 48,608 Z"
      fill={`url(#${idPrefix}-ink)`}
      stroke="#FF3D5A"
      strokeOpacity="0.65"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    {/* Upturned Jagged Horned Corner Finials on Lower Roof */}
    <path
      d="M 50,608 C 26,574 14,540 20,502 C 38,538 64,562 96,578 Z M 950,608 C 974,574 986,540 980,502 C 962,538 936,562 904,578 Z"
      fill="#0B0103"
      stroke="#FFC700"
      strokeOpacity="0.55"
      strokeWidth="2"
    />

    {/* Upper Tier Neck Structure with Carved Rib Columns */}
    <path d="M 332,438 L 668,438 L 694,522 L 306,522 Z" fill="#0B0103" />
    {[360, 412, 464, 536, 588, 640].map((cx) => (
      <rect key={cx} x={cx - 6} y={442} width={12} height={76} fill="#FF2B4A" opacity="0.28" rx="3" />
    ))}

    {/* Colossal Upper Sweeping Pagoda Roof */}
    <path
      d="M 104,432 C 194,412 282,366 362,300 L 638,300 C 718,366 806,412 896,432 C 858,452 798,456 742,450 L 660,468 C 600,450 550,446 500,462 C 450,446 400,450 340,468 L 258,450 C 202,456 142,452 104,432 Z"
      fill={`url(#${idPrefix}-ink)`}
      stroke="#FFD166"
      strokeOpacity="0.65"
      strokeWidth="3.2"
      strokeLinejoin="round"
    />
    {/* Sweeping Curved Horned Corner Spires (Upper Roof) */}
    <path
      d="M 108,432 C 74,386 60,334 72,282 C 94,332 128,366 168,388 Z M 892,432 C 926,386 940,334 928,282 C 906,332 872,366 832,388 Z"
      fill="#0B0103"
      stroke="#FF3D5A"
      strokeOpacity="0.7"
      strokeWidth="2.4"
    />

    {/* Central Horned Oni Peak & Jagged Crown Spire */}
    <path
      d="M 380,308 L 432,250 C 458,218 480,180 500,136 C 520,180 542,218 568,250 L 620,308 Z"
      fill="#0B0103"
      stroke="#FFE066"
      strokeOpacity="0.72"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    {/* Twin Curving Demon Horns flanking Central Peak */}
    <path
      d="M 426,266 C 378,224 348,166 362,102 C 386,154 420,192 460,218 Z M 574,266 C 622,224 652,166 638,102 C 614,154 580,192 540,218 Z"
      fill="#0B0103"
      stroke="#FF2B55"
      strokeOpacity="0.75"
      strokeWidth="2.8"
      strokeLinejoin="round"
    />
    {/* Glowing Crimson Oni Crest Emblem */}
    <path
      d="M 500,206 L 522,244 L 500,264 L 478,244 Z"
      fill="#FF1744"
      stroke="#FFE066"
      strokeWidth="2.5"
    />
    {/* Roof Tile Ribbing Highlights */}
    <path
      d="M 156,422 C 254,394 336,348 408,296 M 844,422 C 746,394 664,348 592,296"
      fill="none"
      stroke="#FF5C77"
      strokeOpacity="0.55"
      strokeWidth="2.6"
    />
    <path
      d="M 96,600 C 174,580 238,554 294,522 M 904,600 C 826,580 762,554 706,522"
      fill="none"
      stroke="#FF5C77"
      strokeOpacity="0.5"
      strokeWidth="2.4"
    />
  </g>
);

/* ═══════════════════════════════════════════════════════════════════════════
   4. INFINITE VOID — HAND-DRAWN RIGHT HAND (ARTICULATED CROSSED FINGERS)
   ═══════════════════════════════════════════════════════════════════════════ */

export const VoidHandArtwork: React.FC<{
  indexRef: React.RefObject<SVGGElement | null>;
  middleRef: React.RefObject<SVGGElement | null>;
}> = ({ indexRef, middleRef }) => (
  <g>
    <defs>
      <linearGradient id="vh-skin" x1="0%" y1="0%" x2="100%" y2="80%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="65%" stopColor="#EFF9FF" />
        <stop offset="100%" stopColor="#B8E5FF" />
      </linearGradient>
      <linearGradient id="vh-cuff" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#0E2148" />
        <stop offset="48%" stopColor="#050C20" />
        <stop offset="100%" stopColor="#020510" />
      </linearGradient>
      <linearGradient id="vh-rim" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#00F5FF" />
        <stop offset="50%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#818CF8" />
      </linearGradient>
    </defs>

    {/* Soft cyan aura glow behind hand */}
    <ellipse cx="500" cy="495" rx="180" ry="260" fill="#00E5FF" opacity="0.16" />

    {/* Sleek Dark Sorcerer Uniform Sleeve Cuff (extended deep off bottom edge) */}
    <path
      d="M 384,740 L 616,740 L 686,1620 L 314,1620 Z"
      fill="url(#vh-cuff)"
      stroke="#02040D"
      strokeWidth="6"
    />
    <path
      d="M 386,744 L 316,1610 M 614,744 L 684,1610"
      fill="none"
      stroke="url(#vh-rim)"
      strokeWidth="4.5"
      strokeOpacity="0.92"
    />
    {/* Sleeve cuff tailored fold lines & gold-cyan button accent */}
    <path
      d="M 390,774 L 610,774 M 425,774 L 418,950 M 576,774 L 584,960"
      fill="none"
      stroke="#38BDF8"
      strokeOpacity="0.38"
      strokeWidth="2.8"
    />
    <circle cx="578" cy="816" r="8" fill="#00F0FF" stroke="#E0F7FF" strokeWidth="2.5" />

    {/* Forearm & Wrist emerging from cuff */}
    <path
      d="M 418,740 L 424,638 C 425,585 410,552 406,520 L 588,520 C 594,564 584,602 580,646 L 584,740 Z"
      fill="url(#vh-skin)"
      stroke="#060D21"
      strokeWidth="5.8"
      strokeLinejoin="round"
    />
    {/* Electric cyan rim highlight along left forearm edge */}
    <path
      d="M 424,734 L 429,638 C 430,590 416,558 412,526"
      fill="none"
      stroke="#00F5FF"
      strokeWidth="4"
      strokeLinecap="round"
      strokeOpacity="0.88"
    />

    {/* ARTICULATED INDEX FINGER (stays upright; middle swings over it!) */}
    <g ref={indexRef} style={{ transformOrigin: '478px 510px' }}>
      <path
        d="M 442,526 C 444,442 448,358 456,282 C 462,226 468,184 484,176 C 500,168 510,188 509,228 C 508,302 507,412 506,526 Z"
        fill="url(#vh-skin)"
        stroke="#060D21"
        strokeWidth="5.8"
        strokeLinejoin="round"
      />
      {/* Cyan rim highlight */}
      <path
        d="M 448,500 C 450,425 454,348 461,280 C 466,232 472,196 484,185"
        fill="none"
        stroke="#00F5FF"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      {/* Cel-shading right edge */}
      <path
        d="M 498,186 C 504,205 504,240 503,300 L 502,512 L 491,512 C 492,415 493,310 494,230 C 495,204 494,191 498,186 Z"
        fill="#A6DCFA"
        opacity="0.72"
      />
      {/* Sculpted glossy anime fingernail */}
      <path
        d="M 472,203 C 474,186 494,184 498,198 C 499,214 495,232 486,234 C 476,235 470,220 472,203 Z"
        fill="#FFFFFF"
        stroke="#060D21"
        strokeWidth="2.8"
      />
      <path d="M 479,195 C 483,191 490,192 492,198" fill="none" stroke="#7DD3FC" strokeWidth="2.2" />
      {/* DIP & PIP knuckle creases */}
      <path
        d="M 463,286 C 476,281 492,282 503,288 M 462,295 C 475,291 490,292 501,297"
        fill="none"
        stroke="#060D21"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M 455,390 C 472,384 490,385 502,392 M 456,401 C 472,396 488,397 500,403"
        fill="none"
        stroke="#060D21"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </g>

    {/* ARTICULATED MIDDLE FINGER (rotates/swings cleanly OVER index finger!) */}
    <g ref={middleRef} style={{ transformOrigin: '524px 510px' }}>
      {/* Soft drop shadow cast onto index finger when crossing */}
      <path
        d="M 502,520 C 503,430 505,340 509,254 C 512,194 522,158 538,154 C 553,150 562,174 560,218 C 557,298 552,412 548,526 Z"
        fill="#03122C"
        opacity="0.22"
        transform="translate(-8, 4)"
      />
      <path
        d="M 500,520 C 502,428 504,336 508,252 C 511,192 521,156 537,152 C 552,148 561,172 559,216 C 556,296 551,412 547,526 Z"
        fill="url(#vh-skin)"
        stroke="#060D21"
        strokeWidth="5.8"
        strokeLinejoin="round"
      />
      {/* Bright luminous cyan rim on left overlapping contour */}
      <path
        d="M 506,492 C 508,408 510,326 514,252 C 517,202 524,170 536,161"
        fill="none"
        stroke="#00F5FF"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      {/* Cel shade on inner right */}
      <path
        d="M 548,162 C 554,180 554,220 552,292 L 543,514 L 532,514 C 536,412 540,300 543,218 C 544,188 544,170 548,162 Z"
        fill="#9CD6F8"
        opacity="0.72"
      />
      {/* Middle finger glossy fingernail */}
      <path
        d="M 523,182 C 525,164 545,162 550,178 C 552,194 547,213 538,215 C 527,216 521,200 523,182 Z"
        fill="#FFFFFF"
        stroke="#060D21"
        strokeWidth="2.8"
      />
      <path d="M 531,174 C 535,170 542,171 544,177" fill="none" stroke="#7DD3FC" strokeWidth="2.2" />
      {/* DIP & PIP creases */}
      <path
        d="M 514,274 C 527,269 544,270 554,276 M 513,283 C 526,279 541,280 552,285"
        fill="none"
        stroke="#060D21"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M 508,382 C 524,376 542,377 553,384 M 508,393 C 523,388 540,389 551,395"
        fill="none"
        stroke="#060D21"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </g>

    {/* Palm / Front Knuckle Bridge */}
    <path
      d="M 404,522 C 402,482 426,456 462,452 C 508,448 564,458 594,488 C 618,512 622,556 610,596 C 594,648 552,672 504,672 C 452,672 414,642 406,594 Z"
      fill="url(#vh-skin)"
      stroke="#060D21"
      strokeWidth="6"
      strokeLinejoin="round"
    />
    {/* Palm anatomical creases */}
    <path
      d="M 432,576 C 466,584 504,598 532,626 M 438,546 C 478,546 516,554 550,572"
      fill="none"
      stroke="#060D21"
      strokeWidth="2.3"
      strokeOpacity="0.65"
      strokeLinecap="round"
    />

    {/* Curled RING FINGER tucked onto palm */}
    <path
      d="M 526,478 C 546,464 576,468 590,492 C 602,512 598,546 582,568 C 566,586 542,586 528,568 C 514,548 514,504 526,478 Z"
      fill="url(#vh-skin)"
      stroke="#060D21"
      strokeWidth="5.4"
      strokeLinejoin="round"
    />
    <path
      d="M 534,518 C 552,510 572,514 585,526 M 536,548 C 550,554 568,554 578,546"
      fill="none"
      stroke="#060D21"
      strokeWidth="2.3"
      strokeLinecap="round"
    />

    {/* Curled PINKY FINGER */}
    <path
      d="M 568,524 C 584,512 612,518 622,538 C 632,558 624,592 606,612 C 590,628 566,626 556,608 C 546,590 552,548 568,524 Z"
      fill="url(#vh-skin)"
      stroke="#060D21"
      strokeWidth="5.2"
      strokeLinejoin="round"
    />
    <path
      d="M 572,562 C 588,556 606,560 616,572 M 574,588 C 586,594 600,594 608,586"
      fill="none"
      stroke="#060D21"
      strokeWidth="2.2"
      strokeLinecap="round"
    />

    {/* Sculpted THUMB curled over ring & pinky knuckles */}
    <path
      d="M 404,590 C 398,548 416,506 446,488 C 472,472 504,480 518,504 C 530,526 520,554 494,568 C 468,582 448,600 438,632 C 426,650 408,634 404,590 Z"
      fill="url(#vh-skin)"
      stroke="#060D21"
      strokeWidth="5.6"
      strokeLinejoin="round"
    />
    {/* Bright cyan rim along thumb top curve */}
    <path
      d="M 412,560 C 420,524 442,498 470,490"
      fill="none"
      stroke="#00F5FF"
      strokeWidth="3.5"
      strokeLinecap="round"
    />
    {/* Thumb knuckle crease & nail */}
    <path
      d="M 438,538 C 454,544 468,552 478,564"
      fill="none"
      stroke="#060D21"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <path
      d="M 480,489 C 494,485 509,494 510,509 C 508,522 496,529 484,522 C 474,515 472,497 480,489 Z"
      fill="#FFFFFF"
      stroke="#060D21"
      strokeWidth="2.6"
    />
  </g>
);

/* ═══════════════════════════════════════════════════════════════════════════
   5. INFINITE VOID — HAND-DRAWN MACRO ANIME "SIX EYES" IRIS
   ═══════════════════════════════════════════════════════════════════════════ */

const IRIS_STRIATIONS = Array.from({ length: 56 }).map((_, i) => {
  const angle = (i / 56) * Math.PI * 2;
  const rInner = i % 3 === 0 ? 44 : 58 + (i % 5) * 4;
  const rOuter = i % 2 === 0 ? 156 : 138 - (i % 4) * 5;
  const spread = 0.022 + (i % 3) * 0.008;
  const x1 = 500 + Math.cos(angle) * rInner;
  const y1 = 500 + Math.sin(angle) * rInner;
  const x2 = 500 + Math.cos(angle - spread) * rOuter;
  const y2 = 500 + Math.sin(angle - spread) * rOuter;
  const x3 = 500 + Math.cos(angle + spread) * rOuter;
  const y3 = 500 + Math.sin(angle + spread) * rOuter;
  const fill =
    i % 4 === 0 ? '#FFFFFF' : i % 3 === 0 ? '#00F5FF' : i % 2 === 0 ? '#7DD3FC' : '#0284C7';
  const opacity = i % 4 === 0 ? 0.72 : i % 3 === 0 ? 0.65 : 0.45;
  return { d: `M ${x1.toFixed(1)},${y1.toFixed(1)} L ${x2.toFixed(1)},${y2.toFixed(1)} L ${x3.toFixed(1)},${y3.toFixed(1)} Z`, fill, opacity };
});

export const SixEyesArtwork: React.FC<{
  pupilRef: React.RefObject<SVGGElement | null>;
  irisRotRef: React.RefObject<SVGGElement | null>;
}> = ({ pupilRef, irisRotRef }) => (
  <g>
    <defs>
      <clipPath id="six-eyes-aperture">
        <path d="M 102,516 C 218,348 408,298 548,308 C 722,320 842,402 908,504 C 818,622 688,676 508,676 C 324,676 190,616 102,516 Z" />
      </clipPath>
      <radialGradient id="six-eyes-sclera" cx="50%" cy="46%" r="54%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="68%" stopColor="#EBF8FF" />
        <stop offset="100%" stopColor="#89BFF2" />
      </radialGradient>
      <radialGradient id="six-eyes-iris" cx="50%" cy="48%" r="50%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="28%" stopColor="#A5F3FC" />
        <stop offset="56%" stopColor="#00E5FF" />
        <stop offset="80%" stopColor="#0284C7" />
        <stop offset="100%" stopColor="#0C2D6B" />
      </radialGradient>
      <radialGradient id="six-eyes-nebula" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#00F5FF" stopOpacity="0.6" />
        <stop offset="50%" stopColor="#6366F1" stopOpacity="0.28" />
        <stop offset="100%" stopColor="#00F5FF" stopOpacity="0" />
      </radialGradient>
    </defs>

    {/* Subtle upper eyelid crease & anime white brow hair line */}
    <path
      d="M 138,342 C 290,242 535,212 852,276"
      fill="none"
      stroke="#E0F7FF"
      strokeWidth="6"
      strokeLinecap="round"
      opacity="0.38"
    />
    <path
      d="M 164,412 C 318,284 548,248 842,326"
      fill="none"
      stroke="#38BDF8"
      strokeOpacity="0.45"
      strokeWidth="2.8"
      strokeLinecap="round"
    />

    {/* Sclera + Iris clipped strictly inside almond eye opening */}
    <g clipPath="url(#six-eyes-aperture)">
      <rect x="60" y="250" width="880" height="500" fill="url(#six-eyes-sclera)" />

      {/* Upper eyelid drop shadow cast softly onto top of sclera & iris */}
      <path
        d="M 88,510 C 218,348 408,298 548,308 C 722,320 842,402 918,504 L 918,390 C 780,318 618,286 438,298 C 296,308 172,380 88,510 Z"
        fill="#0B3B78"
        opacity="0.28"
      />

      {/* Luminous Six Eyes Iris */}
      <circle cx="500" cy="498" r="168" fill="url(#six-eyes-iris)" />
      {/* Outer azure limbal ring */}
      <circle cx="500" cy="498" r="168" fill="none" stroke="#082F75" strokeWidth="14" />
      <circle cx="500" cy="498" r="158" fill="none" stroke="#00F5FF" strokeWidth="3.5" opacity="0.9" />

      {/* Rotating Crystalline Radial Iris Striations */}
      <g ref={irisRotRef} style={{ transformOrigin: '500px 498px' }}>
        {IRIS_STRIATIONS.map((st, idx) => (
          <path key={idx} d={st.d} fill={st.fill} opacity={st.opacity} />
        ))}
        {/* Swirling cloud-nebula rings inside iris */}
        <ellipse cx="500" cy="498" rx="112" ry="104" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeDasharray="36 18 14 22" opacity="0.72" />
        <ellipse cx="500" cy="498" rx="84" ry="88" fill="none" stroke="#E0F7FF" strokeWidth="2" strokeDasharray="20 14 40 16" opacity="0.68" />
        <circle cx="500" cy="498" r="134" fill="url(#six-eyes-nebula)" />
      </g>

      {/* Smoothly Dilating Deep Cosmic Pupil */}
      <g ref={pupilRef} style={{ transformOrigin: '500px 498px' }}>
        <circle cx="500" cy="498" r="46" fill="#030A1F" />
        <circle cx="500" cy="498" r="46" fill="none" stroke="#00F5FF" strokeWidth="4" />
        <circle cx="500" cy="498" r="32" fill="#000208" />
        <circle cx="500" cy="498" r="15" fill="#38BDF8" opacity="0.28" />
      </g>

      {/* Dazzling Anime Specular Catchlights (Upper-left window + micro diamonds) */}
      <path
        d="M 382,402 C 414,370 462,364 476,382 C 488,396 462,436 426,450 C 392,462 360,424 382,402 Z"
        fill="#FFFFFF"
        opacity="0.96"
      />
      <ellipse cx="596" cy="566" rx="34" ry="16" fill="#FFFFFF" opacity="0.88" transform="rotate(-18 596 566)" />
      <circle cx="446" cy="588" r="10" fill="#E0F7FF" opacity="0.92" />
      <path d="M 604,406 L 614,424 L 632,432 L 614,440 L 604,458 L 594,440 L 576,432 L 594,424 Z" fill="#FFFFFF" opacity="0.94" />
    </g>

    {/* Crisp Outer Rim Contour around Eye Opening */}
    <path
      d="M 102,516 C 218,348 408,298 548,308 C 722,320 842,402 908,504"
      fill="none"
      stroke="#062254"
      strokeWidth="9"
      strokeLinecap="round"
    />
    <path
      d="M 102,516 C 190,616 324,676 508,676 C 688,676 818,622 908,504"
      fill="none"
      stroke="#0A3573"
      strokeWidth="5.5"
      strokeLinecap="round"
    />

    {/* Pure-White Crystalline UPPER Eyelashes (gracefully curved tapered anime lash feathers) */}
    <path
      d="M 102,516 C 186,396 312,324 476,306 C 638,288 796,348 908,504 C 846,448 776,396 680,362 C 538,312 362,328 214,424 C 166,456 128,488 102,516 Z"
      fill="#FFFFFF"
      stroke="none"
    />
    <g fill="#FFFFFF" stroke="none">
      <path d="M 122,494 C 86,472 56,448 34,416 C 70,434 106,454 146,472 Z" />
      <path d="M 164,454 C 134,422 110,386 100,344 C 130,374 158,404 194,428 Z" />
      <path d="M 222,408 C 202,368 192,326 196,282 C 218,318 236,354 260,384 Z" />
      <path d="M 294,368 C 286,326 288,284 300,244 C 314,280 322,318 334,352 Z" />
      <path d="M 374,338 C 374,296 384,256 406,222 C 414,258 416,294 416,328 Z" />
      <path d="M 464,318 C 474,276 488,238 514,208 C 514,246 510,282 504,314 Z" />
      <path d="M 556,316 C 572,278 594,242 626,216 C 618,252 608,288 594,322 Z" />
      <path d="M 646,334 C 672,298 706,268 746,252 C 728,286 710,320 684,350 Z" />
      <path d="M 730,372 C 768,344 812,324 858,318 C 828,348 796,374 762,394 Z" />
      <path d="M 806,424 C 852,404 900,396 948,402 C 908,424 872,442 834,448 Z" />
      <path d="M 858,468 C 902,462 942,466 968,480 C 932,492 900,498 874,492 Z" />
    </g>

    {/* Pure-White Crystalline LOWER Eyelashes (delicate tapered anime curves) */}
    <g fill="#FFFFFF" stroke="none" opacity="0.95">
      <path d="M 164,578 C 138,602 108,618 76,626 C 110,602 138,582 184,592 Z" />
      <path d="M 232,616 C 212,650 188,678 158,698 C 186,664 212,638 258,628 Z" />
      <path d="M 318,650 C 306,688 292,722 272,748 C 296,712 318,684 348,658 Z" />
      <path d="M 414,672 C 412,710 406,742 396,766 C 418,732 432,704 446,674 Z" />
      <path d="M 512,676 C 518,714 520,746 518,772 C 534,738 542,706 544,674 Z" />
      <path d="M 610,668 C 626,704 638,734 646,758 C 652,724 646,694 638,662 Z" />
      <path d="M 702,646 C 728,676 750,700 772,716 C 760,686 742,660 726,634 Z" />
      <path d="M 786,612 C 822,632 856,646 890,652 C 862,628 832,610 806,596 Z" />
    </g>
  </g>
);

/* ═══════════════════════════════════════════════════════════════════════════
   6. SHIBUYA INCIDENT — NEON SCRAMBLE SKYLINE & ONMYOJI BARRIER RUNES
   ═══════════════════════════════════════════════════════════════════════════ */

export const ShibuyaSkylineArtwork: React.FC = () => (
  <g>
    <defs>
      <linearGradient id="shibuya-109" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#1A0634" />
        <stop offset="50%" stopColor="#320E5E" />
        <stop offset="100%" stopColor="#120426" />
      </linearGradient>
      <linearGradient id="shibuya-tower" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#111A44" />
        <stop offset="100%" stopColor="#090418" />
      </linearGradient>
      <linearGradient id="shibuya-billboard-pink" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FF2BD6" />
        <stop offset="100%" stopColor="#FF2A6D" />
      </linearGradient>
      <linearGradient id="shibuya-billboard-cyan" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#00F5FF" />
        <stop offset="100%" stopColor="#3B82F6" />
      </linearGradient>
      <linearGradient id="shibuya-billboard-amber" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FFE066" />
        <stop offset="100%" stopColor="#FF6B00" />
      </linearGradient>
    </defs>

    {/* Far Background Towers */}
    <path d="M 326,380 L 420,380 L 420,820 L 326,820 Z" fill="#12052A" />
    <path d="M 432,428 L 560,428 L 560,820 L 432,820 Z" fill="#0F0724" />
    <path d="M 572,332 L 664,332 L 664,820 L 572,820 Z" fill="#150630" />

    {/* Distant lit window matrices */}
    {Array.from({ length: 18 }).map((_, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      return (
        <rect
          key={`bw1-${i}`}
          x={448 + col * 34}
          y={452 + row * 34}
          width="18"
          height="10"
          rx="2"
          fill={i % 4 === 0 ? '#00F5FF' : i % 3 === 0 ? '#FF2BD6' : '#FFBE0B'}
          opacity={0.78}
        />
      );
    })}

    {/* LEFT: Iconic Curved Cylindrical 109-style Shibuya Tower */}
    <path
      d="M 102,216 C 148,196 226,196 276,216 L 298,840 L 82,840 Z"
      fill="url(#shibuya-109)"
      stroke="#FF2BD6"
      strokeWidth="3.5"
    />
    {/* 109 cylindrical crown cap */}
    <ellipse cx="190" cy="216" rx="86" ry="20" fill="#2A0950" stroke="#00F5FF" strokeWidth="3.5" />
    {/* Bright hot-magenta crown halo & stacked glowing neon bands */}
    <rect x="132" y="252" width="116" height="62" rx="12" fill="url(#shibuya-billboard-pink)" stroke="#FFFFFF" strokeWidth="2.5" />
    <text x="190" y="295" textAnchor="middle" fill="#FFFFFF" fontSize="38" fontWeight="900" fontFamily="system-ui, sans-serif">109</text>
    <path d="M 96,356 Q 190,378 282,356 M 92,424 Q 190,446 286,424 M 90,492 Q 190,514 290,492" fill="none" stroke="#00F5FF" strokeWidth="4" />
    <path d="M 92,556 Q 190,578 288,556 M 90,624 Q 190,644 292,624" fill="none" stroke="#FF2BD6" strokeWidth="3.5" />
    {/* Curved vertical neon sign */}
    <rect x="26" y="296" width="54" height="310" rx="8" fill="#180530" stroke="#FFBE0B" strokeWidth="3" />
    <text x="53" y="362" textAnchor="middle" fill="#FFE066" fontSize="34" fontWeight="900" fontFamily="serif">渋</text>
    <text x="53" y="426" textAnchor="middle" fill="#FFE066" fontSize="34" fontWeight="900" fontFamily="serif">谷</text>
    <text x="53" y="490" textAnchor="middle" fill="#FF2BD6" fontSize="32" fontWeight="900" fontFamily="serif">事</text>
    <text x="53" y="554" textAnchor="middle" fill="#FF2BD6" fontSize="32" fontWeight="900" fontFamily="serif">変</text>

    {/* RIGHT: Angular Faceted Glass Tower (Shibuya Sky / Scramble Square) */}
    <path
      d="M 678,128 L 892,168 L 938,840 L 664,840 Z"
      fill="url(#shibuya-tower)"
      stroke="#00F5FF"
      strokeWidth="3.5"
    />
    {/* Diagonal glass cross-bracing */}
    <g stroke="#00F5FF" strokeOpacity="0.32" strokeWidth="2.5">
      <line x1="678" y1="220" x2="906" y2="380" />
      <line x1="898" y1="240" x2="672" y2="410" />
      <line x1="670" y1="420" x2="922" y2="590" />
      <line x1="912" y1="440" x2="668" y2="620" />
    </g>
    {/* Giant glowing billboard screens */}
    <rect x="692" y="256" width="194" height="106" rx="10" fill="url(#shibuya-billboard-cyan)" stroke="#FFFFFF" strokeWidth="3" />
    <text x="789" y="302" textAnchor="middle" fill="#05081E" fontSize="24" fontWeight="900" fontFamily="monospace">SHIBUYA</text>
    <text x="789" y="340" textAnchor="middle" fill="#FFFFFF" fontSize="32" fontWeight="900" fontFamily="monospace">20:31</text>

    <rect x="706" y="394" width="188" height="84" rx="8" fill="url(#shibuya-billboard-amber)" stroke="#FFFFFF" strokeWidth="2.5" />
    <text x="800" y="449" textAnchor="middle" fill="#18020A" fontSize="32" fontWeight="900" fontFamily="serif">10.31</text>

    {/* Far-Right neon spire billboard */}
    <rect x="920" y="328" width="56" height="270" rx="8" fill="#1B0536" stroke="#FF2BD6" strokeWidth="3" />
    <circle cx="948" cy="368" r="14" fill="#00F5FF" />
    <rect x="932" y="402" width="32" height="60" rx="5" fill="#FF2BD6" />
    <rect x="932" y="482" width="32" height="60" rx="5" fill="#FFBE0B" />

    {/* Elevated Station Overpass Bridge (extended wide edge-to-edge) */}
    <path d="M -420,664 L 1420,664 L 1420,710 L -420,710 Z" fill="#0C031A" stroke="#A855F7" strokeWidth="3" />
    <path d="M -400,680 L 1400,680" stroke="#00F5FF" strokeOpacity="0.65" strokeWidth="2.5" strokeDasharray="24 14" />

    {/* Foreground Street Level / Scramble Crossing Zebra Perspective (sweeps seamlessly off bottom edge!) */}
    <path d="M -440,804 L 1440,804 L 1440,1680 L -440,1680 Z" fill="#070212" />
    {/* Perspective glowing crossing stripes extending deep to bottom */}
    {[-360, -240, -120, 0, 120, 240, 360].map((dx, i) => (
      <polygon
        key={`zb-${i}`}
        points={`${500 + dx * 0.45},816 ${500 + dx * 0.45 + 34},816 ${500 + dx * 2.2 + 120},1420 ${500 + dx * 2.2},1420`}
        fill={i % 2 === 0 ? '#00F5FF' : '#FF2BD6'}
        opacity="0.34"
      />
    ))}
    {/* Horizon street neon flare */}
    <line x1="-420" y1="804" x2="1420" y2="804" stroke="#FF2BD6" strokeWidth="4" />

    {/* Foreground Traffic Signal Gantries */}
    <g stroke="#06010D" fill="#06010D">
      <rect x="112" y="680" width="12" height="260" />
      <rect x="112" y="706" width="98" height="10" />
      <rect x="180" y="698" width="44" height="22" rx="4" fill="#18062E" stroke="#00F5FF" strokeWidth="2" />
      <circle cx="192" cy="709" r="5" fill="#FF2A6D" />
      <circle cx="212" cy="709" r="5" fill="#00F5FF" />

      <rect x="876" y="680" width="12" height="260" />
      <rect x="790" y="706" width="98" height="10" />
      <rect x="776" y="698" width="44" height="22" rx="4" fill="#18062E" stroke="#FF2BD6" strokeWidth="2" />
      <circle cx="788" cy="709" r="5" fill="#00F5FF" />
      <circle cx="808" cy="709" r="5" fill="#FFBE0B" />
    </g>
  </g>
);

export const SHIBUYA_RUNES: Array<{ x: number; y: number; char: string; size: number; color: string }> = [
  { x: 500, y: 155, char: '封', size: 66, color: '#00F5FF' },
  { x: 255, y: 295, char: '帳', size: 54, color: '#FF2BD6' },
  { x: 745, y: 295, char: '結', size: 54, color: '#00F5FF' },
  { x: 185, y: 500, char: '呪', size: 58, color: '#FF4FD8' },
  { x: 815, y: 500, char: '界', size: 58, color: '#00F5FF' },
  { x: 315, y: 715, char: '闇', size: 52, color: '#C084FC' },
  { x: 685, y: 715, char: '変', size: 52, color: '#FF2BD6' },
];
