import React, { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Crown, Star } from 'lucide-react';
import {
  BOARD_THEME_MAP,
  DEFAULT_SEAT_COLORS,
  HOME_STRETCH_COORDS,
  OUTER_TRACK_COORDS,
  SEAT_START_TRACK_INDEX,
  STAR_TRACK_INDICES,
  TOKEN_COLOR_MAP,
  YARD_TOKEN_SLOTS,
} from '@shared/constants';
import { getTokenBoardCoord } from '@shared/ludoEngine';
import type {
  BoardThemeId,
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
}

export interface CutBurstEffect {
  id: string;
  r: number;
  c: number;
  color: TokenColorId;
}

interface LudoBoardProps {
  game: GameState;
  themeId: BoardThemeId;
  canInteractSeat: SeatIndex | null;
  hopOverride: HopOverride | null;
  cutBurst: CutBurstEffect | null;
  onSelectToken: (tokenId: number) => void;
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
  canInteractSeat,
  hopOverride,
  cutBurst,
  onSelectToken,
}) => {
  const theme = BOARD_THEME_MAP[themeId] || BOARD_THEME_MAP['royal-classic'];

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

  // Build tile color metadata for outer track & home stretch
  const tileLookup = useMemo(() => {
    const startCellSeat = new Map<string, SeatIndex>();
    const homeStretchSeat = new Map<string, SeatIndex>();
    const starCells = new Set<string>();

    ([0, 1, 2, 3] as SeatIndex[]).forEach((seat) => {
      const startCoord = OUTER_TRACK_COORDS[SEAT_START_TRACK_INDEX[seat]];
      startCellSeat.set(`${startCoord.r}-${startCoord.c}`, seat);
      for (const hc of HOME_STRETCH_COORDS[seat]) {
        homeStretchSeat.set(`${hc.r}-${hc.c}`, seat);
      }
    });

    for (const idx of STAR_TRACK_INDICES) {
      const c = OUTER_TRACK_COORDS[idx];
      starCells.add(`${c.r}-${c.c}`);
    }

    return { startCellSeat, homeStretchSeat, starCells };
  }, []);

  // Compute live token positions + stack grouping so overlapping tokens never hide one another
  const positionedTokens = useMemo(() => {
    interface RawItem {
      player: GamePlayerState;
      tokenId: number;
      progress: number;
      r: number;
      c: number;
      isHopping: boolean;
      isLegal: boolean;
    }

    const items: RawItem[] = [];
    for (const player of game.players) {
      for (const token of player.tokens) {
        const isHopping =
          hopOverride?.playerId === player.id && hopOverride?.tokenId === token.id;
        const effectiveProgress = isHopping ? hopOverride.progress : token.progress;
        const coord = getTokenBoardCoord(player.seat, token.id, effectiveProgress);
        const isLegal =
          canInteractSeat === player.seat &&
          game.phase === 'WAIT_MOVE' &&
          game.legalTokenIds.includes(token.id) &&
          !hopOverride;

        items.push({
          player,
          tokenId: token.id,
          progress: effectiveProgress,
          r: coord.r,
          c: coord.c,
          isHopping,
          isLegal,
        });
      }
    }

    // Group by rounded cell key (except yard tokens which already have dedicated slots)
    const groups = new Map<string, RawItem[]>();
    for (const item of items) {
      const key =
        item.progress < 0
          ? `yard-${item.player.seat}-${item.tokenId}`
          : `${item.r.toFixed(2)}-${item.c.toFixed(2)}`;
      const list = groups.get(key) || [];
      list.push(item);
      groups.set(key, list);
    }

    return items.map((item) => {
      const key =
        item.progress < 0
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
        zIndex: item.isHopping ? 60 : item.isLegal ? 45 : 20 + idx,
      };
    });
  }, [canInteractSeat, game.legalTokenIds, game.phase, game.players, hopOverride]);

  const c0 = getSeatColor(0); // Bottom-Left
  const c1 = getSeatColor(1); // Top-Left
  const c2 = getSeatColor(2); // Top-Right
  const c3 = getSeatColor(3); // Bottom-Right

  return (
    <div
      className="relative w-full aspect-square max-w-[540px] mx-auto rounded-[22px] p-[7px] sm:p-[10px] shadow-[0_18px_45px_rgba(0,0,0,0.65)] select-none"
      style={{ background: theme.boardFrame }}
    >
      {/* Inner beveled board surface */}
      <div
        className="relative w-full h-full rounded-[15px] overflow-hidden border border-black/30 shadow-inner"
        style={{ backgroundColor: theme.boardSurface }}
      >
        <div
          className="grid w-full h-full"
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
            const isStar = tileLookup.starCells.has(key);

            let bg = (r + c) % 2 === 0 ? theme.tileBg : theme.tileAltBg;
            let coloredSeat: SeatIndex | undefined = startSeat ?? stretchSeat;
            const seatColor = coloredSeat !== undefined ? getSeatColor(coloredSeat) : null;

            if (seatColor) {
              bg = seatColor.boardTint;
            } else if (isStar) {
              bg = theme.safeTileBg;
            }

            return (
              <div
                key={idx}
                className={`relative flex items-center justify-center border-[0.5px] ${
                  seatColor?.isRainbow ? 'animate-rainbow-hue' : ''
                }`}
                style={{
                  backgroundColor: bg,
                  borderColor: theme.tileBorder,
                  boxShadow:
                    seatColor?.isNeon
                      ? `inset 0 0 8px rgba(255,255,255,0.45)`
                      : undefined,
                }}
              >
                {/* Start Tile Star / Arrow */}
                {startSeat !== undefined && (
                  <Star
                    className="w-[62%] h-[62%] drop-shadow-sm"
                    style={{
                      color: seatColor?.textOnColor || '#FFFFFF',
                      fill: 'rgba(255,255,255,0.3)',
                    }}
                  />
                )}
                {/* Safe Star Square */}
                {isStar && (
                  <Star
                    className="w-[66%] h-[66%]"
                    style={{
                      color: theme.starColor,
                      fill: `${theme.starColor}33`,
                    }}
                  />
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
          const isTurn = game.currentTurnSeat === seat && game.phase !== 'GAME_OVER';

          return (
            <div
              key={seat}
              className="absolute w-[40%] h-[40%] p-[5.5%] border border-black/25 transition-all"
              style={{
                top: pos.top,
                left: pos.left,
                backgroundColor: colorCfg.boardTint,
              }}
            >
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
                className="relative z-10 w-full h-full rounded-[16px] shadow-[inset_0_3px_8px_rgba(0,0,0,0.22)] border-2 border-white/60 flex items-center justify-center"
                style={{ backgroundColor: theme.yardInnerBg }}
              >
                {/* Player tag at bottom/top edge of yard */}
                {player && (
                  <span
                    className="absolute -bottom-2 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold tracking-wide bg-indigo-950/90 text-amber-200 border border-amber-400/50 shadow truncate max-w-[90%]"
                  >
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
              className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-inner ${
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

        {/* Center 3x3 Home Goal Zone (4 colored triangles meeting at center) */}
        <div
          className="absolute top-[40%] left-[40%] w-[20%] h-[20%] border border-black/30 overflow-hidden"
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
          </svg>
          {/* Center Royal Crown Emblem */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-indigo-950/90 border-2 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.8)] flex items-center justify-center">
              <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 fill-amber-300" />
            </div>
          </div>
        </div>

        {/* Cut / Capture Burst Effect */}
        <AnimatePresence>
          {cutBurst && (
            <motion.div
              key={cutBurst.id}
              initial={{ scale: 0.4, opacity: 1 }}
              animate={{ scale: 2.1, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.65, ease: 'easeOut' }}
              style={{
                left: `${((cutBurst.c + 0.5) / 15) * 100}%`,
                top: `${((cutBurst.r + 0.5) / 15) * 100}%`,
              }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-[70] flex flex-col items-center"
            >
              <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-rose-500 via-amber-400 to-yellow-200 blur-[2px] opacity-85" />
              <span className="absolute top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full bg-rose-950/95 border border-amber-300 text-[11px] font-display font-bold text-amber-200 shadow-lg whitespace-nowrap">
                KATA! ⚔️
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Animated 3D Tokens Layer — outer wrapper preserves exact translate(-50%, -50%) without Framer transform clobbering */}
        <div className="absolute inset-0 pointer-events-none">
          {positionedTokens.map((item) => (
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
                item.isLegal ? 'pointer-events-auto' : 'pointer-events-none'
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
                  selectable={item.isLegal}
                  isHopping={item.isHopping}
                  onClick={item.isLegal ? () => onSelectToken(item.tokenId) : undefined}
                />
              </motion.div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
};
