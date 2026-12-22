import React, { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { type DomainIntroThemeId } from '@shared/constants';
import { createInitialGameState, type PlayerSeed } from '@shared/ludoEngine';
import type {
  AudioSettings,
  BoardThemeId,
  ChatMessage,
  EmojiId,
  EmojiReactionEvent,
  GameModeId,
  GameState,
  PlayerProfile,
  PublicRoomSummary,
  RoomState,
  TokenColorId,
  TokenShapeId,
} from '@shared/types';
import { soundEngine } from '@/audio/soundEngine';
import { DomainIntroOverlay } from '@/components/DomainIntroOverlay';
import { unlockDomainAudio } from '@/utils/domainIntroAudio';
import { ChatDrawer } from '@/components/chat/ChatDrawer';
import { GameScreen } from '@/components/screens/GameScreen';
import { HelpModal } from '@/components/screens/HelpModal';
import { MainMenu } from '@/components/screens/MainMenu';
import { OfflineSetup } from '@/components/screens/OfflineSetup';
import { OnlineBrowser } from '@/components/screens/OnlineBrowser';
import { ProfileModal } from '@/components/screens/ProfileModal';
import { RoomLobby } from '@/components/screens/RoomLobby';
import { SettingsModal } from '@/components/screens/SettingsModal';
import { ThemesModal } from '@/components/screens/ThemesModal';
import {
  getOrCreatePlayerId,
  loadAudioSettings,
  loadProfile,
  saveAudioSettings,
  saveProfile,
} from '@/utils/storage';
import { ModSocketSync } from '@mod';
import { useVoiceChat, type RemoteVoiceStream } from '@/webrtc/useVoiceChat';

type Screen = 'menu' | 'offline-setup' | 'online-browser' | 'room-lobby' | 'game';

const RemoteAudioItem: React.FC<{
  item: RemoteVoiceStream;
  muted: boolean;
}> = ({ item, muted }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (el.srcObject !== item.stream) {
      el.srcObject = item.stream;
    }
    el.volume = 1;
    el.muted = muted;
    if (!muted) {
      void el.play().catch(() => {});
    }
  }, [item.stream, muted]);

  return (
    <audio
      ref={audioRef}
      autoPlay
      playsInline
      data-voice-remote={item.socketId}
      className="hidden"
    />
  );
};

export const App: React.FC = () => {
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => loadAudioSettings());

  const [screen, setScreen] = useState<Screen>('menu');
  const [showProfile, setShowProfile] = useState(false);
  const [showThemes, setShowThemes] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [helpTab, setHelpTab] = useState<GameModeId | 'basics' | null>(null);
  const [previewIntroTheme, setPreviewIntroTheme] = useState<DomainIntroThemeId | null>(null);

  // Socket & Online State
  const [socket, setSocket] = useState<Socket | null>(null);
  const [serverOnline, setServerOnline] = useState(false);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<RoomState | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);

  // Chat & Emoji Reactions
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [unreadChat, setUnreadChat] = useState(0);
  const [incomingEmoji, setIncomingEmoji] = useState<EmojiReactionEvent | null>(null);

  // Offline Match State
  const [offlineConfig, setOfflineConfig] = useState<{
    theme: BoardThemeId;
    seeds: PlayerSeed[];
    gameMode: GameModeId;
    allowOneOpenOnce?: boolean;
  } | null>(null);
  const [offlineInitialGame, setOfflineInitialGame] = useState<GameState | null>(null);

  const chatOpenRef = useRef(chatOpen);
  chatOpenRef.current = chatOpen;
  const activeRoomRef = useRef<RoomState | null>(null);
  activeRoomRef.current = activeRoom;
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const audioSettingsRef = useRef(audioSettings);
  audioSettingsRef.current = audioSettings;

  // Unlock iOS/Android/Desktop Web Audio on first user interaction
  useEffect(() => {
    soundEngine.applySettings(audioSettings);
    const unlockOnce = () => {
      void soundEngine.unlock();
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('touchstart', unlockOnce, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('touchstart', unlockOnce);
    };
  }, []);

  useEffect(() => {
    soundEngine.applySettings(audioSettings);
  }, [audioSettings]);

  // Connect Socket.io cleanly (supports VITE_SERVER_URL for Capacitor APK & cloud hosting)
  useEffect(() => {
    const envServerUrl = import.meta.env.VITE_SERVER_URL?.trim().replace(/\/+$/, '');
    const serverUrl = envServerUrl || window.location.origin;

    const s = io(serverUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
    });
    setSocket(s);

    s.on('connect', () => {
      setServerOnline(true);
      s.emit('rooms:fetch');

      const curRoom = activeRoomRef.current;
      if (curRoom) {
        s.emit(
          'room:join',
          {
            code: curRoom.code,
            enteredCode: curRoom.code,
            viaTap: false,
            playerId,
            username: profileRef.current.username,
            avatar: profileRef.current.avatar,
            preferredColor: profileRef.current.preferredColor,
            preferredShape: profileRef.current.preferredShape,
            cutSound: audioSettingsRef.current.customCutSound,
          },
          (res: { ok: boolean; room?: RoomState; error?: string }) => {
            if (res.ok && res.room) {
              setActiveRoom(res.room);
              s.emit('webrtc:ready');
            } else {
              setActiveRoom(null);
              setScreen('online-browser');
              setOnlineError(res.error || 'Room session expired. Please rejoin.');
            }
          }
        );
      }
    });
    s.on('disconnect', () => {
      setServerOnline(false);
    });
    s.on('rooms:list', (list: PublicRoomSummary[]) => {
      setPublicRooms(list);
    });
    s.on('room:updated', (room: RoomState) => {
      setActiveRoom(room);
      void soundEngine.syncRoomCutSounds(room.players);
      if (room.status === 'lobby') {
        setScreen((cur) => (cur === 'game' || cur === 'online-browser' ? 'room-lobby' : cur));
      } else if (room.status === 'playing' && room.game) {
        setScreen('game');
      }
    });
    s.on('game:started', (room: RoomState) => {
      setActiveRoom(room);
      void soundEngine.syncRoomCutSounds(room.players);
      setScreen('game');
    });
    s.on('game:rolled', ({ game }: { game: GameState }) => {
      setActiveRoom((prev) => (prev ? { ...prev, game } : prev));
    });
    s.on('game:moved', ({ game, status }: { game: GameState; status?: RoomState['status'] }) => {
      setActiveRoom((prev) =>
        prev ? { ...prev, game, status: status ?? prev.status } : prev
      );
    });
    s.on('game:froze', ({ game }: { game: GameState }) => {
      setActiveRoom((prev) => (prev ? { ...prev, game } : prev));
    });
    s.on('game:law-chosen', ({ game }: { game: GameState }) => {
      setActiveRoom((prev) => (prev ? { ...prev, game } : prev));
    });
    s.on('game:state-sync', ({ game }: { game: GameState }) => {
      setActiveRoom((prev) => (prev ? { ...prev, game } : prev));
    });
    s.on(
      'game:bluff-resolved',
      ({ game, status }: { game: GameState; status?: RoomState['status'] }) => {
        setActiveRoom((prev) =>
          prev ? { ...prev, game, status: status ?? prev.status } : prev
        );
      }
    );
    s.on('chat:message', (msg: ChatMessage) => {
      setChatMessages((prev) => [...prev.slice(-80), msg]);
      if (!chatOpenRef.current && msg.senderId !== playerId) {
        setUnreadChat((c) => c + 1);
      }
    });
    s.on('emoji:reaction', (ev: EmojiReactionEvent) => {
      setIncomingEmoji(ev);
    });

    return () => {
      s.disconnect();
    };
  }, [playerId]);

  const inOnlineRoom = Boolean(activeRoom && (screen === 'room-lobby' || (screen === 'game' && activeRoom.game)));

  const voice = useVoiceChat({
    socket,
    roomCode: activeRoom?.code ?? null,
    selfPlayerId: playerId,
    players: activeRoom?.players ?? [],
    active: inOnlineRoom,
    relayInitiallyActive: Boolean(activeRoom?.voiceRelayActive),
  });

  const handleSaveProfile = (next: PlayerProfile) => {
    setProfile(next);
    saveProfile(next);
    if (activeRoom && socket) {
      socket.emit('room:update-customization', {
        username: next.username,
        avatar: next.avatar,
      });
    }
  };

  const handleAudioChange = (next: AudioSettings) => {
    const prevCutUrl = audioSettings.customCutSound?.dataUrl;
    setAudioSettings(next);
    saveAudioSettings(next);
    if (socket && activeRoom && next.customCutSound?.dataUrl !== prevCutUrl) {
      socket.emit('player:set-cut-sound', next.customCutSound);
    }
  };

  // Online Room Actions
  const handleCreateRoom = (
    isLocked: boolean,
    gameMode: GameModeId = 'classic',
    allowOneOpenOnce = false
  ) => {
    if (!socket) return;
    setOnlineError(null);
    socket.emit(
      'room:create',
      {
        playerId,
        username: profile.username,
        avatar: profile.avatar,
        preferredColor: profile.preferredColor,
        preferredShape: profile.preferredShape,
        preferredTheme: profile.preferredTheme,
        gameMode,
        allowOneOpenOnce: gameMode === 'classic' && allowOneOpenOnce,
        isLocked,
        cutSound: audioSettings.customCutSound,
      },
      (res: { ok: boolean; room?: RoomState; error?: string }) => {
        if (!res.ok || !res.room) {
          setOnlineError(res.error || 'Could not create room');
          return;
        }
        setChatMessages([]);
        setUnreadChat(0);
        setActiveRoom(res.room);
        void soundEngine.syncRoomCutSounds(res.room.players);
        setScreen('room-lobby');
      }
    );
  };

  const joinRoomRequest = (code: string, viaTap: boolean, enteredCode?: string) => {
    if (!socket) return;
    setOnlineError(null);
    socket.emit(
      'room:join',
      {
        code,
        enteredCode,
        viaTap,
        playerId,
        username: profile.username,
        avatar: profile.avatar,
        preferredColor: profile.preferredColor,
        preferredShape: profile.preferredShape,
        cutSound: audioSettings.customCutSound,
      },
      (res: { ok: boolean; room?: RoomState; chatHistory?: ChatMessage[]; error?: string }) => {
        if (!res.ok || !res.room) {
          setOnlineError(res.error || 'Unable to join room');
          return;
        }
        setChatMessages(res.chatHistory ?? []);
        setUnreadChat(0);
        setActiveRoom(res.room);
        void soundEngine.syncRoomCutSounds(res.room.players);
        setScreen(res.room.status === 'playing' ? 'game' : 'room-lobby');
      }
    );
  };

  const handleLeaveOnlineRoom = () => {
    socket?.emit('room:leave', () => {
      setActiveRoom(null);
      setChatMessages([]);
      setChatOpen(false);
      setUnreadChat(0);
      setScreen('online-browser');
    });
  };

  const handleExitGame = () => {
    if (activeRoom) {
      socket?.emit('room:leave', () => {
        setActiveRoom(null);
        setChatMessages([]);
        setChatOpen(false);
        setUnreadChat(0);
        setScreen('menu');
      });
    } else {
      setOfflineInitialGame(null);
      setScreen('menu');
    }
  };

  const handleStartOfflineMatch = (
    theme: BoardThemeId,
    seeds: PlayerSeed[],
    gameMode: GameModeId = 'classic',
    options?: { allowOneOpenOnce?: boolean }
  ) => {
    void unlockDomainAudio();
    const allowOneOpenOnce = gameMode === 'classic' && Boolean(options?.allowOneOpenOnce);
    setOfflineConfig({ theme, seeds, gameMode, allowOneOpenOnce });
    setOfflineInitialGame(
      createInitialGameState('offline', theme, seeds, gameMode, { allowOneOpenOnce })
    );
    setActiveRoom(null);
    setScreen('game');
  };

  const handleRestartOffline = () => {
    if (!offlineConfig) return;
    setOfflineInitialGame(
      createInitialGameState(
        'offline',
        offlineConfig.theme,
        offlineConfig.seeds,
        offlineConfig.gameMode,
        { allowOneOpenOnce: offlineConfig.allowOneOpenOnce }
      )
    );
  };

  const handleOpenChat = () => {
    setChatOpen(true);
    setUnreadChat(0);
  };

  const handleSendChat = (text: string) => {
    socket?.emit('chat:send', { text });
  };

  const handleSendEmoji = useCallback(
    (emoji: EmojiId) => {
      socket?.emit('emoji:send', { emoji });
    },
    [socket]
  );

  return (
    <div className="min-h-[100dvh] w-full max-w-[100vw] bg-gradient-to-b from-[#271158] via-[#170938] to-[#0b041c] text-white overflow-x-hidden">
      {screen === 'menu' && (
        <MainMenu
          profile={profile}
          serverOnline={serverOnline}
          onOpenProfile={() => setShowProfile(true)}
          onOpenOnline={() => {
            setOnlineError(null);
            socket?.emit('rooms:fetch');
            setScreen('online-browser');
          }}
          onOpenOffline={() => setScreen('offline-setup')}
          onOpenThemes={() => setShowThemes(true)}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {screen === 'offline-setup' && (
        <OfflineSetup
          profile={profile}
          onBack={() => setScreen('menu')}
          onOpenHelp={(tab) => setHelpTab(tab ?? 'basics')}
          onStartMatch={handleStartOfflineMatch}
        />
      )}

      {screen === 'online-browser' && (
        <OnlineBrowser
          rooms={publicRooms}
          connected={serverOnline}
          errorMsg={onlineError}
          onClearError={() => setOnlineError(null)}
          onBack={() => setScreen('menu')}
          onOpenHelp={(tab) => setHelpTab(tab ?? 'basics')}
          onRefresh={() => socket?.emit('rooms:fetch')}
          onCreateRoom={handleCreateRoom}
          onJoinByCode={(code) => joinRoomRequest(code, false, code)}
          onTapRoom={(room, enteredCode) =>
            joinRoomRequest(room.code, !enteredCode, enteredCode)
          }
        />
      )}

      {screen === 'room-lobby' && activeRoom && (
        <RoomLobby
          room={activeRoom}
          selfPlayerId={playerId}
          voice={voice}
          unreadChat={unreadChat}
          errorMsg={onlineError}
          onLeave={handleLeaveOnlineRoom}
          onOpenHelp={(tab) => setHelpTab(tab ?? activeRoom.gameMode ?? 'basics')}
          onToggleLock={() =>
            socket?.emit('room:toggle-lock', (res: { ok: boolean; error?: string }) => {
              if (!res.ok) setOnlineError(res.error || 'Could not toggle lock');
            })
          }
          onUpdateCustomization={(patch: {
            color?: TokenColorId;
            shape?: TokenShapeId;
            theme?: BoardThemeId;
            gameMode?: GameModeId;
          }) => {
            setOnlineError(null);
            socket?.emit(
              'room:update-customization',
              patch,
              (res: { ok: boolean; error?: string }) => {
                if (!res.ok) setOnlineError(res.error || 'Could not update customization');
              }
            );
          }}
          onStartGame={() => {
            void unlockDomainAudio();
            socket?.emit('room:start', (res: { ok: boolean; error?: string }) => {
              if (!res.ok) setOnlineError(res.error || 'Could not start match');
            });
          }}
          onOpenChat={handleOpenChat}
        />
      )}

      {screen === 'game' && (
        <GameScreen
          key={activeRoom ? activeRoom.code : 'offline'}
          mode={activeRoom ? 'online' : 'offline'}
          initialOfflineGame={offlineInitialGame}
          room={activeRoom}
          socket={socket}
          selfPlayerId={playerId}
          voice={voice}
          audioSettings={audioSettings}
          unreadChat={unreadChat}
          incomingEmoji={incomingEmoji}
          onToggleBgm={() =>
            handleAudioChange({ ...audioSettings, bgmEnabled: !audioSettings.bgmEnabled })
          }
          onUpdateAudioSettings={handleAudioChange}
          onOpenSettings={() => setShowSettings(true)}
          onOpenHelp={(tab) => setHelpTab(tab ?? 'basics')}
          onOpenChat={handleOpenChat}
          onSendEmoji={handleSendEmoji}
          onExitGame={handleExitGame}
          onRestartOffline={handleRestartOffline}
          onReturnOnlineLobby={() => socket?.emit('room:return-lobby')}
        />
      )}

      {/* Modals & Chat Drawer */}
      {showProfile && (
        <ProfileModal
          profile={profile}
          onSave={handleSaveProfile}
          onClose={() => setShowProfile(false)}
        />
      )}

      {showThemes && (
        <ThemesModal
          profile={profile}
          onUpdateProfile={handleSaveProfile}
          onPreviewIntro={(introTheme) => {
            void unlockDomainAudio();
            setPreviewIntroTheme(introTheme);
          }}
          onClose={() => setShowThemes(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={audioSettings}
          onChange={handleAudioChange}
          onOpenHelp={() => {
            setShowSettings(false);
            setHelpTab('basics');
          }}
          onClose={() => setShowSettings(false)}
        />
      )}

      {helpTab !== null && (
        <HelpModal initialTab={helpTab} onClose={() => setHelpTab(null)} />
      )}

      {previewIntroTheme && (
        <DomainIntroOverlay
          theme={previewIntroTheme}
          onComplete={() => setPreviewIntroTheme(null)}
        />
      )}

      <ChatDrawer
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        messages={chatMessages}
        selfPlayerId={playerId}
        onSendMessage={handleSendChat}
      />

      {ModSocketSync && (
        <ModSocketSync
          socket={socket}
          roomCode={activeRoom?.code ?? null}
          gameTurnSeq={activeRoom?.game?.turnSeq ?? offlineInitialGame?.turnSeq ?? null}
        />
      )}

      {/* Mounted hidden <audio autoPlay playsInline /> elements for cross-device WebRTC voice playback */}
      {inOnlineRoom &&
        voice.remoteStreams.map((streamItem) => (
          <RemoteAudioItem
            key={streamItem.socketId}
            item={streamItem}
            muted={voice.isDeafened || voice.isRelayMode}
          />
        ))}
    </div>
  );
};

export default App;
