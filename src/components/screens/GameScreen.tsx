import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Bot,
  Crown,
  MessageCircle,
  Mic,
  MicOff,
  Music,
  RotateCcw,
  Settings,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BOARD_THEME_MAP,
  EMOJI_REACTIONS,
  TOKEN_COLOR_MAP,
} from '@shared/constants';
import {
  applyMove,
  applyRoll,
  chooseSmartBotToken,
  getTokenBoardCoord,
} from '@shared/ludoEngine';
import type {
  AudioSettings,
  BoardThemeId,
  EmojiId,
  EmojiReactionEvent,
  GamePlayerState,
  GameState,
  MoveResult,
  RollResult,
  RoomState,
  SeatIndex,
} from '@shared/types';
import type { Socket } from 'socket.io-client';
import type { VoiceChatState } from '@/webrtc/useVoiceChat';
import { soundEngine } from '@/audio/soundEngine';
import { LudoBoard, type CutBurstEffect, type HopOverride } from '@/components/board/LudoBoard';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { Dice3D } from '@/components/ui/Dice3D';
import { GlossyButton } from '@/components/ui/GlossyButton';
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
  onOpenSettings: () => void;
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
  key: number;
}

const wait = (ms: number) => new Promise<void>((res) => window.setTimeout(res, ms));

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
  onOpenSettings,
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
  const [pendingAction, setPendingAction] = useState<'roll' | 'move' | null>(null);
  const [hopOverride, setHopOverride] = useState<HopOverride | null>(null);
  const [cutBurst, setCutBurst] = useState<CutBurstEffect | null>(null);
  const [activeEmojis, setActiveEmojis] = useState<Record<string, { id: string; emoji: EmojiId }>>({});
  const [toastText, setToastText] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const offlineBusyRef = useRef(false);
  const animChainRef = useRef<Promise<void>>(Promise.resolve());
  const calloutTimerRef = useRef<number | null>(null);
  const pendingTimerRef = useRef<number | null>(null);
  const autoMoveTimerRef = useRef<number | null>(null);
  const onlineAutoMoveRef = useRef<number>(-1);
  const localTurnSeqRef = useRef<number>(initialGame?.turnSeq ?? -1);

  const commitGameState = useCallback((next: GameState) => {
    localTurnSeqRef.current = next.turnSeq;
    setGame(next);
  }, []);

  const clearPendingAction = useCallback(() => {
    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    if (mountedRef.current) {
      setPendingAction(null);
    }
  }, []);

  const startPendingAction = useCallback((kind: 'roll' | 'move') => {
    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
    }
    setPendingAction(kind);
    pendingTimerRef.current = window.setTimeout(() => {
      pendingTimerRef.current = null;
      if (mountedRef.current) {
        setPendingAction(null);
      }
    }, 4000);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (calloutTimerRef.current !== null) {
        window.clearTimeout(calloutTimerRef.current);
      }
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
      }
      if (autoMoveTimerRef.current !== null) {
        window.clearTimeout(autoMoveTimerRef.current);
      }
    };
  }, []);

  const showRollCallout = useCallback((info: RollVisualState, durationMs = 1350) => {
    if (calloutTimerRef.current !== null) {
      window.clearTimeout(calloutTimerRef.current);
    }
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
      offlineBusyRef.current = false;
    }
  }, [initialOfflineGame, mode]);

  // Sync online game state forward on reconnect / missed turn updates without ever reverting to stale state
  useEffect(() => {
    if (mode !== 'online' || !room?.game) return;
    if (isAnimating || rollHold || rollingSeat !== null) return;
    const incoming = room.game;
    if (localTurnSeqRef.current === -1 || incoming.turnSeq > localTurnSeqRef.current) {
      commitGameState(incoming);
    }
  }, [commitGameState, isAnimating, mode, rollHold, rollingSeat, room?.game]);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    window.setTimeout(() => {
      if (mountedRef.current) setToastText((cur) => (cur === msg ? null : cur));
    }, 2400);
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

  // Hop-by-hop visual & audio animation for any move
  const animateMoveSequence = useCallback(
    async (
      result: MoveResult,
      moverPlayer: GamePlayerState,
      finalState: GameState,
      options: { isOfflineHuman: boolean; attackerId: string | null }
    ) => {
      setIsAnimating(true);
      try {
        for (let i = 0; i < result.hopProgresses.length; i++) {
          if (!mountedRef.current) return;
          const stepProg = result.hopProgresses[i];
          setHopOverride({
            playerId: moverPlayer.id,
            tokenId: result.tokenId,
            progress: stepProg,
          });
          soundEngine.playTokenPop(i);
          await wait(140);
        }

        if (!mountedRef.current) return;
        setHopOverride(null);
        commitGameState(finalState);

        if (result.captured.length > 0) {
          const destCoord = getTokenBoardCoord(moverPlayer.seat, result.tokenId, result.toProgress);
          setCutBurst({
            id: `${Date.now()}`,
            r: destCoord.r,
            c: destCoord.c,
            color: moverPlayer.color,
          });
          soundEngine.playCutSound({
            attackerId: options.attackerId,
            isOfflineHuman: options.isOfflineHuman,
          });
          showToast(`${moverPlayer.username} KATA! +1 Bonus Roll!`);
          window.setTimeout(() => {
            if (mountedRef.current) setCutBurst(null);
          }, 700);
        } else if (result.reachedHome) {
          soundEngine.playSafeChime();
          showToast(`${moverPlayer.username} entered Home! 👑`);
        } else if (result.landedSafe) {
          soundEngine.playSafeChime();
        }

        if (result.gameOver) {
          soundEngine.playWinFanfare();
        }

        await wait(140);
      } finally {
        if (mountedRef.current) {
          setHopOverride(null);
          setIsAnimating(false);
        }
      }
    },
    [commitGameState, showToast]
  );

  // Online Socket listeners for rolls & moves (sequentialized so dice roll & hops never lock or clobber)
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
      animChainRef.current = animChainRef.current
        .catch(() => {})
        .then(async () => {
          if (!mountedRef.current) return;
          const roller = nextGame.players.find((p) => p.id === result.playerId);
          const rollerSeat = roller?.seat ?? null;
          setRollHold(true);
          setRollingSeat(rollerSeat);
          try {
            soundEngine.playDiceRoll();
            await wait(540);
            if (!mountedRef.current) return;
            setRollingSeat(null);

            if (roller) {
              showRollCallout(
                {
                  seat: roller.seat,
                  playerId: roller.id,
                  username: roller.username,
                  value: result.dice,
                  isSix: result.dice === 6,
                  key: Date.now(),
                },
                result.autoPassed || result.forfeitedThreeSixes ? 1250 : 1500
              );
            }

            if (result.forfeitedThreeSixes) {
              showToast(`${roller?.username ?? 'Player'} rolled three 6s! Turn forfeited!`);
              await wait(900);
            } else if (result.autoPassed) {
              showToast(`${roller?.username ?? 'Player'} rolled a ${result.dice} — no moves!`);
              await wait(900);
            } else {
              commitGameState(nextGame);
              if (roller && roller.id !== selfPlayerId) {
                showToast(`${roller.username} rolled a ${result.dice}!`);
                // Pause briefly so human players clearly see what opponent rolled before token hops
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
          const mover = nextGame.players.find((p) => p.id === result.playerId);
          if (!mover) {
            commitGameState(nextGame);
            return;
          }
          await animateMoveSequence(result, mover, nextGame, {
            isOfflineHuman: false,
            attackerId: cutSoundOwnerId,
          });
        });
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
    socket.on('disconnect', onDisconnect);
    return () => {
      socket.off('game:rolled', onRolled);
      socket.off('game:moved', onMoved);
      socket.off('disconnect', onDisconnect);
    };
  }, [animateMoveSequence, clearPendingAction, commitGameState, mode, selfPlayerId, showRollCallout, showToast, socket]);

  // Offline Move Handler (shared by human tap, auto-single-move, and bots)
  const executeOfflineMove = useCallback(
    async (currentState: GameState, playerId: string, tokenId: number) => {
      if (offlineBusyRef.current) return;
      offlineBusyRef.current = true;
      try {
        const next = structuredClone(currentState);
        const mover = next.players.find((p) => p.id === playerId)!;
        const result = applyMove(next, playerId, tokenId);
        await animateMoveSequence(result, mover, next, {
          isOfflineHuman: !mover.isBot,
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
        setRollHold(true);
        setRollingSeat(roller.seat);
        soundEngine.playDiceRoll();
        await wait(540);
        if (!mountedRef.current) return;
        setRollingSeat(null);

        const next = structuredClone(currentState);
        const result = applyRoll(next, playerId);

        showRollCallout(
          {
            seat: roller.seat,
            playerId: roller.id,
            username: roller.username,
            value: result.dice,
            isSix: result.dice === 6,
            key: Date.now(),
          },
          result.autoPassed || result.forfeitedThreeSixes ? 1200 : 1500
        );

        if (result.forfeitedThreeSixes) {
          // Display landed 6 on roller's pod before turn passes
          setGame((prev) => (prev ? { ...prev, diceValue: result.dice } : prev));
          showToast(`${roller.username} rolled three 6s! Turn forfeited!`);
          await wait(780);
          if (!mountedRef.current) return;
          setGame(next);
          return;
        }
        if (result.autoPassed) {
          // Display landed number on roller's pod before turn passes
          setGame((prev) => (prev ? { ...prev, diceValue: result.dice } : prev));
          showToast(`${roller.username} rolled a ${result.dice} — no moves!`);
          await wait(680);
          if (!mountedRef.current) return;
          setGame(next);
          return;
        }

        setGame(next);
        showToast(`${roller.username} rolled a ${result.dice}!`);

        // If human has only 1 unique destination (e.g., all movable tokens in yard or only 1 movable token), pause briefly then auto-move!
        if (!roller.isBot) {
          const uniqueProgresses = new Set(
            result.legalTokenIds.map(
              (tid) => roller.tokens.find((t) => t.id === tid)?.progress
            )
          );
          if (uniqueProgresses.size === 1) {
            await wait(360);
            offlineBusyRef.current = false;
            setRollHold(false);
            await executeOfflineMove(next, playerId, result.legalTokenIds[0]);
            return;
          }
        } else {
          // Pause briefly after bot rolls so human players clearly read the rolled number before token moves
          await wait(450);
        }
      } finally {
        if (mountedRef.current) setRollHold(false);
        offlineBusyRef.current = false;
      }
    },
    [executeOfflineMove, showRollCallout, showToast]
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
            if (onlineAutoMoveRef.current === turnSeq) {
              onlineAutoMoveRef.current = -1;
            }
            showToast(res.error || 'Could not move token');
          }
        }
      );
    },
    [clearPendingAction, room?.code, selfPlayerId, showToast, socket, startPendingAction]
  );

  // Online auto-move convenience when local player has only 1 distinct progress option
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

    const uniqueProgs = new Set(
      game.legalTokenIds.map((tid) => current.tokens.find((t) => t.id === tid)?.progress)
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

  // Bot AI Turn Driver (Offline Mode)
  useEffect(() => {
    if (mode !== 'offline' || !game || isAnimating || rollHold || rollingSeat !== null) return;
    if (game.phase === 'GAME_OVER') return;

    const current = game.players.find((p) => p.seat === game.currentTurnSeat);
    if (!current || !current.isBot) return;

    if (game.phase === 'WAIT_ROLL') {
      const timer = window.setTimeout(() => {
        if (!offlineBusyRef.current) {
          void executeOfflineRoll(game, current.id);
        }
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
  }, [executeOfflineMove, executeOfflineRoll, game, isAnimating, mode, rollHold, rollingSeat]);

  if (!game) return null;

  const themeId: BoardThemeId = room?.theme ?? game.theme;
  const theme = BOARD_THEME_MAP[themeId] || BOARD_THEME_MAP['royal-classic'];
  const currentPlayer = game.players.find((p) => p.seat === game.currentTurnSeat);

  const canHumanInteractSeat: SeatIndex | null = (() => {
    if (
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
          if (res && !res.ok) {
            showToast(res.error || 'Could not roll dice');
          }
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

  const handleEmojiClick = (emoji: EmojiId) => {
    if (mode === 'online') {
      onSendEmoji(emoji);
    } else if (currentPlayer) {
      triggerEmojiBubble(currentPlayer.id, emoji, `${Date.now()}`);
    }
  };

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
        : game.diceValue;
    const canRollThisPod =
      isTurn && canHumanInteractSeat === seat && game.phase === 'WAIT_ROLL' && !rollHold;
    const colorCfg = TOKEN_COLOR_MAP[p.color];
    const roomPlayer = room?.players.find((rp) => rp.id === p.id);
    const speaking = Boolean(voice.speakingPlayerIds[p.id] || roomPlayer?.isSpeaking);
    const muted = mode === 'online' && (p.id === selfPlayerId ? voice.isMuted : roomPlayer?.isMuted);
    const finishedCount = p.tokens.filter((t) => t.progress === 56).length;
    const isTopPod = seat === 1 || seat === 2;

    return (
      <div
        className={`relative rounded-2xl px-2.5 py-2 border transition-all flex items-center justify-between gap-2 ${
          isTurn || isRollingThisSeat
            ? 'royal-panel border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.3)]'
            : 'bg-black/35 border-white/15'
        }`}
      >
        {/* Crisp Rolled Number Callout Badge right next to Bot / Opponent Pod */}
        <AnimatePresence>
          {seatRollCallout && (
            <motion.div
              key={seatRollCallout.key}
              initial={{ opacity: 0, y: isTopPod ? -6 : 6, scale: 0.75 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ type: 'spring', stiffness: 460, damping: 24 }}
              className={`pointer-events-none absolute right-2 z-30 px-2.5 py-0.5 rounded-full text-[11px] font-display font-bold shadow-lg border whitespace-nowrap ${
                isTopPod ? '-bottom-3' : '-top-3'
              } ${
                seatRollCallout.isSix
                  ? 'bg-gradient-to-r from-amber-300 to-rose-400 text-indigo-950 border-white'
                  : 'bg-indigo-950/95 text-amber-200 border-amber-300/80'
              }`}
            >
              {seatRollCallout.username} rolled a {seatRollCallout.value}!
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-2 min-w-0">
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
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              {p.isBot && <Bot className="w-3 h-3 text-sky-300 shrink-0" />}
              <span className="font-display font-bold text-xs sm:text-sm text-white truncate max-w-[85px] sm:max-w-[115px]">
                {p.username}
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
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
              {p.finishedRank !== null && (
                <span className="px-1.5 rounded bg-amber-400 text-indigo-950 text-[10px] font-black">
                  #{p.finishedRank}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Dice Slot in active/rolling pod or small color crest */}
        <div className="shrink-0 flex items-center">
          {showDiceInPod ? (
            <Dice3D
              value={displayedDiceValue}
              rolling={isRollingThisSeat}
              canRoll={canRollThisPod}
              color={p.color}
              onRoll={handleRollAction}
              size={44}
            />
          ) : (
            <div
              className="w-9 h-9 rounded-xl bg-black/25 border flex items-center justify-center"
              style={{ borderColor: `${colorCfg.primary}66` }}
            >
              <Token3D color={p.color} shape={p.shape} size={24} />
            </div>
          )}
        </div>
      </div>
    );
  };

  const isHostOnline = Boolean(room?.players.find((p) => p.id === selfPlayerId)?.isHost);

  return (
    <div
      className={`min-h-full w-full bg-gradient-to-b ${theme.outerBg} px-2.5 sm:px-4 py-2 pt-safe pb-safe flex flex-col items-center justify-between gap-2`}
    >
      {/* Top HUD Bar */}
      <div className="w-full max-w-3xl flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExitGame}
            className="w-9 h-9 rounded-xl royal-panel flex items-center justify-center text-amber-200 hover:text-white"
            title="Exit Match"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="px-2.5 sm:px-3 py-1.5 rounded-xl royal-panel text-xs font-bold text-amber-100 truncate max-w-[115px] sm:max-w-xs">
            {mode === 'online' ? `${room?.name} (${room?.code})` : 'Pass & Play / AI'}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Quick BGM Toggle */}
          <button
            type="button"
            onClick={onToggleBgm}
            title={audioSettings.bgmEnabled ? 'Mute Music' : 'Play Music'}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
              audioSettings.bgmEnabled
                ? 'royal-panel text-amber-300'
                : 'bg-black/40 border-white/15 text-slate-400'
            }`}
          >
            <Music className="w-4 h-4" />
          </button>

          {mode === 'online' && (
            <>
              <button
                type="button"
                onClick={() => {
                  void voice.toggleMute();
                  if (voice.micError) showToast(voice.micError);
                }}
                title={
                  voice.micError
                    ? `Mic Error: ${voice.micError}`
                    : `${voice.statusLabel}${voice.isRelayMode ? ' (Relay)' : ''}`
                }
                className={`h-9 px-2 sm:px-2.5 rounded-xl border flex items-center gap-1 text-[10px] sm:text-[11px] font-bold shrink-0 ${
                  voice.status === 'mic-denied'
                    ? 'bg-amber-500/25 border-amber-400/70 text-amber-100'
                    : voice.status === 'connecting'
                      ? 'bg-sky-500/25 border-sky-300/70 text-sky-100 animate-pulse'
                      : voice.status === 'connected'
                        ? 'bg-emerald-500/25 border-emerald-300 text-emerald-100'
                        : 'bg-rose-500/25 border-rose-400/60 text-rose-100'
                }`}
              >
                {voice.isMuted ? <MicOff className="w-3.5 h-3.5 shrink-0" /> : <Mic className="w-3.5 h-3.5 shrink-0" />}
                <span className="whitespace-nowrap">{voice.statusLabel}</span>
              </button>
              <button
                type="button"
                onClick={voice.toggleDeafen}
                title={voice.isDeafened ? 'Enable Voice Audio' : 'Mute Voice Audio'}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
                  voice.isDeafened
                    ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                    : 'royal-panel text-white'
                }`}
              >
                {voice.isDeafened ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onOpenChat}
                title="Open Chat"
                className="relative w-9 h-9 rounded-xl royal-panel flex items-center justify-center text-amber-200"
              >
                <MessageCircle className="w-4 h-4" />
                {unreadChat > 0 && (
                  <span className="absolute -top-1 -right-1 px-1 min-w-[16px] h-4 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                    {unreadChat}
                  </span>
                )}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            title="Audio & Cut Settings"
            className="w-9 h-9 rounded-xl royal-panel flex items-center justify-center text-amber-200"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Turn / Event Ticker */}
      <div className="w-full max-w-xl text-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={toastText || game.lastEventText}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-black/45 border border-amber-400/35 text-xs font-bold text-amber-100 shadow"
          >
            <span>{toastText || game.lastEventText}</span>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Main Responsive Arena: Top Pods (Seat 1 & Seat 2) -> Board -> Bottom Pods (Seat 0 & Seat 3) */}
      <div className="w-full max-w-[540px] flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-2">
          {renderPlayerPod(1)}
          {renderPlayerPod(2)}
        </div>

        <LudoBoard
          game={game}
          themeId={themeId}
          canInteractSeat={canHumanInteractSeat}
          hopOverride={hopOverride}
          cutBurst={cutBurst}
          onSelectToken={handleSelectToken}
        />

        <div className="grid grid-cols-2 gap-2">
          {renderPlayerPod(0)}
          {renderPlayerPod(3)}
        </div>
      </div>

      {/* Bottom Quick Controls: Tap-to-Roll Prompt + 5 Animated Emoji Bar */}
      <div className="w-full max-w-[540px] flex items-center justify-between gap-2 pb-1">
        {/* 5 Animated Emoji Reactions */}
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl royal-panel">
          {EMOJI_REACTIONS.map((e) => (
            <motion.button
              key={e.id}
              type="button"
              whileHover={{ scale: 1.18 }}
              whileTap={{ scale: 0.85 }}
              onClick={() => handleEmojiClick(e.id)}
              title={e.label}
              className={`w-9 h-9 rounded-xl flex items-center justify-center text-xl transition ${
                e.id === 'revenge'
                  ? 'bg-gradient-to-tr from-rose-600/40 to-fuchsia-600/40 border border-rose-400/60 shadow-[0_0_10px_rgba(244,63,94,0.45)]'
                  : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              {e.char}
            </motion.button>
          ))}
        </div>

        {/* Ergonomic Roll Button for Mobile */}
        <GlossyButton
          variant={canHumanInteractSeat !== null && game.phase === 'WAIT_ROLL' ? 'gold' : 'dark'}
          size="md"
          disabled={canHumanInteractSeat === null || game.phase !== 'WAIT_ROLL'}
          onClick={handleRollAction}
          className="shrink-0"
        >
          {rollingSeat !== null
            ? 'ROLLING...'
            : rolledCallout && rollHold
              ? `ROLLED ${rolledCallout.value}!`
              : canHumanInteractSeat !== null && game.phase === 'WAIT_ROLL'
                ? 'ROLL DICE'
                : canHumanInteractSeat !== null && game.phase === 'WAIT_MOVE'
                  ? 'TAP TOKEN'
                  : currentPlayer?.isBot
                    ? 'BOT TURN'
                    : 'WAIT...'}
        </GlossyButton>
      </div>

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
                Royal Match Complete!
              </h2>
            </div>

            <div className="space-y-2 text-left">
              {game.finishedOrder.map((pid, idx) => {
                const p = game.players.find((pl) => pl.id === pid);
                if (!p) return null;
                const medal = idx === 0 ? '👑 1st' : idx === 1 ? '🥈 2nd' : idx === 2 ? '🥉 3rd' : '4th';
                return (
                  <div
                    key={pid}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl border ${
                      idx === 0
                        ? 'bg-amber-400/20 border-amber-300'
                        : 'bg-black/30 border-white/15'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-display font-bold text-sm text-amber-200 w-12">
                        {medal}
                      </span>
                      <AvatarBadge
                        avatar={p.avatar}
                        username={p.username}
                        colorId={p.color}
                        size="sm"
                      />
                      <div>
                        <div className="font-bold text-sm text-white">{p.username}</div>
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
    </div>
  );
};
