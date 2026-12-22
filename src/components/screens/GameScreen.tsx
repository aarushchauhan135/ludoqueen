import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Bomb,
  Bot,
  Clock,
  Coins,
  Crown,
  Flame,
  HelpCircle,
  Lock,
  MessageCircle,
  Mic,
  MicOff,
  MoreHorizontal,
  Music,
  RotateCcw,
  ScrollText,
  Settings,
  Shield,
  Snowflake,
  Sparkles,
  Swords,
  Unlock,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  BOARD_THEME_MAP,
  CULLING_LAW_MAP,
  CULLING_TASK_MAP,
  isDomainIntroTheme,
  OUTER_TRACK_COORDS,
  REVENGE_CARD_MAP,
  TOKEN_COLOR_MAP,
  type DomainIntroThemeId,
} from '@shared/constants';
import {
  applyFreezeTarget,
  applyLawChoice,
  applyMove,
  applyRoll,
  chooseSmartBotFreezeTarget,
  chooseSmartBotLaw,
  chooseSmartBotToken,
  getControlledOwner,
  getLegalTokenIds,
  getTeamHomeCount,
  getTeamId,
  getTokenBoardCoord,
  getTokenOuterTrackIndex,
  hasLaw,
  isPlayerCarryingPartner,
  skipFreezeTurn,
} from '@shared/ludoEngine';
import { getMinePlacementCandidates } from '@shared/onlineModes';
import type {
  ActionBannerEvent,
  AudioSettings,
  BluffOutcomeEvent,
  BoardThemeId,
  EmojiId,
  EmojiReactionEvent,
  FreezeResult,
  GameModeId,
  GamePlayerState,
  GameState,
  LawBannerEvent,
  LawChoiceResult,
  LawId,
  MoveResult,
  RevengeCardId,
  RollResult,
  RoomState,
  SeatIndex,
} from '@shared/types';
import type { Socket } from 'socket.io-client';
import type { VoiceChatState } from '@/webrtc/useVoiceChat';
import {
  consumeOfflineQueuedRoll,
  handleOwnOnlineRollConsumed,
  ModDiceStrip,
} from '@mod';
import { soundEngine } from '@/audio/soundEngine';
import { LudoBoard, type CutBurstEffect, type HopOverride } from '@/components/board/LudoBoard';
import { DomainIntroOverlay } from '@/components/DomainIntroOverlay';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { Dice3D } from '@/components/ui/Dice3D';
import { EmojiReactionBar } from '@/components/ui/EmojiReactionBar';
import { GlossyButton } from '@/components/ui/GlossyButton';
import { ModeBadge } from '@/components/ui/ModeBadge';
import { Token3D } from '@/components/ui/Token3D';

interface GameScreenProps {
  mode: 'offline' | 'online';
  initialOfflineGame: GameState | null;
  room: RoomState | null;
  socket: Socket | null;
  selfPlayerId: string;
  voice: VoiceChatState;
  audioSettings: AudioSettings;
  unreadChat: number;
  incomingEmoji: EmojiReactionEvent | null;
  onToggleBgm: () => void;
  onUpdateAudioSettings: (next: AudioSettings) => void;
  onOpenSettings: () => void;
  onOpenHelp: (tab?: GameModeId | 'basics') => void;
  onOpenChat: () => void;
  onSendEmoji: (emoji: EmojiId) => void;
  onExitGame: () => void;
  onRestartOffline: () => void;
  onReturnOnlineLobby: () => void;
}

interface RollVisualState {
  seat: SeatIndex;
  playerId: string;
  username: string;
  value: number;
  isSix: boolean;
  isReverse: boolean;
  runeFlipped?: { from: number; to: number } | null;
  overdriveApplied?: boolean;
  key: number;
}

const wait = (ms: number) => new Promise<void>((res) => window.setTimeout(res, ms));

const formatSigned = (n: number, isReverse: boolean) =>
  isReverse && n > 0 ? `+${n}` : `${n}`;

export const GameScreen: React.FC<GameScreenProps> = ({
  mode,
  initialOfflineGame,
  room,
  socket,
  selfPlayerId,
  voice,
  audioSettings,
  unreadChat,
  incomingEmoji,
  onToggleBgm,
  onUpdateAudioSettings,
  onOpenSettings,
  onOpenHelp,
  onOpenChat,
  onSendEmoji,
  onExitGame,
  onRestartOffline,
  onReturnOnlineLobby,
}) => {
  const initialGame = mode === 'offline' ? initialOfflineGame : room?.game ?? null;
  const [game, setGame] = useState<GameState | null>(initialGame);
  const [rollingSeat, setRollingSeat] = useState<SeatIndex | null>(null);
  const [rollHold, setRollHold] = useState(false);
  const [rolledCallout, setRolledCallout] = useState<RollVisualState | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [pendingAction, setPendingAction] = useState<'roll' | 'move' | 'freeze' | 'law' | null>(null);
  const [hopOverride, setHopOverride] = useState<HopOverride | null>(null);
  const [cutBurst, setCutBurst] = useState<CutBurstEffect | null>(null);
  const [activeEmojis, setActiveEmojis] = useState<Record<string, { id: string; emoji: EmojiId }>>({});
  const [toastText, setToastText] = useState<string | null>(null);
  const [lawBanner, setLawBanner] = useState<LawBannerEvent | null>(null);
  const [actionBanner, setActionBanner] = useState<ActionBannerEvent | null>(null);
  const [screenShaking, setScreenShaking] = useState(false);
  const [showLawsModal, setShowLawsModal] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const lastSfxVolumeRef = useRef<number>(audioSettings.sfxVolume > 0 ? audioSettings.sfxVolume : 0.85);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  // Revenge Mode local card targeting
  const [activeCardTarget, setActiveCardTarget] = useState<{
    cardId: Exclude<RevengeCardId, 'snatch'>;
    ownTokenId?: number;
  } | null>(null);
  // Board Chaos mine placement toggle
  const [placingMine, setPlacingMine] = useState(false);
  // Liar's Dice claim picker
  const [declaredClaim, setDeclaredClaim] = useState<number>(6);
  const [privateGambleMsg, setPrivateGambleMsg] = useState<string | null>(null);
  const [activeIntroTheme, setActiveIntroTheme] = useState<DomainIntroThemeId | null>(() => {
    if ((audioSettings.domainIntrosEnabled ?? true) && initialGame && initialGame.turnSeq === 0) {
      const initTheme = room?.theme ?? initialGame.theme;
      if (isDomainIntroTheme(initTheme)) return initTheme;
    }
    return null;
  });
  const introPlayedOfflineRef = useRef<GameState | null>(initialOfflineGame);
  const introPlayedOnlineKeyRef = useRef<string | null>(
    mode === 'online' && initialGame && initialGame.turnSeq === 0 && room?.code
      ? `${room.code}:${room.theme}:${initialGame.turnSeq}`
      : null
  );

  const mountedRef = useRef(true);
  const offlineBusyRef = useRef(false);
  const animChainRef = useRef<Promise<void>>(Promise.resolve());
  const calloutTimerRef = useRef<number | null>(null);
  const pendingTimerRef = useRef<number | null>(null);
  const autoMoveTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const actionBannerTimerRef = useRef<number | null>(null);
  const onlineAutoMoveRef = useRef<number>(-1);
  const localTurnSeqRef = useRef<number>(initialGame?.turnSeq ?? -1);
  const lastActionBannerIdRef = useRef<string | null>(null);

  const commitGameState = useCallback((next: GameState) => {
    localTurnSeqRef.current = next.turnSeq;
    setGame(next);
  }, []);

  const triggerActionBanner = useCallback((banner: ActionBannerEvent | null | undefined) => {
    if (!banner || lastActionBannerIdRef.current === banner.id) return;
    lastActionBannerIdRef.current = banner.id;
    if (actionBannerTimerRef.current !== null) window.clearTimeout(actionBannerTimerRef.current);
    setActionBanner(banner);
    if (banner.kind === 'mine-boom') soundEngine.playExplosionSfx();
    else if (banner.kind === 'jackpot') soundEngine.playCasinoChime();
    else if (banner.kind === 'bluff' || banner.kind === 'sudden-death') soundEngine.playAlarmSfx();
    else if (banner.kind === 'card' && banner.title.includes('SHIELD')) soundEngine.playShieldSfx();
    else soundEngine.playGongSfx();
    if (banner.shake) {
      setScreenShaking(true);
      window.setTimeout(() => {
        if (mountedRef.current) setScreenShaking(false);
      }, 460);
    }
    actionBannerTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setActionBanner((cur) => (cur?.id === banner.id ? null : cur));
    }, 3000);
  }, []);

  const triggerLawBanner = useCallback((banner: LawBannerEvent | null | undefined) => {
    if (!banner) return;
    if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    setLawBanner(banner);
    if (banner.kind === 'added' || banner.kind === 'replaced' || banner.kind === 'repealed') {
      soundEngine.playGongSfx();
    } else if (banner.kind === 'curse') {
      soundEngine.playFreezeChains();
    } else {
      soundEngine.playRuneFlip();
    }
    bannerTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setLawBanner((cur) => (cur?.id === banner.id ? null : cur));
    }, 2800);
  }, []);

  const clearPendingAction = useCallback(() => {
    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    if (mountedRef.current) setPendingAction(null);
  }, []);

  const startPendingAction = useCallback((kind: 'roll' | 'move' | 'freeze' | 'law') => {
    if (pendingTimerRef.current !== null) window.clearTimeout(pendingTimerRef.current);
    setPendingAction(kind);
    pendingTimerRef.current = window.setTimeout(() => {
      pendingTimerRef.current = null;
      if (mountedRef.current) setPendingAction(null);
    }, 4000);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
      if (pendingTimerRef.current !== null) window.clearTimeout(pendingTimerRef.current);
      if (autoMoveTimerRef.current !== null) window.clearTimeout(autoMoveTimerRef.current);
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      if (actionBannerTimerRef.current !== null) window.clearTimeout(actionBannerTimerRef.current);
      soundEngine.setBgmRate(1.0);
    };
  }, []);

  // Speed up BGM tempo slightly during Board Chaos Sudden Death!
  useEffect(() => {
    if (game?.gameMode === 'board-chaos' && game.suddenDeath && game.phase !== 'GAME_OVER') {
      soundEngine.setBgmRate(1.2);
    } else {
      soundEngine.setBgmRate(1.0);
    }
  }, [game?.gameMode, game?.phase, game?.suddenDeath]);

  // Reset local declare claim whenever active player finishes a roll in Liar's Dice
  useEffect(() => {
    if (game?.gameMode === 'liars-dice' && game.phase === 'WAIT_DECLARE' && game.diceValue) {
      setDeclaredClaim(game.diceValue);
    }
  }, [game?.diceValue, game?.gameMode, game?.phase]);

  // Tick timer smoothly whenever any live deadline is active
  const hasActiveDeadline = Boolean(
    game &&
      ((game.phase === 'WAIT_FREEZE' && game.freezeDeadline) ||
        (game.phase === 'WAIT_LAW_CHOICE' && game.pendingLawChoice?.deadline) ||
        (game.phase === 'WAIT_BET' && game.betDeadline) ||
        (game.phase === 'WAIT_GAMBLE_BUFF' && game.gambleBuffDeadline) ||
        (game.phase === 'WAIT_SNATCH' && game.pendingSnatch?.deadline) ||
        (game.phase === 'WAIT_DECLARE' && game.declareDeadline) ||
        (game.phase === 'WAIT_BLUFF' && game.pendingBluff?.deadline) ||
        ((game.gameMode === 'culling' || game.gameMode === 'board-chaos') &&
          game.turnDeadline &&
          (game.phase === 'WAIT_ROLL' || game.phase === 'WAIT_MOVE')))
  );

  useEffect(() => {
    if (!hasActiveDeadline) return;
    setNowTick(Date.now());
    const id = window.setInterval(() => setNowTick(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [hasActiveDeadline]);

  const showRollCallout = useCallback((info: RollVisualState, durationMs = 1350) => {
    if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
    setRolledCallout(info);
    calloutTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) {
        setRolledCallout((cur) => (cur?.key === info.key ? null : cur));
      }
    }, durationMs);
  }, []);

  // Keep offline initial reset synced
  useEffect(() => {
    if (mode === 'offline' && initialOfflineGame) {
      const cloned = structuredClone(initialOfflineGame);
      localTurnSeqRef.current = cloned.turnSeq;
      setGame(cloned);
      setIsAnimating(false);
      setRollHold(false);
      setPendingAction(null);
      setRolledCallout(null);
      setHopOverride(null);
      setRollingSeat(null);
      setLawBanner(null);
      setShowLawsModal(false);
      setShowMoreMenu(false);
      offlineBusyRef.current = false;
      if (introPlayedOfflineRef.current !== initialOfflineGame) {
        introPlayedOfflineRef.current = initialOfflineGame;
        if (
          (audioSettings.domainIntrosEnabled ?? true) &&
          isDomainIntroTheme(cloned.theme)
        ) {
          setActiveIntroTheme(cloned.theme);
        } else {
          setActiveIntroTheme(null);
        }
      }
    }
  }, [audioSettings.domainIntrosEnabled, initialOfflineGame, mode]);

  // Sync online game state forward on reconnect / missed updates without reverting stale state
  useEffect(() => {
    if (mode !== 'online' || !room?.game) return;
    if (isAnimating || rollHold || rollingSeat !== null) return;
    const incoming = room.game;
    if (localTurnSeqRef.current === -1 || incoming.turnSeq > localTurnSeqRef.current) {
      commitGameState(incoming);
    }
    const onlineTheme = room.theme ?? incoming.theme;
    const matchKey = `${room.code}:${onlineTheme}:${incoming.turnSeq}`;
    if (
      incoming.turnSeq === 0 &&
      introPlayedOnlineKeyRef.current !== matchKey &&
      isDomainIntroTheme(onlineTheme)
    ) {
      introPlayedOnlineKeyRef.current = matchKey;
      if (audioSettings.domainIntrosEnabled ?? true) {
        setActiveIntroTheme(onlineTheme);
      }
    }
  }, [
    audioSettings.domainIntrosEnabled,
    commitGameState,
    isAnimating,
    mode,
    rollHold,
    rollingSeat,
    room?.code,
    room?.game,
    room?.theme,
  ]);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    window.setTimeout(() => {
      if (mountedRef.current) setToastText((cur) => (cur === msg ? null : cur));
    }, 2600);
  }, []);

  // Display incoming emoji reactions above sender avatar
  const triggerEmojiBubble = useCallback((senderId: string, emoji: EmojiId, id: string) => {
    setActiveEmojis((prev) => ({ ...prev, [senderId]: { id, emoji } }));
    window.setTimeout(() => {
      if (!mountedRef.current) return;
      setActiveEmojis((prev) => {
        if (prev[senderId]?.id !== id) return prev;
        const copy = { ...prev };
        delete copy[senderId];
        return copy;
      });
    }, 2350);
  }, []);

  useEffect(() => {
    if (incomingEmoji) {
      triggerEmojiBubble(incomingEmoji.senderId, incomingEmoji.emoji, incomingEmoji.id);
    }
  }, [incomingEmoji, triggerEmojiBubble]);

  // Hop-by-hop visual & audio animation for any move (handles forward, reverse, gap tile & 2v2 Partner Carry!)
  const animateMoveSequence = useCallback(
    async (
      result: MoveResult,
      actorPlayer: GamePlayerState,
      tokenOwner: GamePlayerState,
      finalState: GameState,
      options: { isOfflineHuman: boolean; attackerId: string | null }
    ) => {
      setIsAnimating(true);
      try {
        const steps: Array<{ progress: number; reversePos?: number }> =
          result.hopSteps ?? result.hopProgresses.map((p) => ({ progress: p }));
        for (let i = 0; i < steps.length; i++) {
          if (!mountedRef.current) return;
          const step = steps[i];
          setHopOverride({
            playerId: tokenOwner.id,
            tokenId: result.tokenId,
            progress: step.progress,
            reversePos: step.reversePos,
          });
          if (result.isBackward) {
            soundEngine.playReverseTokenPop(i);
          } else {
            soundEngine.playTokenPop(i);
          }
          await wait(steps.length > 7 ? 95 : 135);
        }

        if (!mountedRef.current) return;
        setHopOverride(null);
        commitGameState(finalState);

        if (result.captured.length > 0) {
          const lastStep = steps[steps.length - 1];
          const destCoord = getTokenBoardCoord(
            tokenOwner.seat,
            result.tokenId,
            result.toProgress,
            lastStep?.reversePos
          );
          setCutBurst({
            id: `${Date.now()}`,
            r: destCoord.r,
            c: destCoord.c,
            color: actorPlayer.color,
            isReverseCut: Boolean(result.isReverseCut),
          });
          soundEngine.playCutSound({
            attackerId: options.attackerId,
            isOfflineHuman: options.isOfflineHuman,
          });
          showToast(
            result.isReverseCut
              ? `${actorPlayer.username} CURSED KATA! +Bonus Roll!`
              : result.bonusRollsAwarded === 2
                ? `${actorPlayer.username} BLOODSHED KATA! +2 Bonus Rolls!`
                : `${actorPlayer.username} KATA! +1 Bonus Roll!`
          );
          window.setTimeout(() => {
            if (mountedRef.current) setCutBurst(null);
          }, 720);
        } else if (result.usedShortcut) {
          soundEngine.playRuneFlip();
          showToast(`${actorPlayer.username} took the Cursed Toll Shortcut!`);
        } else if (result.landedRune) {
          soundEngine.playRuneFlip();
          showToast(`${actorPlayer.username} hit a Cursed Rune! Next roll flips sign!`);
        } else if (result.usedOneOpenRescue) {
          showToast(`${tokenOwner.username} used their 1-Open Rescue!`);
        } else if (result.reachedHome) {
          soundEngine.playSafeChime();
          showToast(`${tokenOwner.username} entered Home! 👑`);
        } else if (result.landedSafe) {
          soundEngine.playSafeChime();
        }

        if (result.lawBanner) {
          triggerLawBanner(result.lawBanner);
        }
        if (result.actionBanner) {
          triggerActionBanner(result.actionBanner);
        }
        if (result.mineExplosion) {
          const mineCoord = OUTER_TRACK_COORDS[result.mineExplosion.trackIndex];
          if (mineCoord) {
            setCutBurst({
              id: `mine-${Date.now()}`,
              r: mineCoord.r,
              c: mineCoord.c,
              color: actorPlayer.color,
              isReverseCut: true,
            });
            window.setTimeout(() => {
              if (mountedRef.current) setCutBurst(null);
            }, 720);
          }
          soundEngine.playExplosionSfx();
          soundEngine.playCutSound({
            attackerId: result.mineExplosion.mineOwnerPlayerId,
            isOfflineHuman: false,
          });
        }
        if (result.completedTaskTitle) {
          showToast(`${actorPlayer.username} completed "${result.completedTaskTitle}"!`);
        }
        if (result.gameOver) {
          soundEngine.playWinFanfare();
        }

        await wait(135);
      } finally {
        if (mountedRef.current) {
          setHopOverride(null);
          setIsAnimating(false);
        }
      }
    },
    [commitGameState, showToast, triggerActionBanner, triggerLawBanner]
  );

  // Online Socket listeners for rolls, moves, freeze, and law decrees
  useEffect(() => {
    if (mode !== 'online' || !socket) return;

    const onRolled = ({
      result,
      game: nextGame,
    }: {
      result: RollResult;
      game: GameState;
      validTokenIds?: number[];
    }) => {
      clearPendingAction();
      if (result.playerId === selfPlayerId) {
        handleOwnOnlineRollConsumed();
      }
      animChainRef.current = animChainRef.current
        .catch(() => {})
        .then(async () => {
          if (!mountedRef.current) return;
          const roller = nextGame.players.find((p) => p.id === result.playerId);
          const rollerSeat = roller?.seat ?? null;
          const isReverse = nextGame.gameMode === 'reverse-cursed';
          setRollHold(true);
          setRollingSeat(rollerSeat);
          try {
            soundEngine.playDiceRoll();
            await wait(540);
            if (!mountedRef.current) return;
            setRollingSeat(null);

            if (result.runeFlipped) {
              soundEngine.playRuneFlip();
            }

            if (roller && !(result.isSecretRoll && roller.id !== selfPlayerId)) {
              showRollCallout(
                {
                  seat: roller.seat,
                  playerId: roller.id,
                  username: roller.username,
                  value: result.dice,
                  isSix: isReverse ? Math.abs(result.dice) === 6 : result.dice === 6,
                  isReverse,
                  runeFlipped: result.runeFlipped,
                  overdriveApplied: result.overdriveApplied,
                  key: Date.now(),
                },
                result.autoPassed || result.forfeitedThreeSixes ? 1250 : 1550
              );
            }

            if (result.gambleWinners?.length) {
              soundEngine.playCasinoChime();
            }

            if (result.lawBanner) {
              triggerLawBanner(result.lawBanner);
            }

            if (result.forfeitedThreeSixes) {
              showToast(`${roller?.username ?? 'Player'} rolled three ${isReverse ? '±6s' : '6s'}! Turn forfeited!`);
              await wait(900);
            } else if (result.freezeAutoSkipped) {
              showToast(`${roller?.username ?? 'Player'} rolled 0 — no track targets!`);
              await wait(800);
            } else if (result.autoPassed) {
              showToast(`${roller?.username ?? 'Player'} rolled ${formatSigned(result.dice, isReverse)} — no moves!`);
              await wait(900);
            } else {
              commitGameState(nextGame);
              if (result.dice === 0 && isReverse) {
                showToast(`${roller?.username ?? 'Player'} rolled 0 — CURSED FREEZE!`);
              } else if (result.runeFlipped) {
                showToast(
                  `Rune flipped ${formatSigned(result.runeFlipped.from, true)} → ${formatSigned(result.runeFlipped.to, true)}!`
                );
              } else if (roller && roller.id !== selfPlayerId) {
                showToast(`${roller.username} rolled ${formatSigned(result.dice, isReverse)}!`);
                await wait(440);
              }
              return;
            }

            if (!mountedRef.current) return;
            commitGameState(nextGame);
          } finally {
            if (mountedRef.current) {
              setRollingSeat(null);
              setRollHold(false);
            }
          }
        });
    };

    const onMoved = ({
      result,
      game: nextGame,
      cutSoundOwnerId,
    }: {
      result: MoveResult;
      game: GameState;
      cutSoundOwnerId: string | null;
    }) => {
      clearPendingAction();
      animChainRef.current = animChainRef.current
        .catch(() => {})
        .then(async () => {
          if (!mountedRef.current) return;
          const actor = nextGame.players.find((p) => p.id === result.playerId);
          const ownerId = result.tokenOwnerPlayerId ?? result.playerId;
          const owner = nextGame.players.find((p) => p.id === ownerId) ?? actor;
          if (!actor || !owner) {
            commitGameState(nextGame);
            return;
          }
          await animateMoveSequence(result, actor, owner, nextGame, {
            isOfflineHuman: false,
            attackerId: cutSoundOwnerId,
          });
        });
    };

    const onFroze = ({ result, game: nextGame }: { result: FreezeResult; game: GameState }) => {
      clearPendingAction();
      animChainRef.current = animChainRef.current
        .catch(() => {})
        .then(async () => {
          if (!mountedRef.current) return;
          commitGameState(nextGame);
          if (!result.skipped && result.targetPlayerId) {
            soundEngine.playFreezeChains();
            const victim = nextGame.players.find((p) => p.id === result.targetPlayerId);
            showToast(`⛓️ ${victim?.username ?? 'Token'} frozen in cursed chains for 1 turn!`);
          } else {
            showToast('Cursed Freeze skipped.');
          }
        });
    };

    const onLawChosen = ({
      result,
      game: nextGame,
    }: {
      result: LawChoiceResult;
      game: GameState;
    }) => {
      clearPendingAction();
      animChainRef.current = animChainRef.current
        .catch(() => {})
        .then(async () => {
          if (!mountedRef.current) return;
          commitGameState(nextGame);
          if (result.lawBanner) {
            triggerLawBanner(result.lawBanner);
          }
        });
    };

    const onStateSync = ({ game: nextGame, banner }: { game: GameState; banner?: ActionBannerEvent }) => {
      clearPendingAction();
      animChainRef.current = animChainRef.current
        .catch(() => {})
        .then(async () => {
          if (!mountedRef.current) return;
          commitGameState(nextGame);
          if (banner) triggerActionBanner(banner);
          else if (nextGame.lastActionBanner) triggerActionBanner(nextGame.lastActionBanner);
        });
    };

    const onBluffResolved = ({
      outcome,
      game: nextGame,
      cutSoundOwnerId,
    }: {
      outcome: BluffOutcomeEvent;
      game: GameState;
      cutSoundOwnerId: string | null;
    }) => {
      clearPendingAction();
      animChainRef.current = animChainRef.current
        .catch(() => {})
        .then(async () => {
          if (!mountedRef.current) return;
          commitGameState(nextGame);
          if (outcome.kind === 'caught-lying') {
            soundEngine.playAlarmSfx();
            soundEngine.playCutSound({ attackerId: cutSoundOwnerId, isOfflineHuman: false });
          } else if (outcome.kind === 'false-accusation') {
            soundEngine.playAlarmSfx();
            if (cutSoundOwnerId) {
              soundEngine.playCutSound({ attackerId: cutSoundOwnerId, isOfflineHuman: false });
            }
          } else if (cutSoundOwnerId) {
            soundEngine.playCutSound({ attackerId: cutSoundOwnerId, isOfflineHuman: false });
          }
          if (nextGame.lastActionBanner) triggerActionBanner(nextGame.lastActionBanner);
          showToast(outcome.message);
        });
    };

    const onGambleFeedback = ({ kind, message }: { kind: 'jackpot' | 'nerf'; message: string }) => {
      if (kind === 'jackpot') soundEngine.playCasinoChime();
      setPrivateGambleMsg(message);
      showToast(message);
      window.setTimeout(() => {
        if (mountedRef.current) setPrivateGambleMsg((cur) => (cur === message ? null : cur));
      }, 4200);
    };

    const onDisconnect = () => {
      clearPendingAction();
      if (mountedRef.current) {
        setRollingSeat(null);
        setRollHold(false);
        setIsAnimating(false);
      }
    };

    socket.on('game:rolled', onRolled);
    socket.on('game:moved', onMoved);
    socket.on('game:froze', onFroze);
    socket.on('game:law-chosen', onLawChosen);
    socket.on('game:state-sync', onStateSync);
    socket.on('game:bluff-resolved', onBluffResolved);
    socket.on('gamble:feedback', onGambleFeedback);
    socket.on('disconnect', onDisconnect);
    return () => {
      socket.off('game:rolled', onRolled);
      socket.off('game:moved', onMoved);
      socket.off('game:froze', onFroze);
      socket.off('game:law-chosen', onLawChosen);
      socket.off('game:state-sync', onStateSync);
      socket.off('game:bluff-resolved', onBluffResolved);
      socket.off('gamble:feedback', onGambleFeedback);
      socket.off('disconnect', onDisconnect);
    };
  }, [
    animateMoveSequence,
    clearPendingAction,
    commitGameState,
    mode,
    selfPlayerId,
    showRollCallout,
    showToast,
    socket,
    triggerActionBanner,
    triggerLawBanner,
  ]);

  // Offline Move Handler
  const executeOfflineMove = useCallback(
    async (currentState: GameState, playerId: string, tokenId: number) => {
      if (offlineBusyRef.current) return;
      offlineBusyRef.current = true;
      try {
        const next = structuredClone(currentState);
        const actor = next.players.find((p) => p.id === playerId)!;
        const result = applyMove(next, playerId, tokenId);
        const ownerId = result.tokenOwnerPlayerId ?? playerId;
        const owner = next.players.find((p) => p.id === ownerId) ?? actor;
        await animateMoveSequence(result, actor, owner, next, {
          isOfflineHuman: !actor.isBot,
          attackerId: null,
        });
      } finally {
        offlineBusyRef.current = false;
      }
    },
    [animateMoveSequence]
  );

  // Offline Roll Handler
  const executeOfflineRoll = useCallback(
    async (currentState: GameState, playerId: string) => {
      if (offlineBusyRef.current) return;
      offlineBusyRef.current = true;
      try {
        const roller = currentState.players.find((p) => p.id === playerId);
        if (!roller) return;
        const isReverse = currentState.gameMode === 'reverse-cursed';
        setRollHold(true);
        setRollingSeat(roller.seat);
        soundEngine.playDiceRoll();
        await wait(540);
        if (!mountedRef.current) return;
        setRollingSeat(null);

        const next = structuredClone(currentState);
        const offlineForcedDice = consumeOfflineQueuedRoll(currentState.gameMode);
        const result = applyRoll(next, playerId, offlineForcedDice);

        if (result.runeFlipped) {
          soundEngine.playRuneFlip();
        }

        showRollCallout(
          {
            seat: roller.seat,
            playerId: roller.id,
            username: roller.username,
            value: result.dice,
            isSix: isReverse ? Math.abs(result.dice) === 6 : result.dice === 6,
            isReverse,
            runeFlipped: result.runeFlipped,
            overdriveApplied: result.overdriveApplied,
            key: Date.now(),
          },
          result.autoPassed || result.forfeitedThreeSixes ? 1200 : 1500
        );

        if (result.lawBanner) {
          triggerLawBanner(result.lawBanner);
        }

        if (result.forfeitedThreeSixes) {
          setGame((prev) => (prev ? { ...prev, diceValue: result.dice } : prev));
          showToast(`${roller.username} rolled three ${isReverse ? '±6s' : '6s'}! Turn forfeited!`);
          await wait(780);
          if (!mountedRef.current) return;
          setGame(next);
          return;
        }
        if (result.freezeAutoSkipped) {
          setGame((prev) => (prev ? { ...prev, diceValue: 0 } : prev));
          showToast(`${roller.username} rolled 0 — no targets to freeze!`);
          await wait(720);
          if (!mountedRef.current) return;
          setGame(next);
          return;
        }
        if (result.autoPassed) {
          setGame((prev) => (prev ? { ...prev, diceValue: result.dice } : prev));
          showToast(`${roller.username} rolled ${formatSigned(result.dice, isReverse)} — no moves!`);
          await wait(680);
          if (!mountedRef.current) return;
          setGame(next);
          return;
        }

        setGame(next);
        if (result.dice === 0 && isReverse) {
          showToast(`${roller.username} rolled 0 — CURSED FREEZE (6s)!`);
        } else if (result.runeFlipped) {
          showToast(
            `Rune flipped ${formatSigned(result.runeFlipped.from, true)} → ${formatSigned(result.runeFlipped.to, true)}!`
          );
        } else if (result.overdriveApplied) {
          showToast(`Overdrive! Rolled 1 → turned into 6!`);
        } else {
          showToast(`${roller.username} rolled ${formatSigned(result.dice, isReverse)}!`);
        }

        // Auto-move convenience if human has only 1 distinct progress option (and not waiting for law choice or freeze)
        if (!roller.isBot && next.phase === 'WAIT_MOVE') {
          const owner = getControlledOwner(next, roller.seat) ?? roller;
          const uniqueProgresses = new Set(
            result.legalTokenIds.map((tid) => {
              const t = owner.tokens.find((tok) => tok.id === tid);
              return `${t?.progress}-${t?.reversePos ?? ''}`;
            })
          );
          if (uniqueProgresses.size === 1) {
            await wait(360);
            offlineBusyRef.current = false;
            setRollHold(false);
            await executeOfflineMove(next, playerId, result.legalTokenIds[0]);
            return;
          }
        } else if (roller.isBot) {
          await wait(450);
        }
      } finally {
        if (mountedRef.current) setRollHold(false);
        offlineBusyRef.current = false;
      }
    },
    [executeOfflineMove, showRollCallout, showToast, triggerLawBanner]
  );

  // Offline Freeze Handlers
  const executeOfflineFreeze = useCallback(
    (currentState: GameState, actorPlayerId: string, targetPlayerId: string, targetTokenId: number) => {
      if (offlineBusyRef.current) return;
      offlineBusyRef.current = true;
      try {
        const next = structuredClone(currentState);
        applyFreezeTarget(next, actorPlayerId, targetPlayerId, targetTokenId);
        soundEngine.playFreezeChains();
        const victim = next.players.find((p) => p.id === targetPlayerId);
        showToast(`⛓️ ${victim?.username ?? 'Token'} frozen in cursed chains for 1 turn!`);
        commitGameState(next);
      } finally {
        offlineBusyRef.current = false;
      }
    },
    [commitGameState, showToast]
  );

  const executeOfflineSkipFreeze = useCallback(
    (currentState: GameState, actorPlayerId: string) => {
      if (offlineBusyRef.current) return;
      offlineBusyRef.current = true;
      try {
        const next = structuredClone(currentState);
        skipFreezeTurn(next, actorPlayerId);
        showToast('Cursed Freeze skipped.');
        commitGameState(next);
      } finally {
        offlineBusyRef.current = false;
      }
    },
    [commitGameState, showToast]
  );

  // Offline Law Decree Handler
  const executeOfflineLawChoice = useCallback(
    (currentState: GameState, playerId: string, lawId: LawId, secondaryLawId?: LawId) => {
      if (offlineBusyRef.current) return;
      offlineBusyRef.current = true;
      try {
        const next = structuredClone(currentState);
        const res = applyLawChoice(next, playerId, lawId, secondaryLawId);
        commitGameState(next);
        if (res.lawBanner) triggerLawBanner(res.lawBanner);
      } finally {
        offlineBusyRef.current = false;
      }
    },
    [commitGameState, triggerLawBanner]
  );

  const emitOnlineMove = useCallback(
    (tokenId: number, seatIndex: SeatIndex, turnSeq: number) => {
      if (!socket) return;
      startPendingAction('move');
      socket.emit(
        'game:move',
        {
          roomCode: room?.code,
          playerId: selfPlayerId,
          seatIndex,
          tokenId,
        },
        (res?: { ok: boolean; error?: string }) => {
          if (!mountedRef.current) return;
          clearPendingAction();
          if (res && !res.ok) {
            if (onlineAutoMoveRef.current === turnSeq) onlineAutoMoveRef.current = -1;
            showToast(res.error || 'Could not move token');
          }
        }
      );
    },
    [clearPendingAction, room?.code, selfPlayerId, showToast, socket, startPendingAction]
  );

  // Online auto-move convenience when local player has only 1 distinct option (supports Partner Carry too!)
  useEffect(() => {
    if (autoMoveTimerRef.current !== null) {
      window.clearTimeout(autoMoveTimerRef.current);
      autoMoveTimerRef.current = null;
    }
    if (
      mode !== 'online' ||
      !game ||
      !socket ||
      isAnimating ||
      rollHold ||
      rollingSeat !== null ||
      pendingAction !== null
    ) {
      return;
    }
    if (game.phase !== 'WAIT_MOVE') return;
    const current = game.players.find((p) => p.seat === game.currentTurnSeat);
    if (!current || current.id !== selfPlayerId) return;
    if (onlineAutoMoveRef.current === game.turnSeq) return;
    if (game.legalTokenIds.length === 0) return;

    const owner = getControlledOwner(game, current.seat) ?? current;
    const uniqueProgs = new Set(
      game.legalTokenIds.map((tid) => {
        const t = owner.tokens.find((tok) => tok.id === tid);
        return `${t?.progress}-${t?.reversePos ?? ''}`;
      })
    );
    if (uniqueProgs.size === 1) {
      const tid = game.legalTokenIds[0];
      const seq = game.turnSeq;
      autoMoveTimerRef.current = window.setTimeout(() => {
        autoMoveTimerRef.current = null;
        if (!mountedRef.current) return;
        onlineAutoMoveRef.current = seq;
        emitOnlineMove(tid, current.seat, seq);
      }, 320);
      return () => {
        if (autoMoveTimerRef.current !== null) {
          window.clearTimeout(autoMoveTimerRef.current);
          autoMoveTimerRef.current = null;
        }
      };
    }
  }, [
    emitOnlineMove,
    game,
    isAnimating,
    mode,
    pendingAction,
    rollHold,
    rollingSeat,
    selfPlayerId,
    socket,
  ]);

  // Offline Timers for Freeze (6s), Law Choice (10s), and Law of Rush (8s)
  useEffect(() => {
    if (mode !== 'offline' || !game || isAnimating || rollHold || rollingSeat !== null || activeIntroTheme !== null) return;
    if (game.phase === 'GAME_OVER') return;

    if (game.phase === 'WAIT_FREEZE' && game.freezeDeadline) {
      const actor = game.players.find((p) => p.seat === game.currentTurnSeat);
      if (!actor || actor.isBot) return;
      const ms = Math.max(80, game.freezeDeadline - Date.now());
      const t = window.setTimeout(() => {
        if (!offlineBusyRef.current) executeOfflineSkipFreeze(game, actor.id);
      }, ms);
      return () => window.clearTimeout(t);
    }

    if (game.phase === 'WAIT_LAW_CHOICE' && game.pendingLawChoice) {
      const pending = game.pendingLawChoice;
      const chooser = game.players.find((p) => p.id === pending.playerId);
      if (!chooser || chooser.isBot) return;
      const ms = Math.max(80, pending.deadline - Date.now());
      const t = window.setTimeout(() => {
        if (offlineBusyRef.current) return;
        const activeLaws = game.activeLaws ?? [];
        if (pending.stage === 'repeal' && activeLaws.length > 0) {
          executeOfflineLawChoice(game, pending.playerId, 'law-of-repeal', activeLaws[0].id);
        } else if (pending.stage === 'replace' && pending.pendingLawToAdd && activeLaws.length > 0) {
          executeOfflineLawChoice(game, pending.playerId, pending.pendingLawToAdd, activeLaws[0].id);
        } else {
          const picked = pending.choices[0];
          const sec = picked === 'law-of-repeal' || activeLaws.length >= 5 ? activeLaws[0]?.id : undefined;
          executeOfflineLawChoice(game, pending.playerId, picked, sec);
        }
      }, ms);
      return () => window.clearTimeout(t);
    }

    if (
      game.gameMode === 'culling' &&
      game.turnDeadline &&
      (game.phase === 'WAIT_ROLL' || game.phase === 'WAIT_MOVE')
    ) {
      const actor = game.players.find((p) => p.seat === game.currentTurnSeat);
      if (!actor || actor.isBot) return;
      const ms = Math.max(80, game.turnDeadline - Date.now());
      const t = window.setTimeout(() => {
        if (offlineBusyRef.current) return;
        if (game.phase === 'WAIT_ROLL') {
          void executeOfflineRoll(game, actor.id);
        } else if (game.phase === 'WAIT_MOVE') {
          const tid = chooseSmartBotToken(game, actor.id);
          void executeOfflineMove(game, actor.id, tid);
        }
      }, ms);
      return () => window.clearTimeout(t);
    }
  }, [
    executeOfflineLawChoice,
    executeOfflineMove,
    executeOfflineRoll,
    executeOfflineSkipFreeze,
    game,
    isAnimating,
    mode,
    rollHold,
    rollingSeat,
    activeIntroTheme,
  ]);

  // Bot AI Turn Driver (Offline Mode — handles Roll, Move, Freeze 0, and Law Decree!)
  useEffect(() => {
    if (mode !== 'offline' || !game || isAnimating || rollHold || rollingSeat !== null || activeIntroTheme !== null) return;
    if (game.phase === 'GAME_OVER') return;

    if (game.phase === 'WAIT_LAW_CHOICE' && game.pendingLawChoice) {
      const chooser = game.players.find((p) => p.id === game.pendingLawChoice!.playerId);
      if (!chooser || !chooser.isBot) return;
      const timer = window.setTimeout(() => {
        if (!offlineBusyRef.current) {
          const pick = chooseSmartBotLaw(game, chooser.id);
          executeOfflineLawChoice(game, chooser.id, pick.lawId, pick.secondaryLawId);
        }
      }, 950);
      return () => window.clearTimeout(timer);
    }

    const current = game.players.find((p) => p.seat === game.currentTurnSeat);
    if (!current || !current.isBot) return;

    if (game.phase === 'WAIT_ROLL') {
      const timer = window.setTimeout(() => {
        if (!offlineBusyRef.current) void executeOfflineRoll(game, current.id);
      }, 520);
      return () => window.clearTimeout(timer);
    }

    if (game.phase === 'WAIT_MOVE') {
      const timer = window.setTimeout(() => {
        if (!offlineBusyRef.current) {
          const chosen = chooseSmartBotToken(game, current.id);
          void executeOfflineMove(game, current.id, chosen);
        }
      }, 420);
      return () => window.clearTimeout(timer);
    }

    if (game.phase === 'WAIT_FREEZE') {
      const timer = window.setTimeout(() => {
        if (!offlineBusyRef.current) {
          const target = chooseSmartBotFreezeTarget(game, current.id);
          if (target) executeOfflineFreeze(game, current.id, target.playerId, target.tokenId);
          else executeOfflineSkipFreeze(game, current.id);
        }
      }, 720);
      return () => window.clearTimeout(timer);
    }
  }, [
    executeOfflineFreeze,
    executeOfflineLawChoice,
    executeOfflineMove,
    executeOfflineRoll,
    executeOfflineSkipFreeze,
    game,
    isAnimating,
    mode,
    rollHold,
    rollingSeat,
    activeIntroTheme,
  ]);

  if (!game) return null;

  const gameMode: GameModeId = game.gameMode ?? 'classic';
  const isReverseMode = gameMode === 'reverse-cursed';
  const isTagTeam = gameMode === 'tag-team-2v2';
  const isCulling = gameMode === 'culling';
  const isGamble = gameMode === 'gamble';
  const isRevenge = gameMode === 'revenge';
  const isChaos = gameMode === 'board-chaos';
  const isLiars = gameMode === 'liars-dice';

  const themeId: BoardThemeId = room?.theme ?? game.theme;
  const theme = BOARD_THEME_MAP[themeId] || BOARD_THEME_MAP['royal-classic'];
  const currentPlayer = game.players.find((p) => p.seat === game.currentTurnSeat);
  const selfGamePlayer = game.players.find((p) => p.id === selfPlayerId);

  const canHumanInteractSeat: SeatIndex | null = (() => {
    if (
      activeIntroTheme !== null ||
      isAnimating ||
      rollHold ||
      rollingSeat !== null ||
      pendingAction !== null ||
      game.phase === 'GAME_OVER' ||
      !currentPlayer
    ) {
      return null;
    }
    if (mode === 'offline') {
      return currentPlayer.isBot ? null : currentPlayer.seat;
    }
    return currentPlayer.id === selfPlayerId ? currentPlayer.seat : null;
  })();

  const canSelfBet =
    isGamble &&
    game.phase === 'WAIT_BET' &&
    Boolean(selfGamePlayer && selfGamePlayer.finishedRank === null && selfGamePlayer.id !== currentPlayer?.id) &&
    game.gambleBets?.[selfPlayerId] === undefined;

  const canSelfGambleBuff =
    isGamble &&
    game.phase === 'WAIT_GAMBLE_BUFF' &&
    Boolean(game.pendingGambleBuffPlayerIds?.includes(selfPlayerId));

  const canSelfSnatch =
    isRevenge && game.phase === 'WAIT_SNATCH' && Boolean(game.canSelfSnatch);

  const canSelfDeclare =
    isLiars &&
    game.phase === 'WAIT_DECLARE' &&
    currentPlayer?.id === selfPlayerId;

  const canSelfCallBluff =
    isLiars &&
    game.phase === 'WAIT_BLUFF' &&
    Boolean(
      selfGamePlayer &&
        selfGamePlayer.finishedRank === null &&
        game.pendingBluff &&
        game.pendingBluff.rollerPlayerId !== selfPlayerId
    );

  // Override legal token keys for Revenge Card targeting OR Liar's Dice claimed move selection!
  const overrideLegalKeys: Set<string> | undefined = useMemo(() => {
    if (activeCardTarget && selfGamePlayer) {
      const set = new Set<string>();
      if (activeCardTarget.cardId === 'shield') {
        for (const t of selfGamePlayer.tokens) {
          if (getTokenOuterTrackIndex(selfGamePlayer.seat, t) !== null) {
            set.add(`${selfGamePlayer.id}-${t.id}`);
          }
        }
      } else if (activeCardTarget.cardId === 'push-back') {
        for (const opp of game.players) {
          if (opp.id === selfGamePlayer.id) continue;
          for (const t of opp.tokens) {
            if (getTokenOuterTrackIndex(opp.seat, t) !== null) set.add(`${opp.id}-${t.id}`);
          }
        }
      } else if (activeCardTarget.cardId === 'swap') {
        if (activeCardTarget.ownTokenId === undefined) {
          for (const t of selfGamePlayer.tokens) {
            if (getTokenOuterTrackIndex(selfGamePlayer.seat, t) !== null) {
              set.add(`${selfGamePlayer.id}-${t.id}`);
            }
          }
        } else {
          for (const opp of game.players) {
            if (opp.id === selfGamePlayer.id) continue;
            for (const t of opp.tokens) {
              if (getTokenOuterTrackIndex(opp.seat, t) !== null) set.add(`${opp.id}-${t.id}`);
            }
          }
        }
      }
      return set;
    }
    if (canSelfDeclare && selfGamePlayer) {
      const legalIds = getLegalTokenIds(selfGamePlayer, declaredClaim);
      return new Set(legalIds.map((tid) => `${selfGamePlayer.id}-${tid}`));
    }
    return undefined;
  }, [activeCardTarget, canSelfDeclare, declaredClaim, game.players, selfGamePlayer]);

  const mineCandidateIndices: Set<number> | undefined = useMemo(() => {
    if (!isChaos || !placingMine || !selfGamePlayer) return undefined;
    return new Set(getMinePlacementCandidates(game, selfGamePlayer.id));
  }, [game, isChaos, placingMine, selfGamePlayer]);

  const canHumanFreeze =
    canHumanInteractSeat !== null && game.phase === 'WAIT_FREEZE' && isReverseMode;

  const pendingLaw = game.phase === 'WAIT_LAW_CHOICE' ? game.pendingLawChoice : null;
  const canHumanChooseLaw = Boolean(
    pendingLaw &&
      (mode === 'offline'
        ? !game.players.find((p) => p.id === pendingLaw.playerId)?.isBot
        : pendingLaw.playerId === selfPlayerId)
  );

  const handleRollAction = () => {
    if (canHumanInteractSeat === null || game.phase !== 'WAIT_ROLL' || !currentPlayer) return;
    if (mode === 'offline') {
      void executeOfflineRoll(game, currentPlayer.id);
    } else if (socket) {
      startPendingAction('roll');
      socket.emit(
        'game:roll',
        {
          roomCode: room?.code,
          playerId: selfPlayerId,
          seatIndex: currentPlayer.seat,
        },
        (res?: { ok: boolean; error?: string }) => {
          if (!mountedRef.current) return;
          clearPendingAction();
          if (res && !res.ok) showToast(res.error || 'Could not roll dice');
        }
      );
    }
  };

  const handleSelectToken = (tokenId: number) => {
    if (canHumanInteractSeat === null || game.phase !== 'WAIT_MOVE' || !currentPlayer) return;
    if (mode === 'offline') {
      void executeOfflineMove(game, currentPlayer.id, tokenId);
    } else {
      if (autoMoveTimerRef.current !== null) {
        window.clearTimeout(autoMoveTimerRef.current);
        autoMoveTimerRef.current = null;
      }
      onlineAutoMoveRef.current = game.turnSeq;
      emitOnlineMove(tokenId, currentPlayer.seat, game.turnSeq);
    }
  };

  const handleFreezeToken = (targetPlayerId: string, targetTokenId: number) => {
    if (!canHumanFreeze || !currentPlayer) return;
    if (mode === 'offline') {
      executeOfflineFreeze(game, currentPlayer.id, targetPlayerId, targetTokenId);
    } else if (socket) {
      startPendingAction('freeze');
      socket.emit(
        'game:freeze',
        {
          roomCode: room?.code,
          playerId: selfPlayerId,
          targetPlayerId,
          targetTokenId,
        },
        (res?: { ok: boolean; error?: string }) => {
          if (!mountedRef.current) return;
          clearPendingAction();
          if (res && !res.ok) showToast(res.error || 'Could not freeze token');
        }
      );
    }
  };

  const handleSkipFreeze = () => {
    if (!canHumanFreeze || !currentPlayer) return;
    if (mode === 'offline') {
      executeOfflineSkipFreeze(game, currentPlayer.id);
    } else if (socket) {
      startPendingAction('freeze');
      socket.emit('game:skip-freeze', { roomCode: room?.code, playerId: selfPlayerId }, () => {
        clearPendingAction();
      });
    }
  };

  const handleLawPick = (lawId: LawId, secondaryLawId?: LawId) => {
    if (!pendingLaw || !canHumanChooseLaw) return;
    if (mode === 'offline') {
      executeOfflineLawChoice(game, pendingLaw.playerId, lawId, secondaryLawId);
    } else if (socket) {
      startPendingAction('law');
      socket.emit(
        'game:choose-law',
        {
          roomCode: room?.code,
          playerId: selfPlayerId,
          lawId,
          secondaryLawId,
        },
        (res?: { ok: boolean; error?: string }) => {
          if (!mountedRef.current) return;
          clearPendingAction();
          if (res && !res.ok) showToast(res.error || 'Could not enact law');
        }
      );
    }
  };

  const handleEmojiClick = (emoji: EmojiId) => {
    if (mode === 'online') {
      onSendEmoji(emoji);
    } else if (currentPlayer) {
      triggerEmojiBubble(currentPlayer.id, emoji, `${Date.now()}`);
    }
  };

  // Remember latest non-zero SFX volume so muting/unmuting game audio restores it cleanly
  useEffect(() => {
    if (audioSettings.sfxVolume > 0) {
      lastSfxVolumeRef.current = audioSettings.sfxVolume;
    }
  }, [audioSettings.sfxVolume]);

  // Close the 3-dot dropdown on outside tap or Escape
  useEffect(() => {
    if (!showMoreMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowMoreMenu(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showMoreMenu]);

  const isSfxMuted = audioSettings.sfxVolume <= 0;
  const isGameSoundMuted = !audioSettings.bgmEnabled && isSfxMuted;

  const handleToggleSfx = () => {
    onUpdateAudioSettings({
      ...audioSettings,
      sfxVolume: isSfxMuted ? lastSfxVolumeRef.current : 0,
    });
  };

  const handleToggleGameSound = () => {
    if (isGameSoundMuted) {
      onUpdateAudioSettings({
        ...audioSettings,
        bgmEnabled: true,
        sfxVolume: lastSfxVolumeRef.current,
      });
    } else {
      onUpdateAudioSettings({
        ...audioSettings,
        bgmEnabled: false,
        sfxVolume: 0,
      });
    }
  };

  // Online-Only Mode Action Handlers
  const handlePlaceBet = (guess: number) => {
    if (!socket || !canSelfBet) return;
    startPendingAction('roll');
    socket.emit('game:place-bet', { guess }, (res?: { ok: boolean; error?: string }) => {
      clearPendingAction();
      if (res && !res.ok) showToast(res.error || 'Could not place bet');
    });
  };

  const handleGambleBuff = (chosenNumber: number) => {
    if (!socket || !canSelfGambleBuff) return;
    startPendingAction('law');
    socket.emit('game:gamble-buff', { chosenNumber }, (res?: { ok: boolean; error?: string }) => {
      clearPendingAction();
      if (res && !res.ok) showToast(res.error || 'Could not apply boost');
    });
  };

  const handleSnatch = () => {
    if (!socket || !canSelfSnatch) return;
    startPendingAction('move');
    socket.emit('game:snatch', (res?: { ok: boolean; error?: string }) => {
      clearPendingAction();
      if (res && !res.ok) showToast(res.error || 'Could not snatch roll');
    });
  };

  const handleStartRevengeCard = (cardId: RevengeCardId) => {
    if (cardId === 'snatch') {
      showToast('Snatch triggers automatically as a 3s button when an opponent rolls!');
      return;
    }
    if (currentPlayer?.id !== selfPlayerId || (game.phase !== 'WAIT_ROLL' && game.phase !== 'WAIT_MOVE')) {
      showToast('Play Swap, Shield, or Push Back on your own turn!');
      return;
    }
    setActiveCardTarget({ cardId });
  };

  const handleOverrideTokenClick = (targetPlayerId: string, targetTokenId: number) => {
    if (canSelfDeclare && socket) {
      startPendingAction('move');
      socket.emit(
        'game:declare-and-move',
        { claimedDice: declaredClaim, tokenId: targetTokenId },
        (res?: { ok: boolean; error?: string }) => {
          clearPendingAction();
          if (res && !res.ok) showToast(res.error || 'Illegal claim move');
        }
      );
      return;
    }
    if (!activeCardTarget || !socket) return;
    if (activeCardTarget.cardId === 'shield') {
      socket.emit(
        'game:use-revenge-card',
        { cardId: 'shield', ownTokenId: targetTokenId },
        (res?: { ok: boolean; error?: string }) => {
          setActiveCardTarget(null);
          if (res && !res.ok) showToast(res.error || 'Could not shield token');
        }
      );
    } else if (activeCardTarget.cardId === 'push-back') {
      socket.emit(
        'game:use-revenge-card',
        { cardId: 'push-back', targetPlayerId, targetTokenId },
        (res?: { ok: boolean; error?: string }) => {
          setActiveCardTarget(null);
          if (res && !res.ok) showToast(res.error || 'Could not push token back');
        }
      );
    } else if (activeCardTarget.cardId === 'swap') {
      if (activeCardTarget.ownTokenId === undefined) {
        setActiveCardTarget({ cardId: 'swap', ownTokenId: targetTokenId });
      } else {
        socket.emit(
          'game:use-revenge-card',
          {
            cardId: 'swap',
            ownTokenId: activeCardTarget.ownTokenId,
            targetPlayerId,
            targetTokenId,
          },
          (res?: { ok: boolean; error?: string }) => {
            setActiveCardTarget(null);
            if (res && !res.ok) showToast(res.error || 'Could not swap tokens');
          }
        );
      }
    }
  };

  const handlePlaceMine = (trackIndex: number) => {
    if (!socket) return;
    socket.emit('game:place-mine', { trackIndex }, (res?: { ok: boolean; error?: string }) => {
      setPlacingMine(false);
      if (res && !res.ok) showToast(res.error || 'Cannot place mine there');
      else showToast('Secret mine planted! Only you can see it.');
    });
  };

  const handleDeclarePass = () => {
    if (!socket || !canSelfDeclare) return;
    startPendingAction('move');
    socket.emit(
      'game:declare-and-move',
      { claimedDice: declaredClaim, tokenId: null },
      (res?: { ok: boolean; error?: string }) => {
        clearPendingAction();
        if (res && !res.ok) showToast(res.error || 'Could not pass with claim');
      }
    );
  };

  const handleCallBluff = () => {
    if (!socket || !canSelfCallBluff) return;
    startPendingAction('move');
    socket.emit('game:call-bluff', (res?: { ok: boolean; error?: string }) => {
      clearPendingAction();
      if (res && !res.ok) showToast(res.error || 'Bluff window closed');
    });
  };

  const betSecondsLeft =
    game.phase === 'WAIT_BET' && game.betDeadline
      ? Math.max(0, Math.ceil((game.betDeadline - nowTick) / 1000))
      : 0;
  const buffSecondsLeft =
    game.phase === 'WAIT_GAMBLE_BUFF' && game.gambleBuffDeadline
      ? Math.max(0, Math.ceil((game.gambleBuffDeadline - nowTick) / 1000))
      : 0;
  const snatchSecondsLeft =
    game.phase === 'WAIT_SNATCH' && game.pendingSnatch?.deadline
      ? Math.max(0, Math.ceil((game.pendingSnatch.deadline - nowTick) / 1000))
      : 0;
  const declareSecondsLeft =
    game.phase === 'WAIT_DECLARE' && game.declareDeadline
      ? Math.max(0, Math.ceil((game.declareDeadline - nowTick) / 1000))
      : 0;
  const bluffSecondsLeft =
    game.phase === 'WAIT_BLUFF' && game.pendingBluff?.deadline
      ? Math.max(0, Math.ceil((game.pendingBluff.deadline - nowTick) / 1000))
      : 0;

  const freezeSecondsLeft =
    game.phase === 'WAIT_FREEZE' && game.freezeDeadline
      ? Math.max(0, Math.ceil((game.freezeDeadline - nowTick) / 1000))
      : 0;

  const lawSecondsLeft =
    pendingLaw?.deadline ? Math.max(0, Math.ceil((pendingLaw.deadline - nowTick) / 1000)) : 0;

  const rushSecondsLeft =
    (isCulling || isChaos) &&
    game.turnDeadline &&
    (game.phase === 'WAIT_ROLL' || game.phase === 'WAIT_MOVE') &&
    (!isCulling || hasLaw(game, 'law-rush'))
      ? Math.max(0, Math.ceil((game.turnDeadline - nowTick) / 1000))
      : null;

  const activeLaws = game.activeLaws ?? [];
  const team0Home = isTagTeam ? getTeamHomeCount(game, 0) : 0;
  const team1Home = isTagTeam ? getTeamHomeCount(game, 1) : 0;

  const getPlayerAtSeat = (seat: SeatIndex) => game.players.find((p) => p.seat === seat);

  const renderPlayerPod = (seat: SeatIndex) => {
    const p = getPlayerAtSeat(seat);
    if (!p) {
      return <div className="h-[68px] rounded-2xl bg-black/15 border border-white/5 opacity-30" />;
    }

    const isTurn = game.currentTurnSeat === seat && game.phase !== 'GAME_OVER';
    const isRollingThisSeat = rollingSeat === seat;
    const seatRollCallout = rolledCallout?.seat === seat ? rolledCallout : null;
    const showDiceInPod = isTurn || isRollingThisSeat || Boolean(seatRollCallout);
    const displayedDiceValue = isRollingThisSeat
      ? null
      : seatRollCallout
        ? seatRollCallout.value
        : game.phase === 'WAIT_ROLL'
          ? null
          : game.diceValue;
    const canRollThisPod =
      isTurn && canHumanInteractSeat === seat && game.phase === 'WAIT_ROLL' && !rollHold;
    const colorCfg = TOKEN_COLOR_MAP[p.color] || TOKEN_COLOR_MAP.red;
    const roomPlayer = room?.players.find((rp) => rp.id === p.id);
    const speaking = Boolean(voice.speakingPlayerIds[p.id] || roomPlayer?.isSpeaking);
    const muted = mode === 'online' && (p.id === selfPlayerId ? voice.isMuted : roomPlayer?.isMuted);
    const finishedCount = p.tokens.filter((t) => t.progress === 56).length;
    const isTopPod = seat === 1 || seat === 2;
    const carryingPartner = isTagTeam && isPlayerCarryingPartner(game, seat);
    const task = isCulling ? p.cullingTask : undefined;
    const taskDef = task ? CULLING_TASK_MAP[task.id] : undefined;

    const isLeftPod = seat === 0 || seat === 1;
    return (
      <div
        className={`relative min-w-0 rounded-2xl px-1.5 sm:px-2.5 py-1 sm:py-2 border transition-all flex flex-col gap-1 ${
          isTurn || isRollingThisSeat
            ? 'royal-panel border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.3)]'
            : 'bg-black/35 border-white/15'
        }`}
      >
        {/* Crisp Rolled Number Callout Badge */}
        <AnimatePresence>
          {seatRollCallout && (
            <motion.div
              key={seatRollCallout.key}
              initial={{ opacity: 0, y: isTopPod ? -6 : 6, scale: 0.75 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ type: 'spring', stiffness: 460, damping: 24 }}
              className={`pointer-events-none absolute z-30 max-w-[calc(100%-8px)] truncate px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-display font-bold shadow-lg border whitespace-nowrap ${
                isTopPod ? '-bottom-3' : '-top-3'
              } ${isLeftPod ? 'left-1' : 'right-1'} ${
                seatRollCallout.runeFlipped
                  ? 'bg-gradient-to-r from-fuchsia-600 to-purple-800 text-white border-fuchsia-200'
                  : seatRollCallout.isReverse && seatRollCallout.value < 0
                    ? 'bg-gradient-to-r from-rose-700 to-purple-900 text-rose-100 border-fuchsia-300'
                    : seatRollCallout.isReverse && seatRollCallout.value === 0
                      ? 'bg-black text-purple-200 border-cyan-300'
                      : seatRollCallout.isSix
                        ? 'bg-gradient-to-r from-amber-300 to-rose-400 text-indigo-950 border-white'
                        : 'bg-indigo-950/95 text-amber-200 border-amber-300/80'
              }`}
            >
              {seatRollCallout.runeFlipped
                ? `Rune ${formatSigned(seatRollCallout.runeFlipped.from, true)}→${formatSigned(seatRollCallout.runeFlipped.to, true)}!`
                : seatRollCallout.overdriveApplied
                  ? 'Overdrive 1→6!'
                  : `${seatRollCallout.username} rolled ${formatSigned(seatRollCallout.value, seatRollCallout.isReverse)}!`}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
            <AvatarBadge
              avatar={p.avatar}
              username={p.username}
              colorId={p.color}
              size="sm"
              isTurn={isTurn || isRollingThisSeat}
              isSpeaking={speaking}
              isMuted={muted}
              activeEmoji={activeEmojis[p.id] ?? null}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 min-w-0">
                {p.isBot && <Bot className="w-3 h-3 text-sky-300 shrink-0" />}
                {isTagTeam && (
                  <span
                    className={`px-1 rounded text-[9px] font-black shrink-0 ${
                      getTeamId(seat) === 0
                        ? 'bg-cyan-500/35 text-cyan-100'
                        : 'bg-amber-500/35 text-amber-100'
                    }`}
                  >
                    T{getTeamId(seat) === 0 ? 'A' : 'B'}
                  </span>
                )}
                <span className="font-display font-bold text-xs sm:text-sm text-white truncate min-w-0">
                  {p.username}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1 mt-0.5">
                {/* 4 mini home progress dots */}
                <div className="flex gap-0.5">
                  {[0, 1, 2, 3].map((i) => (
                    <span
                      key={i}
                      className={`w-2 h-2 rounded-full border border-white/30 ${
                        i < finishedCount ? 'bg-amber-300 shadow-[0_0_6px_#fde047]' : 'bg-white/15'
                      }`}
                    />
                  ))}
                </div>
                {p.cutCount > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-300">
                    <Swords className="w-2.5 h-2.5" /> {p.cutCount}
                  </span>
                )}
                {/* Reverse Cursed Mode: Cursed Toll Lock/Unlock + Rune Flip Armed */}
                {isReverseMode && (
                  <span
                    title={
                      p.cutCount >= 1
                        ? 'Cursed Toll PAID — Shortcut unlocked!'
                        : 'Cut 1 opponent to unlock Cursed Toll shortcut!'
                    }
                    className={`inline-flex items-center gap-0.5 px-1 rounded text-[9px] font-bold border ${
                      p.cutCount >= 1
                        ? 'bg-emerald-500/25 border-emerald-300/70 text-emerald-100'
                        : 'bg-rose-950/60 border-rose-400/50 text-rose-200'
                    }`}
                  >
                    {p.cutCount >= 1 ? (
                      <Unlock className="w-2.5 h-2.5" />
                    ) : (
                      <Lock className="w-2.5 h-2.5" />
                    )}
                    Toll
                  </span>
                )}
                {isReverseMode && p.nextRollSignFlip && (
                  <span className="inline-flex items-center gap-0.5 px-1 rounded bg-fuchsia-600/45 border border-fuchsia-300 text-[9px] font-black text-fuchsia-100 animate-pulse">
                    <Sparkles className="w-2.5 h-2.5" /> Flip
                  </span>
                )}
                {isGamble && game.gambleBets?.[p.id] !== undefined && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 rounded bg-emerald-500/30 border border-emerald-300/70 text-[9px] font-black text-emerald-100">
                    <Coins className="w-2.5 h-2.5" /> Bet: {game.gambleBets[p.id]}
                  </span>
                )}
                {isRevenge && (p.revengeCardCount ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 rounded bg-orange-500/30 border border-orange-300/70 text-[9px] font-black text-orange-100">
                    <Flame className="w-2.5 h-2.5" /> {p.revengeCardCount}/2
                  </span>
                )}
                {isChaos && (
                  <span className="inline-flex items-center gap-0.5 px-1 rounded bg-pink-500/25 border border-pink-300/50 text-[9px] font-bold text-pink-100">
                    <Bomb className="w-2.5 h-2.5" /> {p.minesRemaining ?? 0}
                  </span>
                )}
                {isLiars && (p.skipNextTurns ?? 0) > 0 && (
                  <span className="px-1 rounded bg-rose-600/55 border border-rose-300 text-[9px] font-black text-white">
                    SKIP
                  </span>
                )}
                {carryingPartner && (
                  <span className="px-1 rounded bg-sky-500/30 border border-sky-300/70 text-[9px] font-black text-sky-100">
                    CARRY
                  </span>
                )}
                {p.finishedRank !== null && !isTagTeam && (
                  <span className="px-1.5 rounded bg-amber-400 text-indigo-950 text-[10px] font-black">
                    #{p.finishedRank}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Dice Slot */}
          <div className="shrink-0 flex items-center">
            {showDiceInPod ? (
              <Dice3D
                value={displayedDiceValue}
                rolling={isRollingThisSeat}
                canRoll={canRollThisPod}
                color={p.color}
                isReverseMode={isReverseMode}
                isSecret={
                  isLiars &&
                  isTurn &&
                  (game.phase === 'WAIT_DECLARE' || game.phase === 'WAIT_BLUFF') &&
                  p.id !== selfPlayerId
                }
                onRoll={handleRollAction}
                size={38}
              />
            ) : (
              <div
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-black/25 border flex items-center justify-center"
                style={{ borderColor: `${colorCfg.primary}66` }}
              >
                <Token3D color={p.color} shape={p.shape} size={22} />
              </div>
            )}
          </div>
        </div>

        {/* Culling Mode: PUBLIC Culling Task pinned visibly under every player's avatar */}
        {task && taskDef && (
          <div
            title={task.description}
            className="flex items-center justify-between gap-1.5 px-2 py-0.5 rounded-lg bg-rose-950/60 border border-rose-400/40 text-[10px]"
          >
            <span className="font-bold text-rose-100 truncate">
              🎯 {task.title}
            </span>
            <span className="shrink-0 font-black text-amber-300">
              {task.progress}/{task.target}
            </span>
          </div>
        )}
      </div>
    );
  };

  const isHostOnline = Boolean(room?.players.find((p) => p.id === selfPlayerId)?.isHost);
  const isMicLive = mode === 'online' && !voice.isMuted && voice.status === 'connected';
  const isMicConnecting = mode === 'online' && voice.status === 'connecting';

  return (
    <motion.div
      data-game-screen
      animate={screenShaking ? { x: [0, -8, 8, -6, 6, -3, 3, 0] } : { x: 0 }}
      transition={{ duration: 0.42 }}
      className={`min-h-[100dvh] w-full max-w-[100vw] overflow-x-hidden bg-gradient-to-b ${theme.outerBg} pl-[max(0.625rem,env(safe-area-inset-left,0px))] pr-[max(0.625rem,env(safe-area-inset-right,0px))] py-1.5 sm:py-2 pt-safe pb-safe flex flex-col items-center gap-1 sm:gap-2`}
    >
      {/* Mobile-First Top HUD Bar: Clean Left (Back + Mode) & Right (••• Dropdown Menu) */}
      <div className="relative z-40 w-full max-w-[540px] flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onExitGame}
            className="w-9 h-9 rounded-xl royal-panel flex items-center justify-center text-amber-200 hover:text-white shrink-0"
            title="Exit Match"
            aria-label="Exit Match"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <ModeBadge modeId={gameMode} compact className="shrink-0" />
          <div className="hidden sm:block px-2.5 py-1 rounded-xl royal-panel text-xs font-bold text-amber-100 truncate max-w-[200px]">
            {mode === 'online' ? `${room?.name} (${room?.code})` : 'Offline'}
          </div>
        </div>

        {/* Sleek 3-Dot In-Game Menu Button with Live Indicator Dots */}
        <div ref={moreMenuRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setShowMoreMenu((prev) => !prev)}
            aria-expanded={showMoreMenu}
            aria-haspopup="menu"
            aria-label="Open in-game menu"
            data-testid="more-menu-button"
            className={`relative w-10 h-9 rounded-xl border flex items-center justify-center transition ${
              showMoreMenu
                ? 'bg-amber-400/25 border-amber-300 text-amber-100 ring-2 ring-amber-300/60'
                : 'royal-panel text-amber-200 hover:text-white'
            }`}
          >
            <MoreHorizontal className="w-5 h-5" />
            {/* Unread Chat Indicator Dot / Badge */}
            {unreadChat > 0 && (
              <span
                data-testid="unread-chat-dot"
                title={`${unreadChat} unread message${unreadChat === 1 ? '' : 's'}`}
                className="absolute -top-1 -right-1 px-1 min-w-[16px] h-4 rounded-full bg-rose-500 border border-white/90 text-white text-[9px] font-black leading-none flex items-center justify-center shadow"
              >
                {unreadChat > 9 ? '9+' : unreadChat}
              </span>
            )}
            {/* Live Microphone Indicator Dot */}
            {(isMicLive || isMicConnecting) && (
              <span
                data-testid="mic-live-dot"
                title={isMicLive ? 'Microphone live' : 'Microphone connecting'}
                className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-indigo-950 shadow ${
                  isMicLive ? 'bg-emerald-400 animate-pulse' : 'bg-sky-400 animate-ping'
                }`}
              />
            )}
          </button>

          {/* Viewport-Clamped Floating 3-Dot Dropdown */}
          <AnimatePresence>
            {showMoreMenu && (
              <>
                <div
                  aria-hidden
                  onClick={() => setShowMoreMenu(false)}
                  className="fixed inset-0 z-[58]"
                />
                <motion.div
                  role="menu"
                  data-testid="more-menu-dropdown"
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ duration: 0.14, ease: 'easeOut' }}
                  className="absolute right-0 top-[calc(100%+8px)] z-[60] w-[min(276px,calc(100vw-20px))] max-h-[calc(100dvh-76px)] overflow-y-auto overscroll-contain royal-panel rounded-2xl border border-amber-300/50 p-2 space-y-1 shadow-[0_18px_48px_rgba(0,0,0,0.8)]"
                >
                  {/* 1. Text Chat */}
                  {mode === 'online' && (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="menu-item-chat"
                      onClick={() => {
                        setShowMoreMenu(false);
                        onOpenChat();
                      }}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-between gap-2 text-left transition"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <MessageCircle className="w-4 h-4 text-amber-300 shrink-0" />
                        <span className="text-xs font-bold text-white truncate">Text Chat</span>
                      </span>
                      {unreadChat > 0 ? (
                        <span className="px-1.5 min-w-[18px] h-[18px] rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                          {unreadChat > 99 ? '99+' : unreadChat}
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-indigo-200/75 shrink-0">
                          Open
                        </span>
                      )}
                    </button>
                  )}

                  {/* 2. Mic Mute / Unmute */}
                  {mode === 'online' && (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="menu-item-mic"
                      onClick={() => {
                        void voice.toggleMute();
                        if (voice.micError) showToast(voice.micError);
                      }}
                      className={`w-full min-h-[42px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left transition ${
                        isMicLive
                          ? 'bg-emerald-500/20 border-emerald-400/60 hover:bg-emerald-500/30'
                          : voice.status === 'mic-denied'
                            ? 'bg-amber-500/20 border-amber-400/60 hover:bg-amber-500/30'
                            : 'bg-white/5 border-white/10 hover:bg-white/15'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {voice.isMuted ? (
                          <MicOff className="w-4 h-4 text-rose-300 shrink-0" />
                        ) : (
                          <Mic className="w-4 h-4 text-emerald-300 shrink-0" />
                        )}
                        <span className="min-w-0">
                          <span className="block text-xs font-bold text-white truncate">
                            {voice.isMuted ? 'Mic Muted — Unmute' : 'Mic Live — Mute'}
                          </span>
                          <span className="block text-[10px] text-indigo-200/80 truncate">
                            {voice.micError
                              ? voice.micError
                              : `${voice.statusLabel}${voice.isRelayMode ? ' (Relay)' : ''}`}
                          </span>
                        </span>
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase shrink-0 ${
                          isMicLive
                            ? 'bg-emerald-400 text-indigo-950'
                            : 'bg-rose-500/30 text-rose-100'
                        }`}
                      >
                        {voice.isMuted ? 'Off' : 'Live'}
                      </span>
                    </button>
                  )}

                  {/* 3. Speaker Mute / Unmute (Voice Chat Audio Only) */}
                  {mode === 'online' && (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="menu-item-speaker"
                      onClick={voice.toggleDeafen}
                      className={`w-full min-h-[42px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left transition ${
                        voice.isDeafened
                          ? 'bg-amber-500/20 border-amber-400/60 hover:bg-amber-500/30'
                          : 'bg-white/5 border-white/10 hover:bg-white/15'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {voice.isDeafened ? (
                          <VolumeX className="w-4 h-4 text-amber-300 shrink-0" />
                        ) : (
                          <Volume2 className="w-4 h-4 text-sky-300 shrink-0" />
                        )}
                        <span className="min-w-0">
                          <span className="block text-xs font-bold text-white truncate">
                            {voice.isDeafened ? 'Voice Speakers Muted' : 'Voice Speakers On'}
                          </span>
                          <span className="block text-[10px] text-indigo-200/80 truncate">
                            Opponents&apos; voice chat
                          </span>
                        </span>
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase shrink-0 ${
                          voice.isDeafened
                            ? 'bg-amber-400/30 text-amber-100'
                            : 'bg-sky-400/25 text-sky-100'
                        }`}
                      >
                        {voice.isDeafened ? 'Muted' : 'On'}
                      </span>
                    </button>
                  )}

                  {/* 4. Game Sound / SFX & Music Mute (Independent of Voice Chat) */}
                  <div className="rounded-xl bg-white/5 border border-white/10 p-2 space-y-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="menu-item-game-sound"
                      onClick={handleToggleGameSound}
                      className="w-full flex items-center justify-between gap-2 text-left"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {isGameSoundMuted ? (
                          <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
                        ) : (
                          <Music className="w-4 h-4 text-amber-300 shrink-0" />
                        )}
                        <span className="min-w-0">
                          <span className="block text-xs font-bold text-white truncate">
                            Game Sound &amp; Music
                          </span>
                          <span className="block text-[10px] text-indigo-200/75 truncate">
                            Independent of voice chat
                          </span>
                        </span>
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase shrink-0 ${
                          isGameSoundMuted
                            ? 'bg-slate-600/70 text-slate-200'
                            : 'bg-emerald-500/30 text-emerald-100'
                        }`}
                      >
                        {isGameSoundMuted ? 'Muted' : 'On'}
                      </span>
                    </button>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={handleToggleSfx}
                        className={`px-2 py-1 rounded-lg border text-[10px] font-bold transition flex items-center justify-center gap-1 ${
                          isSfxMuted
                            ? 'bg-black/40 border-white/10 text-slate-400'
                            : 'bg-amber-400/20 border-amber-300/50 text-amber-100'
                        }`}
                      >
                        {isSfxMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                        <span>SFX {isSfxMuted ? 'Off' : 'On'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={onToggleBgm}
                        className={`px-2 py-1 rounded-lg border text-[10px] font-bold transition flex items-center justify-center gap-1 ${
                          audioSettings.bgmEnabled
                            ? 'bg-amber-400/20 border-amber-300/50 text-amber-100'
                            : 'bg-black/40 border-white/10 text-slate-400'
                        }`}
                      >
                        <Music className="w-3 h-3" />
                        <span>Music {audioSettings.bgmEnabled ? 'On' : 'Off'}</span>
                      </button>
                    </div>
                  </div>

                  {/* 5. Active Laws (Culling Mode), Help & Rules, Settings */}
                  {isCulling && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowMoreMenu(false);
                        setShowLawsModal(true);
                      }}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-rose-600/25 hover:bg-rose-600/40 border border-rose-300/50 flex items-center justify-between gap-2 text-left transition"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <ScrollText className="w-4 h-4 text-rose-200 shrink-0" />
                        <span className="text-xs font-bold text-rose-100 truncate">Active Laws</span>
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-500/40 text-[10px] font-black text-white shrink-0">
                        {activeLaws.length}/5
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowMoreMenu(false);
                      onOpenHelp(gameMode);
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 flex items-center gap-2.5 text-left transition"
                  >
                    <HelpCircle className="w-4 h-4 text-sky-300 shrink-0" />
                    <span className="text-xs font-bold text-white truncate">Help &amp; Rules (?)</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowMoreMenu(false);
                      onOpenSettings();
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 flex items-center gap-2.5 text-left transition"
                  >
                    <Settings className="w-4 h-4 text-fuchsia-300 shrink-0" />
                    <span className="text-xs font-bold text-white truncate">Settings &amp; Cut Sound</span>
                  </button>

                  <div className="my-1 border-t border-white/10" />

                  {mode === 'offline' && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowMoreMenu(false);
                        onRestartOffline();
                      }}
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-300/35 flex items-center gap-2.5 text-left transition"
                    >
                      <RotateCcw className="w-4 h-4 text-amber-300 shrink-0" />
                      <span className="text-xs font-bold text-amber-100 truncate">Restart Match</span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowMoreMenu(false);
                      onExitGame();
                    }}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/35 border border-rose-400/40 flex items-center gap-2.5 text-left transition"
                  >
                    <ArrowLeft className="w-4 h-4 text-rose-300 shrink-0" />
                    <span className="text-xs font-bold text-rose-100 truncate">Exit to Menu</span>
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Mode Status Bar: 2v2 Score / Culling Round + Rush Timer / Live Ticker */}
      <div className="w-full max-w-[540px] flex flex-nowrap items-center justify-center gap-1.5 min-w-0 overflow-hidden">
        {isTagTeam && (
          <div className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/50 border border-white/15 text-[10px] sm:text-[11px] font-bold">
            <span className="text-cyan-300">TA: {team0Home}/8</span>
            <span className="text-white/30">|</span>
            <span className="text-amber-300">TB: {team1Home}/8</span>
          </div>
        )}
        {isCulling && (
          <div className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/50 border border-rose-400/35 text-[10px] sm:text-[11px] font-bold text-rose-100">
            <span>Rd {game.roundNumber ?? 1}</span>
            {hasLaw(game, 'law-ceasefire') && (
              <span className="inline-flex items-center gap-0.5 text-cyan-200">
                <Shield className="w-3 h-3" /> {activeLaws.find((l) => l.id === 'law-ceasefire')?.roundsRemaining ?? 0}r
              </span>
            )}
          </div>
        )}
        {rushSecondsLeft !== null && (
          <span
            className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-black ${
              rushSecondsLeft <= 3
                ? 'bg-rose-600/80 border-rose-200 text-white animate-pulse'
                : 'bg-amber-500/25 border-amber-300 text-amber-100'
            }`}
          >
            <Clock className="w-3 h-3" /> {rushSecondsLeft}s
          </span>
        )}
        <AnimatePresence mode="wait">
          <motion.div
            key={toastText || game.lastEventText}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="min-w-0 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-black/45 border border-amber-400/35 text-[11px] sm:text-xs font-bold text-amber-100 shadow max-w-full truncate"
          >
            <span className="truncate">{toastText || game.lastEventText}</span>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Reverse Cursed Freeze Prompt Banner */}
      {game.phase === 'WAIT_FREEZE' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-[540px] px-3.5 py-2 rounded-2xl bg-gradient-to-r from-purple-950/95 via-indigo-950/95 to-cyan-950/95 border-2 border-cyan-300/80 shadow-[0_0_24px_rgba(34,211,238,0.45)] flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-cyan-100">
            <Snowflake className="w-4 h-4 text-cyan-300 animate-spin shrink-0" />
            <span>
              {canHumanFreeze
                ? `Tap an enemy token to FREEZE (${freezeSecondsLeft}s)!`
                : `${currentPlayer?.username ?? 'Player'} is picking a freeze target (${freezeSecondsLeft}s)...`}
            </span>
          </div>
          {canHumanFreeze && (
            <button
              type="button"
              onClick={handleSkipFreeze}
              className="px-2.5 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-[11px] font-bold text-white shrink-0"
            >
              Skip
            </button>
          )}
        </motion.div>
      )}

      {/* Gamble Mode: Mandatory Bet Strip (6s) */}
      {isGamble && game.phase === 'WAIT_BET' && (
        <div className="w-full max-w-[540px] px-3 py-2 rounded-2xl bg-emerald-950/90 border-2 border-emerald-300/75 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-100">
            <Coins className="w-4 h-4 text-amber-300" />
            <span>
              {canSelfBet
                ? `Bet on ${currentPlayer?.username}'s roll (${betSecondsLeft}s):`
                : game.gambleBets?.[selfPlayerId] !== undefined
                  ? `Bet locked (${game.gambleBets[selfPlayerId]}) — waiting (${betSecondsLeft}s)`
                  : `Opponents betting on your roll (${betSecondsLeft}s)...`}
            </span>
          </div>
          {canSelfBet && (
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => handlePlaceBet(n)}
                  className="w-8 h-8 rounded-xl bg-amber-400 hover:bg-amber-300 text-indigo-950 font-display font-black text-sm shadow transition"
                >
                  {n}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Gamble Private Odds Notice */}
      {isGamble && privateGambleMsg && (
        <div className="w-full max-w-[540px] px-3 py-1.5 rounded-xl bg-indigo-950/95 border border-amber-300/70 text-center text-[11px] font-bold text-amber-200">
          {privateGambleMsg}
        </div>
      )}

      {/* Revenge Mode: 3s Snatch Interrupt Banner */}
      {isRevenge && game.phase === 'WAIT_SNATCH' && (
        <div className="w-full max-w-[540px] px-3.5 py-2 rounded-2xl bg-purple-950/95 border-2 border-fuchsia-300 flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-fuchsia-100">
            {canSelfSnatch
              ? `Opponent rolled ${game.pendingSnatch?.dice}! Steal it? (${snatchSecondsLeft}s)`
              : `Checking Snatch interrupts (${snatchSecondsLeft}s)...`}
          </span>
          {canSelfSnatch && (
            <GlossyButton variant="purple" size="sm" onClick={handleSnatch}>
              <Zap className="w-3.5 h-3.5" /> SNATCH {game.pendingSnatch?.dice}!
            </GlossyButton>
          )}
        </div>
      )}

      {/* Revenge Mode: Active Card Targeting Prompt */}
      {activeCardTarget && (
        <div className="w-full max-w-[540px] px-3.5 py-2 rounded-2xl bg-orange-950/95 border border-orange-300 flex items-center justify-between gap-2 text-xs font-bold text-orange-100">
          <span>
            {activeCardTarget.cardId === 'shield'
              ? 'Tap 1 of YOUR main-track tokens to Shield (2 rounds)'
              : activeCardTarget.cardId === 'push-back'
                ? 'Tap an OPPONENT token to knock back 4 tiles'
                : activeCardTarget.ownTokenId === undefined
                  ? 'Swap: Step 1 — Tap 1 of YOUR main-track tokens'
                  : 'Swap: Step 2 — Tap an OPPONENT main-track token'}
          </span>
          <button
            type="button"
            onClick={() => setActiveCardTarget(null)}
            className="px-2.5 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px]"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Board Chaos: Sudden Death & Mine Controls */}
      {isChaos && (
        <div className="w-full max-w-[540px] flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-2xl bg-black/45 border border-pink-400/40 text-xs">
          <div className="flex items-center gap-2 font-bold">
            <span className="text-pink-200">Rd {game.roundNumber ?? 1}</span>
            {game.suddenDeath && (
              <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black animate-pulse">
                SUDDEN DEATH! (7s)
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={(selfGamePlayer?.minesRemaining ?? 0) <= 0}
            onClick={() => setPlacingMine((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition ${
              placingMine
                ? 'bg-pink-500 border-white text-white animate-pulse'
                : (selfGamePlayer?.minesRemaining ?? 0) > 0
                  ? 'bg-pink-600/35 border-pink-300/70 text-pink-100 hover:bg-pink-600/55'
                  : 'bg-white/5 border-white/10 text-white/35 cursor-not-allowed'
            }`}
          >
            <Bomb className="w-3.5 h-3.5" />
            {placingMine
              ? 'Tap glowing tile!'
              : `Drop Mine (${selfGamePlayer?.minesRemaining ?? 0})`}
          </button>
        </div>
      )}

      {/* Liar's Dice: Active Player Secret Declare Panel (12s) */}
      {isLiars && game.phase === 'WAIT_DECLARE' && (
        <div className="w-full max-w-[540px] px-3 py-2 rounded-2xl bg-indigo-950/95 border-2 border-sky-300 space-y-2">
          {canSelfDeclare ? (
            <>
              <div className="flex items-center justify-between text-xs font-bold text-sky-100">
                <span>
                  True roll: <strong className="text-amber-300 text-sm">{game.diceValue}</strong> — Claim (1–6) &amp; tap token:
                </span>
                <span className="text-amber-300">{declareSecondsLeft}s</span>
              </div>
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setDeclaredClaim(n)}
                      className={`w-8 h-8 rounded-xl font-display font-black text-sm border transition ${
                        declaredClaim === n
                          ? 'bg-sky-400 text-indigo-950 border-white scale-105'
                          : 'bg-black/40 border-white/20 text-white hover:bg-white/10'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                {selfGamePlayer && getLegalTokenIds(selfGamePlayer, declaredClaim).length === 0 && (
                  <button
                    type="button"
                    onClick={handleDeclarePass}
                    className="px-2.5 py-1.5 rounded-xl bg-amber-400 text-indigo-950 text-[11px] font-black"
                  >
                    Pass Claim {declaredClaim}
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="text-center text-xs font-bold text-sky-100">
              {currentPlayer?.username ?? 'Player'} rolled secretly (?) — declaring claim ({declareSecondsLeft}s)...
            </div>
          )}
        </div>
      )}

      {/* Liar's Dice: 3-Second CALL BLUFF! Showdown Window */}
      {isLiars && game.phase === 'WAIT_BLUFF' && game.pendingBluff && (
        <motion.div
          initial={{ scale: 0.92, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-full max-w-[540px] px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-rose-950 via-red-900 to-rose-950 border-2 border-amber-300 shadow-[0_0_24px_rgba(244,63,94,0.65)] flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-white">
            <AlertTriangle className="w-4 h-4 text-amber-300 animate-bounce shrink-0" />
            <span>
              {game.players.find((p) => p.id === game.pendingBluff!.rollerPlayerId)?.username} claims{' '}
              <strong className="text-amber-300 text-sm">{game.pendingBluff.claimedDice}</strong> ({bluffSecondsLeft}s)
            </span>
          </div>
          {canSelfCallBluff && (
            <GlossyButton variant="crimson" size="sm" onClick={handleCallBluff}>
              CALL BLUFF!
            </GlossyButton>
          )}
        </motion.div>
      )}

      {/* Centered Arena Group: Board + Pods + Swappable Emoji Bar */}
      <div className="w-full max-w-[540px] my-auto flex flex-col items-center gap-1 sm:gap-2 min-w-0">
      {/* Main Responsive Arena: Top Pods (Seat 1 & Seat 2) -> Board -> Bottom Pods (Seat 0 & Seat 3) */}
      <div className="w-full flex flex-col gap-1 sm:gap-2 min-w-0">
        <div className="grid grid-cols-2 gap-1.5 sm:gap-2 min-w-0">
          {renderPlayerPod(1)}
          {renderPlayerPod(2)}
        </div>

        <LudoBoard
          game={game}
          themeId={themeId}
          selfPlayerId={selfPlayerId}
          canInteractSeat={canHumanInteractSeat}
          canFreeze={canHumanFreeze}
          freezeTargets={game.freezeTargets ?? []}
          overrideLegalKeys={overrideLegalKeys}
          mineCandidateIndices={mineCandidateIndices}
          hopOverride={hopOverride}
          cutBurst={cutBurst}
          onSelectToken={handleSelectToken}
          onOverrideTokenClick={handleOverrideTokenClick}
          onPlaceMineTile={handlePlaceMine}
          onFreezeToken={handleFreezeToken}
        />

        <div className="grid grid-cols-2 gap-1.5 sm:gap-2 min-w-0">
          {renderPlayerPod(0)}
          {renderPlayerPod(3)}
        </div>
      </div>

      {/* Revenge Mode: Secret Card Hand (visible ONLY to self!) */}
      {isRevenge && (selfGamePlayer?.revengeCards?.length ?? 0) > 0 && (
        <div className="w-full flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 rounded-2xl bg-orange-950/75 border border-orange-400/50">
          <span className="text-[10px] font-bold uppercase tracking-wider text-orange-200">
            Secret Cards:
          </span>
          {selfGamePlayer!.revengeCards!.map((cardId, idx) => {
            const def = REVENGE_CARD_MAP[cardId];
            return (
              <button
                key={`${cardId}-${idx}`}
                type="button"
                onClick={() => handleStartRevengeCard(cardId)}
                className="px-2.5 py-1 rounded-xl bg-black/45 hover:bg-white/15 border text-[11px] font-bold transition"
                style={{ borderColor: def.accentHex, color: def.accentHex }}
                title={def.description}
              >
                {def.name} ({def.shortDesc})
              </button>
            );
          })}
        </div>
      )}

      {ModDiceStrip && (
        <ModDiceStrip
          visible={
            canHumanInteractSeat !== null &&
            game.phase === 'WAIT_ROLL' &&
            Boolean(
              currentPlayer &&
                (mode === 'offline' ? !currentPlayer.isBot : currentPlayer.id === selfPlayerId)
            )
          }
          isOnline={mode === 'online'}
          gameMode={gameMode}
          consecutiveSixes={game.consecutiveSixes}
          hasSignFlip={isReverseMode && Boolean(currentPlayer?.nextRollSignFlip)}
        />
      )}

      {/* Bottom Quick Controls: Fixed 5 Swappable Emojis + Expandable Dropdown + Roll Button */}
      <EmojiReactionBar
        onSendEmoji={handleEmojiClick}
        rightAction={
          <GlossyButton
            variant={canHumanInteractSeat !== null && game.phase === 'WAIT_ROLL' ? 'gold' : 'dark'}
            size="sm"
            disabled={canHumanInteractSeat === null || game.phase !== 'WAIT_ROLL'}
            onClick={handleRollAction}
            className="shrink-0 h-10 px-3 sm:px-4 text-xs sm:text-sm whitespace-nowrap"
          >
            {rollingSeat !== null
              ? 'ROLLING...'
              : rolledCallout && rollHold
                ? `ROLLED ${formatSigned(rolledCallout.value, isReverseMode)}!`
                : game.phase === 'WAIT_FREEZE'
                  ? 'FREEZE!'
                  : game.phase === 'WAIT_LAW_CHOICE'
                    ? 'DECREE...'
                    : canHumanInteractSeat !== null && game.phase === 'WAIT_ROLL'
                      ? 'ROLL DICE'
                      : canHumanInteractSeat !== null && game.phase === 'WAIT_MOVE'
                        ? 'TAP TOKEN'
                        : currentPlayer?.isBot
                          ? 'BOT TURN'
                          : 'WAIT...'}
          </GlossyButton>
        }
      />
      </div>

      {/* Gamble Mode: 6-Second Jackpot Buff Picker Modal */}
      {canSelfGambleBuff && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.88, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-sm royal-panel rounded-3xl p-5 border-2 border-emerald-300 text-center space-y-4"
          >
            <h2 className="font-display font-bold text-xl text-amber-300">
              JACKPOT! ({buffSecondsLeft}s)
            </h2>
            <p className="text-xs text-indigo-100/90">
              Pick 1 number (1–6) on your OWN dice to secretly double its odds until your next roll! (Defaults to 6)
            </p>
            <div className="grid grid-cols-6 gap-2">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => handleGambleBuff(n)}
                  className="py-3 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 text-indigo-950 font-display font-black text-lg shadow hover:scale-105 transition"
                >
                  {n}
                </button>
              ))}
            </div>
          </motion.div>
        </div>
      )}

      {/* Action Banner (SWEET REVENGE, MINE BOOM, BOUNTY, SUDDEN DEATH, SNATCH, BLUFF) */}
      <AnimatePresence>
        {actionBanner && (
          <motion.div
            key={actionBanner.id}
            initial={{ opacity: 0, y: -36, scale: 0.82 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 360, damping: 22 }}
            className="pointer-events-none fixed inset-x-0 top-20 z-[82] flex justify-center px-4"
          >
            <div
              className="px-6 py-3 rounded-2xl bg-[#0d0516]/95 border-2 shadow-[0_12px_40px_rgba(0,0,0,0.85)] text-center max-w-md"
              style={{
                borderColor: actionBanner.accentHex,
                boxShadow: `0 0 34px ${actionBanner.accentHex}85, 0 12px 32px rgba(0,0,0,0.8)`,
              }}
            >
              <div
                className="font-display font-black text-xl sm:text-2xl tracking-wider uppercase"
                style={{ color: actionBanner.accentHex }}
              >
                {actionBanner.title}
              </div>
              <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
                {actionBanner.subtitle}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dramatic "RULE #X ADDED" / Shifting Colonies / 19-Day Curse Banner */}
      <AnimatePresence>
        {lawBanner && (
          <motion.div
            key={lawBanner.id}
            initial={{ opacity: 0, y: -40, scale: 0.82 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -24, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 360, damping: 22 }}
            className="pointer-events-none fixed inset-x-0 top-20 z-[80] flex justify-center px-4"
          >
            <div
              className="px-6 py-3 rounded-2xl bg-[#0d0516]/95 border-2 shadow-[0_12px_40px_rgba(0,0,0,0.85)] text-center max-w-md"
              style={{
                borderColor: lawBanner.accentHex,
                boxShadow: `0 0 32px ${lawBanner.accentHex}80, 0 12px 32px rgba(0,0,0,0.8)`,
              }}
            >
              <div
                className="font-display font-black text-xl sm:text-2xl tracking-wider uppercase"
                style={{ color: lawBanner.accentHex }}
              >
                {lawBanner.title}
              </div>
              <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
                {lawBanner.subtitle}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Culling Mode: 10s Rule Decree Popup */}
      {pendingLaw && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.88, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-md royal-panel rounded-3xl p-5 border-2 border-rose-400/75 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-xl text-amber-200 flex items-center gap-2">
                  <ScrollText className="w-5 h-5 text-rose-300" />
                  Rule Decree!
                </h2>
                <p className="text-xs text-indigo-200/85">
                  {pendingLaw.stage === 'replace'
                    ? '5 Laws active! Choose an older law to replace:'
                    : pendingLaw.stage === 'repeal'
                      ? 'Choose an active law to repeal:'
                      : `${game.players.find((p) => p.id === pendingLaw.playerId)?.username ?? 'Player'} earned a Decree — pick 1 Law:`}
                </p>
              </div>
              <span
                className={`px-3 py-1 rounded-full font-display font-black text-sm border ${
                  lawSecondsLeft <= 3
                    ? 'bg-rose-600 border-white text-white animate-pulse'
                    : 'bg-black/40 border-amber-300 text-amber-200'
                }`}
              >
                {lawSecondsLeft}s
              </span>
            </div>

            <div className="space-y-2">
              {pendingLaw.stage === 'pick' &&
                pendingLaw.choices.map((lawId) => {
                  const def = CULLING_LAW_MAP[lawId];
                  return (
                    <button
                      key={lawId}
                      type="button"
                      disabled={!canHumanChooseLaw}
                      onClick={() => handleLawPick(lawId)}
                      className={`w-full text-left p-3 rounded-2xl border transition ${
                        canHumanChooseLaw
                          ? 'bg-black/40 hover:bg-white/15 cursor-pointer'
                          : 'bg-black/25 opacity-65 cursor-default'
                      }`}
                      style={{ borderColor: `${def.accentHex}99` }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-sm" style={{ color: def.accentHex }}>
                          {def.name}
                        </span>
                        <span className="text-[10px] font-bold uppercase text-white/70">
                          {def.isRepeal ? 'Repeal' : 'Law'}
                        </span>
                      </div>
                      <p className="text-[11px] text-indigo-100/85 mt-0.5 leading-snug">
                        {def.description}
                      </p>
                    </button>
                  );
                })}

              {(pendingLaw.stage === 'replace' || pendingLaw.stage === 'repeal') &&
                activeLaws.map((al) => {
                  const def = CULLING_LAW_MAP[al.id];
                  return (
                    <button
                      key={al.id}
                      type="button"
                      disabled={!canHumanChooseLaw}
                      onClick={() => handleLawPick(pendingLaw.pendingLawToAdd ?? 'law-of-repeal', al.id)}
                      className={`w-full text-left p-3 rounded-2xl border transition ${
                        canHumanChooseLaw
                          ? 'bg-black/40 hover:bg-rose-900/40 cursor-pointer border-rose-400/70'
                          : 'bg-black/25 opacity-65 cursor-default border-white/15'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display font-bold text-sm" style={{ color: def.accentHex }}>
                          Rule #{al.ruleNumber}: {def.name}
                        </span>
                        <span className="text-[10px] font-black text-rose-300 uppercase">
                          {pendingLaw.stage === 'replace' ? 'Replace' : 'Repeal'}
                        </span>
                      </div>
                      <p className="text-[11px] text-indigo-100/80 mt-0.5">{def.shortDesc}</p>
                    </button>
                  );
                })}
            </div>

            {!canHumanChooseLaw && (
              <div className="text-center text-xs text-amber-200/85 font-semibold">
                Waiting for {game.players.find((p) => p.id === pendingLaw.playerId)?.username} to decide...
              </div>
            )}
          </motion.div>
        </div>
      )}

      {/* Culling Mode: Active Laws Inspector Modal */}
      {showLawsModal && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-md royal-panel rounded-3xl p-5 max-h-[85vh] overflow-y-auto space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ScrollText className="w-5 h-5 text-rose-300" />
                <h2 className="font-display font-bold text-xl text-amber-200">
                  Active Laws ({activeLaws.length}/5)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowLawsModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeLaws.length === 0 ? (
              <div className="py-6 text-center text-xs text-indigo-200/75">
                No laws enacted yet! Complete your pinned public Culling Task to decree the first Law.
              </div>
            ) : (
              <div className="space-y-2">
                {activeLaws.map((al) => {
                  const def = CULLING_LAW_MAP[al.id];
                  return (
                    <div
                      key={al.id}
                      className="p-3 rounded-2xl bg-black/35 border"
                      style={{ borderColor: `${def.accentHex}88` }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-sm" style={{ color: def.accentHex }}>
                          Rule #{al.ruleNumber}: {def.name}
                        </span>
                        {al.roundsRemaining !== undefined && (
                          <span className="px-2 py-0.5 rounded-full bg-cyan-500/25 text-[10px] font-bold text-cyan-100">
                            {al.roundsRemaining}r left
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-indigo-100/85 mt-0.5">{def.description}</p>
                      <div className="text-[10px] text-indigo-300/70 mt-1">
                        Enacted by {al.enactedByName} • Round {al.enactedAtRound}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Conflict resolution & 19-Day Curse drought tracker */}
            <div className="p-3 rounded-2xl bg-black/25 border border-white/10 space-y-1.5 text-[11px] text-indigo-200/85">
              <div className="font-bold text-amber-300">Conflict Resolution Order</div>
              <p>• Ceasefire overrides Bloodshed &amp; No Mercy (zero cuts while active).</p>
              <p>• Overdrive (1→6) resolves before Reversal &amp; Double Pace.</p>
              {hasLaw(game, 'law-19-day-curse') && (
                <div className="pt-1 border-t border-white/10 space-y-0.5">
                  <div className="font-bold text-purple-300">19-Day Curse Drought Counters:</div>
                  {game.players.map((pl) => (
                    <div key={pl.id} className="flex justify-between">
                      <span>{pl.username}</span>
                      <span className="font-bold text-amber-200">{pl.droughtTurns ?? 0}/3 turns</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <GlossyButton variant="gold" size="md" className="w-full" onClick={() => setShowLawsModal(false)}>
              Close
            </GlossyButton>
          </motion.div>
        </div>
      )}

      {/* Winner Rankings Podium Modal */}
      {game.phase === 'GAME_OVER' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-md royal-panel rounded-3xl p-6 text-center space-y-5"
          >
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 flex items-center justify-center shadow-[0_0_28px_rgba(251,191,36,0.75)] mb-2">
                <Crown className="w-9 h-9 text-indigo-950 fill-indigo-950" />
              </div>
              <h2 className="font-display font-bold text-2xl text-amber-200">
                {isTagTeam && game.winningTeam !== null && game.winningTeam !== undefined
                  ? `Team ${game.winningTeam === 0 ? 'A' : 'B'} Wins 2v2!`
                  : 'Royal Match Complete!'}
              </h2>
            </div>

            <div className="space-y-2 text-left">
              {game.finishedOrder.map((pid, idx) => {
                const p = game.players.find((pl) => pl.id === pid);
                if (!p) return null;
                const medal = isTagTeam
                  ? p.finishedRank === 1
                    ? '👑 WIN'
                    : '🥈 2nd'
                  : idx === 0
                    ? '👑 1st'
                    : idx === 1
                      ? '🥈 2nd'
                      : idx === 2
                        ? '🥉 3rd'
                        : '4th';
                return (
                  <div
                    key={pid}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl border ${
                      (isTagTeam ? p.finishedRank === 1 : idx === 0)
                        ? 'bg-amber-400/20 border-amber-300'
                        : 'bg-black/30 border-white/15'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-display font-bold text-sm text-amber-200 w-14">
                        {medal}
                      </span>
                      <AvatarBadge
                        avatar={p.avatar}
                        username={p.username}
                        colorId={p.color}
                        size="sm"
                      />
                      <div>
                        <div className="font-bold text-sm text-white">
                          {p.username}
                          {isTagTeam ? ` (T${getTeamId(p.seat) === 0 ? 'A' : 'B'})` : ''}
                        </div>
                        <div className="text-[11px] text-indigo-200/80">
                          Cuts: {p.cutCount}
                        </div>
                      </div>
                    </div>
                    <Token3D color={p.color} shape={p.shape} size={26} />
                  </div>
                );
              })}
            </div>

            <div className="flex gap-2.5">
              <GlossyButton variant="dark" size="lg" className="flex-1" onClick={onExitGame}>
                Main Menu
              </GlossyButton>
              {mode === 'offline' ? (
                <GlossyButton
                  variant="gold"
                  size="lg"
                  className="flex-1"
                  onClick={onRestartOffline}
                >
                  <RotateCcw className="w-4 h-4" /> Play Again
                </GlossyButton>
              ) : isHostOnline ? (
                <GlossyButton
                  variant="gold"
                  size="lg"
                  className="flex-1"
                  onClick={onReturnOnlineLobby}
                >
                  <RotateCcw className="w-4 h-4" /> Back to Lobby
                </GlossyButton>
              ) : null}
            </div>
          </motion.div>
        </div>
      )}
      {/* Hand-drawn Anime Domain Expansion Intro Overlay */}
      {activeIntroTheme && (
        <DomainIntroOverlay
          theme={activeIntroTheme}
          onComplete={() => setActiveIntroTheme(null)}
        />
      )}
    </motion.div>
  );
};
