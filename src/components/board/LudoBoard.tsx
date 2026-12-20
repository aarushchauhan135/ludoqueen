import React, { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Crown, Shield, Sparkles, Star } from 'lucide-react';
import {
  BOARD_THEME_MAP,
  CURSED_RUNE_TRACK_INDICES,
  DEFAULT_SEAT_COLORS,
  HOME_STRETCH_COORDS,
  OUTER_TRACK_COORDS,
  SEAT_START_TRACK_INDEX,
  STAR_TRACK_INDICES,
  TOKEN_COLOR_MAP,
  YARD_TOKEN_SLOTS,
} from '@shared/constants';
import {
  getBlockadeTrackIndices,
  getControlledOwner,
  getTeamId,
  getTokenBoardCoord,
  hasLaw,
} from '@shared/ludoEngine';
import type {
  BoardThemeId,
  FreezeTarget,
  GamePlayerState,
  GameState,
  SeatIndex,
  TokenColorId,
} from '@shared/types';
import { Token3D } from '@/components/ui/Token3D';

export interface HopOverride {
  playerId: string;
  tokenId: number;
  progress: number;
  reversePos?: number;
}

export interface CutBurstEffect {
  id: string;
  r: number;
  c: number;
  color: TokenColorId;
  isReverseCut?: boolean;
}

interface LudoBoardProps {
  game: GameState;
  themeId: BoardThemeId;
  selfPlayerId?: string;
  canInteractSeat: SeatIndex | null;
  canFreeze?: boolean;
  freezeTargets?: FreezeTarget[];
  overrideLegalKeys?: Set<string>;
  mineCandidateIndices?: Set<number>;
  hopOverride: HopOverride | null;
  cutBurst: CutBurstEffect | null;
  onSelectToken: (tokenId: number) => void;
  onOverrideTokenClick?: (playerId: string, tokenId: number) => void;
  onPlaceMineTile?: (trackIndex: number) => void;
  onFreezeToken?: (targetPlayerId: string, targetTokenId: number) => void;
}

const SEAT_YARD_BOX: Record<SeatIndex, { top: string; left: string }> = {
  0: { top: '60%', left: '0%' }, // Bottom-Left
  1: { top: '0%', left: '0%' }, // Top-Left
  2: { top: '0%', left: '60%' }, // Top-Right
  3: { top: '60%', left: '60%' }, // Bottom-Right
};

export const LudoBoard: React.FC<LudoBoardProps> = ({
  game,
  themeId,
  selfPlayerId,
  canInteractSeat,
  canFreeze = false,
  freezeTargets = [],
  overrideLegalKeys,
  mineCandidateIndices,
  hopOverride,
  cutBurst,
  onSelectToken,
  onOverrideTokenClick,
  onPlaceMineTile,
  onFreezeToken,
}) => {
  const theme = BOARD_THEME_MAP[themeId] || BOARD_THEME_MAP['royal-classic'];
  const isReverseMode = game.gameMode === 'reverse-cursed';
  const isTagTeam = game.gameMode === 'tag-team-2v2';
  const noMercyActive = hasLaw(game, 'law-no-mercy');
  const ceasefireActive = hasLaw(game, 'law-ceasefire');
  const vanishedStarSet = useMemo(() => new Set(game.vanishedStars ?? []), [game.vanishedStars]);
  const ownMineSet = useMemo(
    () => new Set((game.chaosMines ?? []).map((m) => m.trackIndex)),
    [game.chaosMines]
  );

  // Map each seat (0..3) to its player (if seated) or default seat color
  const seatPlayerMap = useMemo(() => {
    const map: Partial<Record<SeatIndex, GamePlayerState>> = {};
    for (const p of game.players) {
      map[p.seat] = p;
    }
    return map;
  }, [game.players]);

  const getSeatColor = (seat: SeatIndex) => {
    const p = seatPlayerMap[seat];
    return TOKEN_COLOR_MAP[p?.color ?? DEFAULT_SEAT_COLORS[seat]];
  };

  // In 2v2 Partner Carry, legal tokens belong to the carried teammate's seat
  const controlledOwnerSeat: SeatIndex | null = useMemo(() => {
    if (canInteractSeat === null) return null;
    const owner = getControlledOwner(game, canInteractSeat);
    return owner ? owner.seat : canInteractSeat;
  }, [canInteractSeat, game]);

  const freezeTargetKeys = useMemo(() => {
    const set = new Set<string>();
    if (canFreeze) {
      for (const t of freezeTargets) {
        set.add(`${t.playerId}-${t.tokenId}`);
      }
    }
    return set;
  }, [canFreeze, freezeTargets]);

  const blockades = useMemo(() => {
    if (!isTagTeam) return [];
    return getBlockadeTrackIndices(game);
  }, [game, isTagTeam]);

  // Build tile color metadata for outer track, home stretch, stars, and cursed runes
  const tileLookup = useMemo(() => {
    const startCellSeat = new Map<string, SeatIndex>();
    const homeStretchSeat = new Map<string, SeatIndex>();
    const starCells = new Map<string, number>();
    const runeCells = new Set<string>();

    ([0, 1, 2, 3] as SeatIndex[]).forEach((seat) => {
      const startCoord = OUTER_TRACK_COORDS[SEAT_START_TRACK_INDEX[seat]];
      startCellSeat.set(`${startCoord.r}-${startCoord.c}`, seat);
      for (const hc of HOME_STRETCH_COORDS[seat]) {
        homeStretchSeat.set(`${hc.r}-${hc.c}`, seat);
      }
    });

    for (const idx of STAR_TRACK_INDICES) {
      const c = OUTER_TRACK_COORDS[idx];
      starCells.set(`${c.r}-${c.c}`, idx);
    }

    for (const idx of CURSED_RUNE_TRACK_INDICES) {
      const c = OUTER_TRACK_COORDS[idx];
      runeCells.add(`${c.r}-${c.c}`);
    }

    const outerCoordToIdx = new Map<string, number>();
    OUTER_TRACK_COORDS.forEach((coord, i) => outerCoordToIdx.set(`${coord.r}-${coord.c}`, i));

    return { startCellSeat, homeStretchSeat, starCells, runeCells, outerCoordToIdx };
  }, []);

  // Compute live token positions + stack grouping so overlapping tokens never hide one another
  const positionedTokens = useMemo(() => {
    interface RawItem {
      player: GamePlayerState;
      tokenId: number;
      progress: number;
      reversePos?: number;
      r: number;
      c: number;
      isHopping: boolean;
      isLegal: boolean;
      isFrozen: boolean;
      isFreezeTarget: boolean;
      isOverrideTarget: boolean;
      hasRevengeMark: boolean;
      isShielded: boolean;
      hasBountyCrown: boolean;
    }

    const items: RawItem[] = [];
    for (const player of game.players) {
      for (const token of player.tokens) {
        const isHopping =
          hopOverride?.playerId === player.id && hopOverride?.tokenId === token.id;
        const effectiveProgress = isHopping ? hopOverride.progress : token.progress;
        const effectiveReversePos = isHopping ? hopOverride.reversePos : token.reversePos;
        const coord = getTokenBoardCoord(
          player.seat,
          token.id,
          effectiveProgress,
          effectiveReversePos
        );
        const keyStr = `${player.id}-${token.id}`;
        const isOverrideTarget = Boolean(overrideLegalKeys?.has(keyStr));
        const isLegal =
          !overrideLegalKeys &&
          controlledOwnerSeat === player.seat &&
          game.phase === 'WAIT_MOVE' &&
          game.legalTokenIds.includes(token.id) &&
          !hopOverride;
        const isFreezeTarget = freezeTargetKeys.has(keyStr);
        const hasRevengeMark = Boolean(
          token.revengeMarkFor &&
            (selfPlayerId
              ? token.revengeMarkFor.includes(selfPlayerId) || token.revengeMarkFor.length > 0
              : token.revengeMarkFor.length > 0)
        );
        const isShielded = (token.shieldRoundsLeft ?? 0) > 0;
        const hasBountyCrown = Boolean(
          game.bountyTarget &&
            game.bountyTarget.playerId === player.id &&
            game.bountyTarget.tokenId === token.id
        );

        items.push({
          player,
          tokenId: token.id,
          progress: effectiveProgress,
          reversePos: effectiveReversePos,
          r: coord.r,
          c: coord.c,
          isHopping,
          isLegal,
          isFrozen: (token.frozenTurns ?? 0) > 0,
          isFreezeTarget,
          isOverrideTarget,
          hasRevengeMark,
          isShielded,
          hasBountyCrown,
        });
      }
    }

    // Group by rounded cell key (except yard tokens which already have dedicated slots)
    const groups = new Map<string, RawItem[]>();
    for (const item of items) {
      const key =
        item.progress < 0 && item.reversePos === undefined
          ? `yard-${item.player.seat}-${item.tokenId}`
          : `${item.r.toFixed(2)}-${item.c.toFixed(2)}`;
      const list = groups.get(key) || [];
      list.push(item);
      groups.set(key, list);
    }

    return items.map((item) => {
      const key =
        item.progress < 0 && item.reversePos === undefined
          ? `yard-${item.player.seat}-${item.tokenId}`
          : `${item.r.toFixed(2)}-${item.c.toFixed(2)}`;
      const group = groups.get(key)!;
      const idx = group.indexOf(item);
      const count = group.length;

      let offsetX = 0;
      let offsetY = 0;
      let scale = 1;
      if (count > 1 && !item.isHopping) {
        // Keep mini-clusters tightly inside the 6.67% x 6.67% tile bounds (radius <= 1.2%)
        if (count === 2) {
          scale = 0.68;
          offsetX = idx === 0 ? -1.12 : 1.12;
          offsetY = 0;
        } else if (count === 3) {
          scale = 0.6;
          const tri: Array<[number, number]> = [
            [0, -1.1],
            [-1.12, 0.95],
            [1.12, 0.95],
          ];
          [offsetX, offsetY] = tri[idx] ?? [0, 0];
        } else {
          scale = 0.56;
          const colSlot = idx % 2 === 0 ? -1.08 : 1.08;
          const rowSlot = Math.floor(idx / 2) % 2 === 0 ? -1.08 : 1.08;
          offsetX = colSlot;
          offsetY = rowSlot;
        }
      }

      return {
        ...item,
        leftPct: ((item.c + 0.5) / 15) * 100 + offsetX,
        topPct: ((item.r + 0.5) / 15) * 100 + offsetY,
        scale,
        zIndex: item.isHopping
          ? 60
          : item.isFreezeTarget || item.isOverrideTarget
            ? 55
            : item.isLegal
              ? 45
              : 20 + idx,
      };
    });
  }, [
    controlledOwnerSeat,
    freezeTargetKeys,
    game.bountyTarget,
    game.legalTokenIds,
    game.phase,
    game.players,
    hopOverride,
    overrideLegalKeys,
    selfPlayerId,
  ]);

  const c0 = getSeatColor(0); // Bottom-Left
  const c1 = getSeatColor(1); // Top-Left
  const c2 = getSeatColor(2); // Top-Right
  const c3 = getSeatColor(3); // Bottom-Right

  return (
    <div
      className="relative w-full aspect-square max-w-[540px] mx-auto rounded-[22px] p-[7px] sm:p-[10px] shadow-[0_18px_45px_rgba(0,0,0,0.65)] select-none"
      style={{
        background: theme.boardFrame,
        boxShadow:
          theme.ambientStyle === 'void'
            ? '0 0 38px rgba(0,229,255,0.45), 0 18px 45px rgba(0,0,0,0.72)'
            : theme.ambientStyle === 'shibuya'
              ? '0 0 38px rgba(255,43,214,0.42), 0 0 18px rgba(0,245,255,0.28), 0 18px 45px rgba(0,0,0,0.72)'
              : theme.ambientStyle === 'shrine'
                ? '0 0 38px rgba(225,29,72,0.48), 0 18px 45px rgba(0,0,0,0.75)'
                : undefined,
      }}
    >
      {/* Inner beveled board surface */}
      <div
        className="relative w-full h-full rounded-[15px] overflow-hidden border border-black/30 shadow-inner"
        style={{ backgroundColor: theme.boardSurface }}
      >
        {/* JJK Ambient Board Backdrop Layer */}
        {theme.ambientStyle === 'shibuya' && (
          <div className="pointer-events-none absolute inset-0 z-0 opacity-45">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(168,85,247,0.55),transparent_68%)]" />
            <div className="absolute inset-0 bg-[linear-gradient(125deg,rgba(255,43,214,0.22)_0%,transparent_40%,rgba(0,245,255,0.22)_100%)]" />
          </div>
        )}
        {theme.ambientStyle === 'void' && (
          <div className="pointer-events-none absolute inset-0 z-0 opacity-60">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(0,240,255,0.45),rgba(59,130,246,0.18)_42%,transparent_72%)]" />
          </div>
        )}
        {theme.ambientStyle === 'shrine' && (
          <div className="pointer-events-none absolute inset-0 z-0 opacity-55">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(244,63,94,0.48),rgba(127,29,29,0.25)_48%,transparent_76%)]" />
          </div>
        )}

        <div
          className="relative z-[1] grid w-full h-full"
          style={{
            gridTemplateColumns: 'repeat(15, minmax(0, 1fr))',
            gridTemplateRows: 'repeat(15, minmax(0, 1fr))',
          }}
        >
          {Array.from({ length: 225 }).map((_, idx) => {
            const r = Math.floor(idx / 15);
            const c = idx % 15;

            const inYard =
              (r < 6 && c < 6) ||
              (r < 6 && c > 8) ||
              (r > 8 && c < 6) ||
              (r > 8 && c > 8);
            const inCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8;

            if (inYard || inCenter) {
              return <div key={idx} className="pointer-events-none" />;
            }

            const key = `${r}-${c}`;
            const startSeat = tileLookup.startCellSeat.get(key);
            const stretchSeat = tileLookup.homeStretchSeat.get(key);
            const starTrackIdx = tileLookup.starCells.get(key);
            const isStar = starTrackIdx !== undefined;
            const isStarBroken = noMercyActive || (starTrackIdx !== undefined && vanishedStarSet.has(starTrackIdx));
            const outerIdx = tileLookup.outerCoordToIdx.get(key);
            const hasOwnMine = outerIdx !== undefined && ownMineSet.has(outerIdx);
            const isMineCandidate = outerIdx !== undefined && Boolean(mineCandidateIndices?.has(outerIdx));
            const isRune = isReverseMode && tileLookup.runeCells.has(key);

            let bg = (r + c) % 2 === 0 ? theme.tileBg : theme.tileAltBg;
            const coloredSeat: SeatIndex | undefined = startSeat ?? stretchSeat;
            const seatColor = coloredSeat !== undefined ? getSeatColor(coloredSeat) : null;

            if (seatColor) {
              bg = seatColor.boardTint;
            } else if (isRune) {
              bg = theme.isDark ? '#3B0764' : '#EDE9FE';
            } else if (isStar) {
              bg = isStarBroken ? (theme.isDark ? '#3B0A14' : '#FEE2E2') : theme.safeTileBg;
            }

            const borderColor =
              coloredSeat !== undefined && theme.laneBorder
                ? theme.laneBorder
                : isMineCandidate
                  ? '#F472B6'
                  : isRune
                    ? '#C084FC'
                    : theme.tileBorder;

            return (
              <div
                key={idx}
                onClick={isMineCandidate && onPlaceMineTile && outerIdx !== undefined ? () => onPlaceMineTile(outerIdx) : undefined}
                className={`relative flex items-center justify-center border-[0.5px] ${
                  seatColor?.isRainbow ? 'animate-rainbow-hue' : ''
                } ${isMineCandidate ? 'cursor-pointer ring-2 ring-inset ring-pink-400 animate-pulse z-[6]' : ''}`}
                style={{
                  backgroundColor: bg,
                  borderColor,
                  boxShadow: seatColor?.isNeon
                    ? `inset 0 0 8px rgba(255,255,255,0.45)`
                    : isRune
                      ? 'inset 0 0 10px rgba(192,132,252,0.85)'
                      : theme.ambientStyle === 'shibuya' && coloredSeat !== undefined
                        ? 'inset 0 0 6px rgba(0,245,255,0.55)'
                        : undefined,
                }}
              >
                {/* Start Tile Star */}
                {startSeat !== undefined && (
                  <Star
                    className="w-[62%] h-[62%] drop-shadow-sm"
                    style={{
                      color: seatColor?.textOnColor || '#FFFFFF',
                      fill: 'rgba(255,255,255,0.3)',
                    }}
                  />
                )}
                {/* Safe Star Square (dimmed/cracked if No Mercy or Sudden Death vanished!) */}
                {isStar && (
                  <div className="relative w-full h-full flex items-center justify-center">
                    <Star
                      className={`w-[66%] h-[66%] ${isStarBroken ? 'opacity-35' : ''}`}
                      style={{
                        color: isStarBroken ? '#F43F5E' : theme.starColor,
                        fill: isStarBroken ? 'rgba(244,63,94,0.2)' : `${theme.starColor}33`,
                      }}
                    />
                    {isStarBroken && (
                      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-black text-rose-500 drop-shadow">
                        ✕
                      </span>
                    )}
                  </div>
                )}
                {/* Reverse Cursed Mode: Glowing Purple Cursed Rune Tile */}
                {isRune && (
                  <div className="relative w-full h-full flex items-center justify-center">
                    <span className="absolute inset-0.5 rounded-sm bg-fuchsia-500/35 animate-pulse" />
                    <Sparkles className="relative z-10 w-[64%] h-[64%] text-fuchsia-200 drop-shadow-[0_0_6px_rgba(217,70,239,0.95)]" />
                  </div>
                )}
                {/* Board Chaos: Owner-only Invisible Mine Marker */}
                {hasOwnMine && (
                  <span
                    className="pointer-events-none absolute top-0 right-0 text-[9px] leading-none drop-shadow"
                    title="Your Invisible Mine"
                  >
                    💣
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* 4 Corner 6x6 Home Yards */}
        {([0, 1, 2, 3] as SeatIndex[]).map((seat) => {
          const colorCfg = getSeatColor(seat);
          const pos = SEAT_YARD_BOX[seat];
          const player = seatPlayerMap[seat];
          const isTurn =
            (game.currentTurnSeat === seat || (isTagTeam && controlledOwnerSeat === seat)) &&
            game.phase !== 'GAME_OVER';
          const teamLabel = isTagTeam ? (getTeamId(seat) === 0 ? 'A' : 'B') : null;

          return (
            <div
              key={seat}
              className="absolute z-[2] w-[40%] h-[40%] p-[5.5%] border border-black/25 transition-all"
              style={{
                top: pos.top,
                left: pos.left,
                backgroundColor: colorCfg.boardTint,
              }}
            >
              {/* JJK Theme Ultraviolet / Cosmic / Crimson Yard Overlay */}
              {theme.ambientStyle === 'shibuya' && (
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(255,43,214,0.42),transparent_58%),radial-gradient(circle_at_80%_80%,rgba(0,245,255,0.34),transparent_55%)]" />
              )}
              {theme.ambientStyle === 'void' && (
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(0,240,255,0.38),transparent_65%)]" />
              )}
              {theme.ambientStyle === 'shrine' && (
                <div
                  className="pointer-events-none absolute inset-0 opacity-45"
                  style={{
                    background:
                      'repeating-linear-gradient(-38deg, transparent, transparent 16px, rgba(255,30,66,0.32) 16px, rgba(255,30,66,0.32) 18px)',
                  }}
                />
              )}

              {/* Rainbow animated backdrop overlay */}
              {colorCfg.isRainbow && (
                <div className="absolute inset-0 rainbow-bg-flow opacity-90 pointer-events-none" />
              )}

              {/* Active turn glowing yard rim */}
              {isTurn && (
                <div className="absolute inset-0 ring-4 ring-inset ring-amber-300/90 animate-pulse pointer-events-none z-10" />
              )}

              {/* Inner rounded yard tray */}
              <div
                className="relative z-10 w-full h-full rounded-[16px] shadow-[inset_0_3px_8px_rgba(0,0,0,0.28)] border-2 flex items-center justify-center"
                style={{
                  backgroundColor: theme.yardInnerBg,
                  borderColor:
                    theme.ambientStyle === 'shibuya'
                      ? 'rgba(0,245,255,0.7)'
                      : theme.ambientStyle === 'void'
                        ? 'rgba(125,211,252,0.75)'
                        : theme.ambientStyle === 'shrine'
                          ? 'rgba(251,113,133,0.7)'
                          : 'rgba(255,255,255,0.6)',
                }}
              >
                {/* Theme subtle ring inside yard tray */}
                {theme.ambientStyle === 'void' && (
                  <span className="pointer-events-none absolute inset-3 rounded-full border border-cyan-300/35" />
                )}
                {/* Player tag at bottom edge of yard */}
                {player && (
                  <span
                    className={`absolute -bottom-2 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold tracking-wide shadow truncate max-w-[92%] border ${
                      teamLabel === 'A'
                        ? 'bg-sky-950/95 text-cyan-200 border-cyan-300/70'
                        : teamLabel === 'B'
                          ? 'bg-rose-950/95 text-amber-200 border-amber-300/70'
                          : 'bg-indigo-950/90 text-amber-200 border-amber-400/50'
                    }`}
                  >
                    {teamLabel ? `[T${teamLabel}] ` : ''}
                    {player.username}
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {/* 4 Yard Token Socket Circles */}
        {([0, 1, 2, 3] as SeatIndex[]).map((seat) => {
          const colorCfg = getSeatColor(seat);
          return YARD_TOKEN_SLOTS[seat].map((slot, sIdx) => (
            <div
              key={`sock-${seat}-${sIdx}`}
              className={`pointer-events-none absolute z-[3] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-inner ${
                colorCfg.isRainbow ? 'rainbow-bg-flow' : ''
              }`}
              style={{
                width: '6.8%',
                height: '6.8%',
                left: `${((slot.c + 0.5) / 15) * 100}%`,
                top: `${((slot.r + 0.5) / 15) * 100}%`,
                backgroundColor: colorCfg.isRainbow ? undefined : `${colorCfg.primary}30`,
                borderColor: colorCfg.isRainbow ? '#FFFFFF' : `${colorCfg.primary}99`,
              }}
            />
          ));
        })}

        {/* Center 3x3 Home Goal Zone */}
        <div
          className="absolute z-[3] top-[40%] left-[40%] w-[20%] h-[20%] border border-black/30 overflow-hidden"
          style={{ backgroundColor: theme.centerBg }}
        >
          <svg viewBox="0 0 100 100" className="w-full h-full">
            {/* Top Triangle (Seat 2) */}
            <polygon
              points="0,0 100,0 50,50"
              fill={c2.boardTint}
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1.2"
              className={c2.isRainbow ? 'animate-rainbow-hue' : ''}
            />
            {/* Right Triangle (Seat 3) */}
            <polygon
              points="100,0 100,100 50,50"
              fill={c3.boardTint}
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1.2"
              className={c3.isRainbow ? 'animate-rainbow-hue' : ''}
            />
            {/* Bottom Triangle (Seat 0) */}
            <polygon
              points="0,100 100,100 50,50"
              fill={c0.boardTint}
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1.2"
              className={c0.isRainbow ? 'animate-rainbow-hue' : ''}
            />
            {/* Left Triangle (Seat 1) */}
            <polygon
              points="0,0 0,100 50,50"
              fill={c1.boardTint}
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1.2"
              className={c1.isRainbow ? 'animate-rainbow-hue' : ''}
            />

            {/* Infinite Void Event-Horizon Glow Overlay */}
            {theme.ambientStyle === 'void' && (
              <g>
                <circle cx="50" cy="50" r="30" fill="none" stroke="#E0F2FE" strokeWidth="2.5" opacity="0.7" />
                <circle cx="50" cy="50" r="21" fill="#000511" stroke="#00F0FF" strokeWidth="3.5" />
                <circle cx="50" cy="50" r="14" fill="none" stroke="#7DD3FC" strokeWidth="1.2" strokeDasharray="5 3" />
              </g>
            )}

            {/* Malevolent Shrine Torii-inspired scarlet & gold motif */}
            {theme.ambientStyle === 'shrine' && (
              <g>
                <line x1="12" y1="88" x2="88" y2="12" stroke="#FF1E42" strokeWidth="2.8" opacity="0.85" />
                <line x1="88" y1="88" x2="12" y2="12" stroke="#FB7185" strokeWidth="2" opacity="0.75" />
                <path d="M25 32 Q50 24 75 32" fill="none" stroke="#FBBF24" strokeWidth="5" strokeLinecap="round" />
                <line x1="30" y1="41" x2="70" y2="41" stroke="#E11D48" strokeWidth="3.5" strokeLinecap="round" />
                <line x1="36" y1="32" x2="36" y2="70" stroke="#FBBF24" strokeWidth="3.2" />
                <line x1="64" y1="32" x2="64" y2="70" stroke="#FBBF24" strokeWidth="3.2" />
              </g>
            )}

            {/* Shibuya Neon Cross Veil Emblem */}
            {theme.ambientStyle === 'shibuya' && (
              <g>
                <circle cx="50" cy="50" r="28" fill="none" stroke="#FF2BD6" strokeWidth="2.8" opacity="0.85" />
                <circle cx="50" cy="50" r="22" fill="rgba(7,3,20,0.85)" stroke="#00F5FF" strokeWidth="2.2" />
              </g>
            )}
          </svg>

          {/* Center Emblem */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {theme.ambientStyle === 'void' ? (
              <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-black border-2 border-cyan-300 shadow-[0_0_20px_rgba(0,240,255,0.95)] flex items-center justify-center">
                <span className="w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_12px_#e0f2fe]" />
              </div>
            ) : (
              <div
                className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full border-2 flex items-center justify-center ${
                  ceasefireActive
                    ? 'bg-cyan-950/95 border-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.95)]'
                    : theme.ambientStyle === 'shrine'
                      ? 'bg-rose-950/95 border-amber-300 shadow-[0_0_14px_rgba(244,63,94,0.9)]'
                      : theme.ambientStyle === 'shibuya'
                        ? 'bg-purple-950/95 border-fuchsia-400 shadow-[0_0_14px_rgba(255,43,214,0.9)]'
                        : 'bg-indigo-950/90 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.8)]'
                }`}
              >
                {ceasefireActive ? (
                  <Shield className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-200 fill-cyan-400/30" />
                ) : (
                  <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 fill-amber-300" />
                )}
              </div>
            )}
          </div>
        </div>

        {/* 2v2 Tag-Team Blockade Barrier Rings */}
        {blockades.map((b) => {
          const coord = OUTER_TRACK_COORDS[b.trackIndex];
          return (
            <div
              key={`blk-${b.trackIndex}-${b.teamId}`}
              className="pointer-events-none absolute z-[12] -translate-x-1/2 -translate-y-1/2 rounded-lg border-2 flex items-start justify-end"
              style={{
                width: '6.9%',
                height: '6.9%',
                left: `${((coord.c + 0.5) / 15) * 100}%`,
                top: `${((coord.r + 0.5) / 15) * 100}%`,
                borderColor: b.teamId === 0 ? '#22D3EE' : '#FBBF24',
                boxShadow:
                  b.teamId === 0
                    ? '0 0 12px rgba(34,211,238,0.85), inset 0 0 8px rgba(34,211,238,0.35)'
                    : '0 0 12px rgba(251,191,36,0.85), inset 0 0 8px rgba(251,191,36,0.35)',
              }}
              title={`Team ${b.teamId === 0 ? 'A' : 'B'} Blockade`}
            >
              <Shield
                className="w-2.5 h-2.5 -m-1 drop-shadow"
                style={{ color: b.teamId === 0 ? '#67E8F9' : '#FDE047', fill: '#0F172A' }}
              />
            </div>
          );
        })}

        {/* Cut / Capture Burst Effect (vivid crimson/purple slash flash for Reverse Cuts!) */}
        <AnimatePresence>
          {cutBurst && (
            <motion.div
              key={cutBurst.id}
              initial={{ scale: 0.4, opacity: 1 }}
              animate={{ scale: 2.15, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.65, ease: 'easeOut' }}
              style={{
                left: `${((cutBurst.c + 0.5) / 15) * 100}%`,
                top: `${((cutBurst.r + 0.5) / 15) * 100}%`,
              }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-[70] flex flex-col items-center"
            >
              <div
                className={`w-14 h-14 rounded-full blur-[2px] opacity-90 ${
                  cutBurst.isReverseCut
                    ? 'bg-gradient-to-tr from-fuchsia-600 via-rose-500 to-purple-950'
                    : 'bg-gradient-to-tr from-rose-500 via-amber-400 to-yellow-200'
                }`}
              />
              {cutBurst.isReverseCut && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-20 h-1 bg-gradient-to-r from-transparent via-fuchsia-200 to-transparent rotate-45 shadow-[0_0_10px_#f43f5e]" />
                  <div className="w-20 h-1 bg-gradient-to-r from-transparent via-rose-300 to-transparent -rotate-45 absolute shadow-[0_0_10px_#c026d3]" />
                </div>
              )}
              <span
                className={`absolute top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full border text-[11px] font-display font-bold shadow-lg whitespace-nowrap ${
                  cutBurst.isReverseCut
                    ? 'bg-purple-950/95 border-fuchsia-300 text-fuchsia-100'
                    : 'bg-rose-950/95 border-amber-300 text-amber-200'
                }`}
              >
                {cutBurst.isReverseCut ? 'CURSED KATA! ⚡' : 'KATA! ⚔️'}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Animated 3D Tokens Layer — outer wrapper preserves exact translate(-50%, -50%) without Framer transform clobbering */}
        <div className="absolute inset-0 z-10 pointer-events-none">
          {positionedTokens.map((item) => {
            const interactive = item.isLegal || item.isFreezeTarget || item.isOverrideTarget;
            return (
              <motion.div
                key={`${item.player.id}-${item.tokenId}`}
                initial={false}
                animate={{
                  left: `${item.leftPct}%`,
                  top: `${item.topPct}%`,
                }}
                transition={{
                  type: 'spring',
                  stiffness: 420,
                  damping: 27,
                  mass: 0.6,
                }}
                style={{
                  zIndex: item.zIndex,
                  width: '6.2%',
                  height: '6.2%',
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute flex items-center justify-center ${
                  interactive ? 'pointer-events-auto' : 'pointer-events-none'
                }`}
              >
                <motion.div
                  initial={false}
                  animate={{ scale: item.scale }}
                  transition={{ duration: 0.18 }}
                  className="w-full h-full flex items-center justify-center"
                >
                  <Token3D
                    color={item.player.color}
                    shape={item.player.shape}
                    size="full"
                    selectable={item.isLegal || item.isOverrideTarget}
                    isHopping={item.isHopping}
                    isFrozen={item.isFrozen}
                    isFreezeTarget={item.isFreezeTarget}
                    hasRevengeMark={item.hasRevengeMark}
                    isShielded={item.isShielded}
                    hasBountyCrown={item.hasBountyCrown}
                    onClick={
                      item.isOverrideTarget && onOverrideTokenClick
                        ? () => onOverrideTokenClick(item.player.id, item.tokenId)
                        : item.isFreezeTarget && onFreezeToken
                          ? () => onFreezeToken(item.player.id, item.tokenId)
                          : item.isLegal
                            ? () => onSelectToken(item.tokenId)
                            : undefined
                    }
                  />
                </motion.div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
