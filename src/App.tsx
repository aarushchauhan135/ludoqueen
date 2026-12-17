import React, { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { createInitialGameState, type PlayerSeed } from '@shared/ludoEngine';
import type {
  AudioSettings,
  BoardThemeId,
  ChatMessage,
  EmojiId,
  EmojiReactionEvent,
  GameState,
  PlayerProfile,
  PublicRoomSummary,
  RoomState,
  TokenColorId,
  TokenShapeId,
} from '@shared/types';
import { soundEngine } from '@/audio/soundEngine';
import { ChatDrawer } from '@/components/chat/ChatDrawer';
import { GameScreen } from '@/components/screens/GameScreen';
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
import { useVoiceChat } from '@/webrtc/useVoiceChat';

type Screen = 'menu' | 'offline-setup' | 'online-browser' | 'room-lobby' | 'game';

export const App: React.FC = () => {
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => loadAudioSettings());

  const [screen, setScreen] = useState<Screen>('menu');
  const [showProfile, setShowProfile] = useState(false);
  const [showThemes, setShowThemes] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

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
  } | null>(null);
  const [offlineInitialGame, setOfflineInitialGame] = useState<GameState | null>(null);

  const chatOpenRef = useRef(chatOpen);
  chatOpenRef.current = chatOpen;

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
  const handleCreateRoom = (isLocked: boolean) => {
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

  const handleStartOfflineMatch = (theme: BoardThemeId, seeds: PlayerSeed[]) => {
    setOfflineConfig({ theme, seeds });
    setOfflineInitialGame(createInitialGameState('offline', theme, seeds));
    setActiveRoom(null);
    setScreen('game');
  };

  const handleRestartOffline = () => {
    if (!offlineConfig) return;
    setOfflineInitialGame(
      createInitialGameState('offline', offlineConfig.theme, offlineConfig.seeds)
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
    <div className="min-h-screen w-full bg-gradient-to-b from-[#271158] via-[#170938] to-[#0b041c] text-white overflow-x-hidden">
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
          onToggleLock={() =>
            socket?.emit('room:toggle-lock', (res: { ok: boolean; error?: string }) => {
              if (!res.ok) setOnlineError(res.error || 'Could not toggle lock');
            })
          }
          onUpdateCustomization={(patch: {
            color?: TokenColorId;
            shape?: TokenShapeId;
            theme?: BoardThemeId;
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
          onStartGame={() =>
            socket?.emit('room:start', (res: { ok: boolean; error?: string }) => {
              if (!res.ok) setOnlineError(res.error || 'Could not start match');
            })
          }
          onOpenChat={handleOpenChat}
        />
      )}

      {screen === 'game' && (
        <GameScreen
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
          onOpenSettings={() => setShowSettings(true)}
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
          onClose={() => setShowThemes(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={audioSettings}
          onChange={handleAudioChange}
          onClose={() => setShowSettings(false)}
        />
      )}

      <ChatDrawer
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        messages={chatMessages}
        selfPlayerId={playerId}
        onSendMessage={handleSendChat}
      />
    </div>
  );
};

export default App;
