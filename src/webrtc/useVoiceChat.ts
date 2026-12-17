import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import type { RoomPlayer } from '@shared/types';

interface UseVoiceChatOptions {
  socket: Socket | null;
  roomCode: string | null;
  selfPlayerId: string;
  players: RoomPlayer[];
  active: boolean;
}

export interface VoiceChatState {
  isConnected: boolean;
  isMuted: boolean;
  isDeafened: boolean;
  micError: string | null;
  speakingPlayerIds: Record<string, boolean>;
  toggleMute: () => Promise<void>;
  toggleDeafen: () => void;
  enableVoice: () => Promise<void>;
}

function buildIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ];

  const turnUrlRaw = import.meta.env.VITE_TURN_URL?.trim();
  if (turnUrlRaw) {
    const urls = turnUrlRaw
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);
    if (urls.length > 0) {
      const turnServer: RTCIceServer = {
        urls: urls.length === 1 ? urls[0] : urls,
      };
      const username = import.meta.env.VITE_TURN_USERNAME?.trim();
      const credential = import.meta.env.VITE_TURN_CREDENTIAL?.trim();
      if (username) turnServer.username = username;
      if (credential) turnServer.credential = credential;
      servers.push(turnServer);
    }
  }

  return servers;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: buildIceServers(),
  iceCandidatePoolSize: 4,
};

export function useVoiceChat({
  socket,
  roomCode,
  selfPlayerId,
  players,
  active,
}: UseVoiceChatOptions): VoiceChatState {
  const [isConnected, setIsConnected] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isDeafened, setIsDeafened] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [speakingPlayerIds, setSpeakingPlayerIds] = useState<Record<string, boolean>>({});

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const remoteAudiosRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const analyzersRef = useRef<Map<string, { ctx: AudioContext; interval: number }>>(new Map());
  const isDeafenedRef = useRef(isDeafened);
  isDeafenedRef.current = isDeafened;

  const setPlayerSpeaking = useCallback((playerId: string, speaking: boolean) => {
    setSpeakingPlayerIds((prev) => {
      if (Boolean(prev[playerId]) === speaking) return prev;
      return { ...prev, [playerId]: speaking };
    });
  }, []);

  const startSpeakingDetector = useCallback(
    (playerId: string, stream: MediaStream, isSelf: boolean) => {
      const existing = analyzersRef.current.get(playerId);
      if (existing) {
        window.clearInterval(existing.interval);
        void existing.ctx.close().catch(() => {});
        analyzersRef.current.delete(playerId);
      }

      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        let lastState = false;
        let holdTicks = 0;

        const interval = window.setInterval(() => {
          if (isSelf) {
            const track = stream.getAudioTracks()[0];
            if (!track || !track.enabled) {
              if (lastState) {
                lastState = false;
                setPlayerSpeaking(playerId, false);
                socket?.emit('voice:state', { isSpeaking: false, isMuted: true });
              }
              return;
            }
          }
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length;
          const activeNow = avg > 14;
          if (activeNow) {
            holdTicks = 3;
          } else if (holdTicks > 0) {
            holdTicks -= 1;
          }
          const next = holdTicks > 0;
          if (next !== lastState) {
            lastState = next;
            setPlayerSpeaking(playerId, next);
            if (isSelf) {
              socket?.emit('voice:state', { isSpeaking: next });
            }
          }
        }, 120);

        analyzersRef.current.set(playerId, { ctx, interval });
      } catch {
        // AudioContext blocked or unsupported; remote voice:peer-state still drives UI
      }
    },
    [setPlayerSpeaking, socket]
  );

  const cleanupPeer = useCallback(
    (peerSocketId: string, peerPlayerId?: string) => {
      pendingIceRef.current.delete(peerSocketId);
      const pc = peersRef.current.get(peerSocketId);
      if (pc) {
        pc.close();
        peersRef.current.delete(peerSocketId);
      }
      const audioEl = remoteAudiosRef.current.get(peerSocketId);
      if (audioEl) {
        audioEl.srcObject = null;
        audioEl.remove();
        remoteAudiosRef.current.delete(peerSocketId);
      }
      if (peerPlayerId) {
        const an = analyzersRef.current.get(peerPlayerId);
        if (an) {
          window.clearInterval(an.interval);
          void an.ctx.close().catch(() => {});
          analyzersRef.current.delete(peerPlayerId);
        }
        setPlayerSpeaking(peerPlayerId, false);
      }
    },
    [setPlayerSpeaking]
  );

  const createPeerConnection = useCallback(
    (targetSocketId: string, targetPlayerId: string): RTCPeerConnection => {
      const existing = peersRef.current.get(targetSocketId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getAudioTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      } else {
        // Allow receiving remote voices even before local mic is turned on
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }

      pc.onicecandidate = (e) => {
        if (e.candidate && socket) {
          socket.emit('webrtc:ice-candidate', {
            targetSocketId,
            candidate: e.candidate,
          });
        }
      };

      pc.ontrack = (e) => {
        const stream = e.streams[0];
        if (!stream) return;
        let audio = remoteAudiosRef.current.get(targetSocketId);
        if (!audio) {
          audio = document.createElement('audio');
          audio.autoplay = true;
          audio.setAttribute('playsinline', 'true');
          audio.muted = isDeafenedRef.current;
          document.body.appendChild(audio);
          remoteAudiosRef.current.set(targetSocketId, audio);
        }
        audio.srcObject = stream;
        void audio.play().catch(() => {});
        startSpeakingDetector(targetPlayerId, stream, false);
      };

      peersRef.current.set(targetSocketId, pc);
      return pc;
    },
    [socket, startSpeakingDetector]
  );

  const negotiateWithPeer = useCallback(
    async (targetSocketId: string, targetPlayerId: string) => {
      if (!socket) return;
      const pc = createPeerConnection(targetSocketId, targetPlayerId);
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('webrtc:offer', {
          targetSocketId,
          sdp: pc.localDescription,
        });
      } catch {
        // Ignore race condition
      }
    },
    [createPeerConnection, socket]
  );

  const acquireMic = useCallback(async (): Promise<boolean> => {
    if (localStreamRef.current) return true;
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Voice chat requires HTTPS or localhost on mobile browsers.');
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      localStreamRef.current = stream;
      setMicError(null);
      setIsConnected(true);
      startSpeakingDetector(selfPlayerId, stream, true);

      // Attach track to any existing peers & renegotiate
      for (const [peerSocketId, pc] of peersRef.current.entries()) {
        const senders = pc.getSenders();
        for (const track of stream.getAudioTracks()) {
          const audioSender = senders.find((s) => s.track?.kind === 'audio' || !s.track);
          if (audioSender) {
            await audioSender.replaceTrack(track);
            const trans = pc.getTransceivers().find((t) => t.sender === audioSender);
            if (trans && trans.direction === 'recvonly') {
              trans.direction = 'sendrecv';
            }
          } else {
            pc.addTrack(track, stream);
          }
        }
        const peerObj = players.find((p) => p.socketId === peerSocketId);
        if (peerObj) {
          await negotiateWithPeer(peerSocketId, peerObj.id);
        }
      }

      socket?.emit('webrtc:ready');
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microphone access denied';
      setMicError(msg);
      return false;
    }
  }, [negotiateWithPeer, players, selfPlayerId, socket, startSpeakingDetector]);

  const enableVoice = useCallback(async () => {
    const ok = await acquireMic();
    if (ok && localStreamRef.current) {
      for (const t of localStreamRef.current.getAudioTracks()) {
        t.enabled = true;
      }
      setIsMuted(false);
      socket?.emit('voice:state', { isMuted: false });
    }
  }, [acquireMic, socket]);

  const toggleMute = useCallback(async () => {
    if (!localStreamRef.current) {
      await enableVoice();
      return;
    }
    const nextMuted = !isMuted;
    for (const track of localStreamRef.current.getAudioTracks()) {
      track.enabled = !nextMuted;
    }
    setIsMuted(nextMuted);
    if (nextMuted) setPlayerSpeaking(selfPlayerId, false);
    socket?.emit('voice:state', { isMuted: nextMuted, isSpeaking: false });
  }, [enableVoice, isMuted, selfPlayerId, setPlayerSpeaking, socket]);

  const toggleDeafen = useCallback(() => {
    const next = !isDeafened;
    setIsDeafened(next);
    for (const audioEl of remoteAudiosRef.current.values()) {
      audioEl.muted = next;
    }
  }, [isDeafened]);

  // Socket WebRTC signaling listeners
  useEffect(() => {
    if (!socket || !active || !roomCode) return;

    socket.emit('webrtc:ready');
    setIsConnected(true);

    const onPeerReady = async ({ socketId, playerId }: { socketId: string; playerId: string }) => {
      if (!socket.id || socketId === socket.id) return;
      // Deterministic initiator rule to avoid offer glare
      if (socket.id < socketId) {
        await negotiateWithPeer(socketId, playerId);
      }
    };

    const flushPendingIce = async (fromSocketId: string, pc: RTCPeerConnection) => {
      const queued = pendingIceRef.current.get(fromSocketId);
      if (!queued || queued.length === 0) return;
      pendingIceRef.current.delete(fromSocketId);
      for (const candidate of queued) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // Ignore stale candidates
        }
      }
    };

    const onOffer = async ({
      fromSocketId,
      fromPlayerId,
      sdp,
    }: {
      fromSocketId: string;
      fromPlayerId: string;
      sdp: RTCSessionDescriptionInit;
    }) => {
      const pc = createPeerConnection(fromSocketId, fromPlayerId);
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await flushPendingIce(fromSocketId, pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('webrtc:answer', {
          targetSocketId: fromSocketId,
          sdp: pc.localDescription,
        });
      } catch {
        // Ignore transient state errors
      }
    };

    const onAnswer = async ({
      fromSocketId,
      sdp,
    }: {
      fromSocketId: string;
      sdp: RTCSessionDescriptionInit;
    }) => {
      const pc = peersRef.current.get(fromSocketId);
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await flushPendingIce(fromSocketId, pc);
      } catch {
        // Ignore
      }
    };

    const onIce = async ({
      fromSocketId,
      candidate,
    }: {
      fromSocketId: string;
      candidate: RTCIceCandidateInit;
    }) => {
      const pc = peersRef.current.get(fromSocketId);
      if (!pc || !pc.remoteDescription) {
        const queued = pendingIceRef.current.get(fromSocketId) ?? [];
        queued.push(candidate);
        pendingIceRef.current.set(fromSocketId, queued);
        return;
      }
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore
      }
    };

    const onPeerLeft = ({ socketId, playerId }: { socketId: string; playerId: string }) => {
      cleanupPeer(socketId, playerId);
    };

    const onVoicePeerState = ({
      playerId,
      isSpeaking,
    }: {
      playerId: string;
      isMuted?: boolean;
      isSpeaking?: boolean;
    }) => {
      if (typeof isSpeaking === 'boolean') {
        setPlayerSpeaking(playerId, isSpeaking);
      }
    };

    socket.on('webrtc:peer-ready', onPeerReady);
    socket.on('webrtc:offer', onOffer);
    socket.on('webrtc:answer', onAnswer);
    socket.on('webrtc:ice-candidate', onIce);
    socket.on('webrtc:peer-left', onPeerLeft);
    socket.on('voice:peer-state', onVoicePeerState);

    return () => {
      socket.off('webrtc:peer-ready', onPeerReady);
      socket.off('webrtc:offer', onOffer);
      socket.off('webrtc:answer', onAnswer);
      socket.off('webrtc:ice-candidate', onIce);
      socket.off('webrtc:peer-left', onPeerLeft);
      socket.off('voice:peer-state', onVoicePeerState);
    };
  }, [active, cleanupPeer, createPeerConnection, negotiateWithPeer, roomCode, setPlayerSpeaking, socket]);

  // Connect to peers already in room when player list updates
  useEffect(() => {
    if (!socket?.id || !active || !roomCode) return;
    for (const p of players) {
      if (p.id !== selfPlayerId && p.socketId && !peersRef.current.has(p.socketId)) {
        if (socket.id < p.socketId) {
          void negotiateWithPeer(p.socketId, p.id);
        }
      }
    }
  }, [active, negotiateWithPeer, players, roomCode, selfPlayerId, socket]);

  // Full cleanup when leaving room
  useEffect(() => {
    if (active) return;
    for (const [sid] of peersRef.current) {
      cleanupPeer(sid);
    }
    pendingIceRef.current.clear();
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) track.stop();
      localStreamRef.current = null;
    }
    for (const an of analyzersRef.current.values()) {
      window.clearInterval(an.interval);
      void an.ctx.close().catch(() => {});
    }
    analyzersRef.current.clear();
    setIsConnected(false);
    setIsMuted(true);
    setSpeakingPlayerIds({});
  }, [active, cleanupPeer]);

  return {
    isConnected,
    isMuted,
    isDeafened,
    micError,
    speakingPlayerIds,
    toggleMute,
    toggleDeafen,
    enableVoice,
  };
}
