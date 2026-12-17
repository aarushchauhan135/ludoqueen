import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import type { RoomPlayer } from '@shared/types';

interface UseVoiceChatOptions {
  socket: Socket | null;
  roomCode: string | null;
  selfPlayerId: string;
  players: RoomPlayer[];
  active: boolean;
  relayInitiallyActive?: boolean;
}

export type VoiceConnectionStatus = 'mic-off' | 'connecting' | 'connected' | 'mic-denied';

export interface RemoteVoiceStream {
  socketId: string;
  playerId: string;
  stream: MediaStream;
}

export interface VoiceChatState {
  isConnected: boolean;
  isMuted: boolean;
  isDeafened: boolean;
  isRelayMode: boolean;
  status: VoiceConnectionStatus;
  statusLabel: string;
  micError: string | null;
  speakingPlayerIds: Record<string, boolean>;
  remoteStreams: RemoteVoiceStream[];
  toggleMute: () => Promise<void>;
  toggleDeafen: () => void;
  enableVoice: () => Promise<void>;
  unlockRemoteAudio: () => void;
}

const ICE_FALLBACK_TIMEOUT_MS = 4000;
const RELAY_TARGET_SAMPLE_RATE = 16000;
const RELAY_CHUNK_SAMPLES = 1280; // 80ms mono 16kHz frame
const RELAY_VAD_THRESHOLD = 0.004;
const RELAY_VAD_HANGOVER_CHUNKS = 5;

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

function getAudioContextClass(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  );
}

export function useVoiceChat({
  socket,
  roomCode,
  selfPlayerId,
  players,
  active,
  relayInitiallyActive = false,
}: UseVoiceChatOptions): VoiceChatState {
  const [isConnected, setIsConnected] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isDeafened, setIsDeafened] = useState(false);
  const [isRelayMode, setIsRelayMode] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [speakingPlayerIds, setSpeakingPlayerIds] = useState<Record<string, boolean>>({});
  const [remoteStreams, setRemoteStreams] = useState<RemoteVoiceStream[]>([]);
  const [hasAnyIceConnected, setHasAnyIceConnected] = useState(false);

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const peerPlayerIdsRef = useRef<Map<string, string>>(new Map());
  const peerIceConnectedRef = useRef<Map<string, boolean>>(new Map());
  const iceTimersRef = useRef<Map<string, number>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const remoteStreamsMapRef = useRef<Map<string, RemoteVoiceStream>>(new Map());

  const sharedAudioCtxRef = useRef<AudioContext | null>(null);
  const analyzersRef = useRef<
    Map<
      string,
      { source: MediaStreamAudioSourceNode; analyser: AnalyserNode; interval: number }
    >
  >(new Map());
  const relayCaptureRef = useRef<{
    source: MediaStreamAudioSourceNode;
    processor: ScriptProcessorNode;
    sink: GainNode;
  } | null>(null);
  const relayPlayTimeRef = useRef<Map<string, number>>(new Map());
  const relaySpeakTimersRef = useRef<Map<string, number>>(new Map());

  const playersRef = useRef(players);
  playersRef.current = players;
  const roomCodeRef = useRef(roomCode);
  roomCodeRef.current = roomCode;
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;
  const isDeafenedRef = useRef(isDeafened);
  isDeafenedRef.current = isDeafened;
  const isRelayModeRef = useRef(isRelayMode);
  isRelayModeRef.current = isRelayMode;
  const activeRef = useRef(active);
  activeRef.current = active;

  const ensureSharedAudioCtx = useCallback((): AudioContext | null => {
    const AudioCtx = getAudioContextClass();
    if (!AudioCtx) return null;
    if (!sharedAudioCtxRef.current || sharedAudioCtxRef.current.state === 'closed') {
      sharedAudioCtxRef.current = new AudioCtx();
    }
    const ctx = sharedAudioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return ctx;
  }, []);

  const unlockRemoteAudio = useCallback(() => {
    ensureSharedAudioCtx();
    if (typeof document === 'undefined') return;
    const els = document.querySelectorAll<HTMLAudioElement>('audio[data-voice-remote]');
    els.forEach((el) => {
      el.volume = 1;
      el.muted = isDeafenedRef.current || isRelayModeRef.current;
      if (!el.muted && el.srcObject) {
        void el.play().catch(() => {});
      }
    });
  }, [ensureSharedAudioCtx]);

  const setPlayerSpeaking = useCallback((playerId: string, speaking: boolean) => {
    setSpeakingPlayerIds((prev) => {
      if (Boolean(prev[playerId]) === speaking) return prev;
      return { ...prev, [playerId]: speaking };
    });
  }, []);

  const syncRemoteStreamsState = useCallback(() => {
    setRemoteStreams(Array.from(remoteStreamsMapRef.current.values()));
  }, []);

  const syncIceStatus = useCallback(() => {
    let anyConnected = false;
    for (const ok of peerIceConnectedRef.current.values()) {
      if (ok) {
        anyConnected = true;
        break;
      }
    }
    setHasAnyIceConnected(anyConnected);
    setIsConnected(anyConnected || isRelayModeRef.current);
  }, []);

  const stopRelayCapture = useCallback(() => {
    const cap = relayCaptureRef.current;
    if (!cap) return;
    relayCaptureRef.current = null;
    cap.processor.onaudioprocess = null;
    try {
      cap.source.disconnect();
      cap.processor.disconnect();
      cap.sink.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  }, []);

  const startRelayCapture = useCallback(
    (stream: MediaStream) => {
      if (!activeRef.current || !socket) return;
      if (relayCaptureRef.current) return;

      const ctx = ensureSharedAudioCtx();
      if (!ctx) return;

      try {
        const source = ctx.createMediaStreamSource(stream);
        const processor = ctx.createScriptProcessor(2048, 1, 1);
        const sink = ctx.createGain();
        sink.gain.value = 0;

        const srcRate = ctx.sampleRate || 48000;
        const ratio = srcRate / RELAY_TARGET_SAMPLE_RATE;
        let phase = 0;
        let pcmQueue: number[] = [];
        let hangover = 0;

        processor.onaudioprocess = (ev) => {
          if (!activeRef.current || !isRelayModeRef.current || !socket.connected) return;
          const track = stream.getAudioTracks()[0];
          if (!track || !track.enabled || isMutedRef.current) {
            pcmQueue = [];
            hangover = 0;
            return;
          }

          const input = ev.inputBuffer.getChannelData(0);
          while (phase < input.length) {
            const i0 = Math.floor(phase);
            const i1 = Math.min(i0 + 1, input.length - 1);
            const frac = phase - i0;
            const sample = input[i0] * (1 - frac) + input[i1] * frac;
            const clamped = Math.max(-1, Math.min(1, sample));
            pcmQueue.push(
              clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767)
            );
            phase += ratio;
          }
          phase -= input.length;

          while (pcmQueue.length >= RELAY_CHUNK_SAMPLES) {
            const chunk = pcmQueue.slice(0, RELAY_CHUNK_SAMPLES);
            pcmQueue = pcmQueue.slice(RELAY_CHUNK_SAMPLES);

            let sumSq = 0;
            for (let i = 0; i < chunk.length; i++) {
              const norm = chunk[i] / 32768;
              sumSq += norm * norm;
            }
            const rms = Math.sqrt(sumSq / chunk.length);
            if (rms >= RELAY_VAD_THRESHOLD) {
              hangover = RELAY_VAD_HANGOVER_CHUNKS;
            } else if (hangover > 0) {
              hangover -= 1;
            }

            if (hangover > 0) {
              const int16 = new Int16Array(chunk);
              socket.emit('voice_chunk', {
                roomCode: roomCodeRef.current,
                sampleRate: RELAY_TARGET_SAMPLE_RATE,
                pcm: int16.buffer,
              });
            }
          }
        };

        source.connect(processor);
        processor.connect(sink);
        sink.connect(ctx.destination);
        relayCaptureRef.current = { source, processor, sink };
      } catch {
        // Ignore capture graph failure
      }
    },
    [ensureSharedAudioCtx, socket]
  );

  const activateRelayFallback = useCallback(
    (notifyRoom = true) => {
      for (const timer of iceTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
      iceTimersRef.current.clear();

      if (!isRelayModeRef.current) {
        isRelayModeRef.current = true;
        setIsRelayMode(true);
      }
      setIsConnected(true);

      if (notifyRoom && socket?.connected) {
        socket.emit('voice:relay-enable');
      }
      if (localStreamRef.current) {
        startRelayCapture(localStreamRef.current);
      }
    },
    [socket, startRelayCapture]
  );

  const stopSpeakingDetector = useCallback(
    (playerId: string) => {
      const existing = analyzersRef.current.get(playerId);
      if (existing) {
        window.clearInterval(existing.interval);
        try {
          existing.source.disconnect();
          existing.analyser.disconnect();
        } catch {
          // Ignore
        }
        analyzersRef.current.delete(playerId);
      }
      setPlayerSpeaking(playerId, false);
    },
    [setPlayerSpeaking]
  );

  const startSpeakingDetector = useCallback(
    (playerId: string, stream: MediaStream, isSelf: boolean) => {
      stopSpeakingDetector(playerId);
      const ctx = ensureSharedAudioCtx();
      if (!ctx) return;

      try {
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
            if (!track || !track.enabled || isMutedRef.current) {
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

        analyzersRef.current.set(playerId, { source, analyser, interval });
      } catch {
        // AudioContext blocked or unsupported; remote voice:peer-state still drives UI
      }
    },
    [ensureSharedAudioCtx, setPlayerSpeaking, socket, stopSpeakingDetector]
  );

  const cleanupPeer = useCallback(
    (peerSocketId: string, explicitPlayerId?: string) => {
      const timer = iceTimersRef.current.get(peerSocketId);
      if (timer !== undefined) {
        window.clearTimeout(timer);
        iceTimersRef.current.delete(peerSocketId);
      }

      pendingIceRef.current.delete(peerSocketId);
      peerIceConnectedRef.current.delete(peerSocketId);

      const pc = peersRef.current.get(peerSocketId);
      if (pc) {
        pc.onicecandidate = null;
        pc.ontrack = null;
        pc.oniceconnectionstatechange = null;
        pc.onconnectionstatechange = null;
        pc.close();
        peersRef.current.delete(peerSocketId);
      }

      if (remoteStreamsMapRef.current.has(peerSocketId)) {
        remoteStreamsMapRef.current.delete(peerSocketId);
        syncRemoteStreamsState();
      }

      const peerPlayerId = explicitPlayerId ?? peerPlayerIdsRef.current.get(peerSocketId);
      peerPlayerIdsRef.current.delete(peerSocketId);
      if (peerPlayerId) {
        stopSpeakingDetector(peerPlayerId);
      }
      syncIceStatus();
    },
    [stopSpeakingDetector, syncIceStatus, syncRemoteStreamsState]
  );

  const createPeerConnection = useCallback(
    (targetSocketId: string, targetPlayerId: string, asInitiator: boolean): RTCPeerConnection | null => {
      const existing = peersRef.current.get(targetSocketId);
      if (existing) return existing;

      if (typeof RTCPeerConnection === 'undefined') {
        activateRelayFallback(true);
        return null;
      }

      let pc: RTCPeerConnection;
      try {
        pc = new RTCPeerConnection(RTC_CONFIG);
      } catch {
        activateRelayFallback(true);
        return null;
      }

      peerPlayerIdsRef.current.set(targetSocketId, targetPlayerId);
      peerIceConnectedRef.current.set(targetSocketId, false);

      // Only the deterministic offerer creates an initial audio transceiver.
      // Answerer receives the matching mid transceiver via setRemoteDescription(offer).
      if (asInitiator) {
        if (localStreamRef.current) {
          for (const track of localStreamRef.current.getAudioTracks()) {
            pc.addTrack(track, localStreamRef.current);
          }
        } else {
          pc.addTransceiver('audio', { direction: 'sendrecv' });
        }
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
        const stream = e.streams[0] || new MediaStream([e.track]);
        remoteStreamsMapRef.current.set(targetSocketId, {
          socketId: targetSocketId,
          playerId: targetPlayerId,
          stream,
        });
        syncRemoteStreamsState();
        startSpeakingDetector(targetPlayerId, stream, false);
        unlockRemoteAudio();
      };

      const checkIceState = () => {
        const connected =
          pc.iceConnectionState === 'connected' ||
          pc.iceConnectionState === 'completed' ||
          pc.connectionState === 'connected';
        peerIceConnectedRef.current.set(targetSocketId, connected);

        if (connected) {
          const timer = iceTimersRef.current.get(targetSocketId);
          if (timer !== undefined) {
            window.clearTimeout(timer);
            iceTimersRef.current.delete(targetSocketId);
          }
          syncIceStatus();
          return;
        }

        if (pc.iceConnectionState === 'failed' || pc.connectionState === 'failed') {
          activateRelayFallback(true);
          return;
        }

        syncIceStatus();
      };

      pc.oniceconnectionstatechange = checkIceState;
      pc.onconnectionstatechange = checkIceState;

      if (!isRelayModeRef.current) {
        const fallbackTimer = window.setTimeout(() => {
          iceTimersRef.current.delete(targetSocketId);
          const curPc = peersRef.current.get(targetSocketId);
          if (!curPc) return;
          const ok =
            curPc.iceConnectionState === 'connected' ||
            curPc.iceConnectionState === 'completed' ||
            curPc.connectionState === 'connected';
          if (!ok && !isRelayModeRef.current) {
            activateRelayFallback(true);
          }
        }, ICE_FALLBACK_TIMEOUT_MS);
        iceTimersRef.current.set(targetSocketId, fallbackTimer);
      }

      peersRef.current.set(targetSocketId, pc);
      return pc;
    },
    [activateRelayFallback, socket, startSpeakingDetector, syncIceStatus, syncRemoteStreamsState, unlockRemoteAudio]
  );

  const negotiateWithPeer = useCallback(
    async (targetSocketId: string, targetPlayerId: string, allowExisting = false) => {
      if (!socket?.id) return;
      // Strict deterministic initiator rule: only lexicographically smaller socket.id initiates offers
      if (!(socket.id < targetSocketId)) return;
      if (!allowExisting && peersRef.current.has(targetSocketId)) return;

      const pc = createPeerConnection(targetSocketId, targetPlayerId, true);
      if (!pc) return;
      if (pc.signalingState !== 'stable') return;

      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('webrtc:offer', {
          targetSocketId,
          sdp: pc.localDescription,
        });
      } catch {
        // Ignore transient signaling errors
      }
    },
    [createPeerConnection, socket]
  );

  const attachLocalTracksToPeers = useCallback(
    async (stream: MediaStream) => {
      const track = stream.getAudioTracks()[0];
      if (!track || !socket?.id) return;

      for (const [peerSocketId, pc] of peersRef.current.entries()) {
        const transceivers = pc.getTransceivers();
        const audioTrans =
          transceivers.find(
            (t) =>
              t.mid !== null &&
              (t.receiver.track?.kind === 'audio' || t.sender.track?.kind === 'audio')
          ) ??
          transceivers.find(
            (t) => t.receiver.track?.kind === 'audio' || t.sender.track?.kind === 'audio'
          ) ??
          transceivers[0];

        let needsRenegotiation = false;
        if (audioTrans) {
          await audioTrans.sender.replaceTrack(track);
          if (audioTrans.direction !== 'sendrecv') {
            audioTrans.direction = 'sendrecv';
            needsRenegotiation = true;
          } else if (audioTrans.currentDirection !== 'sendrecv') {
            needsRenegotiation = true;
          }
        } else {
          pc.addTrack(track, stream);
          needsRenegotiation = true;
        }

        if (needsRenegotiation) {
          const peerObj = playersRef.current.find((p) => p.socketId === peerSocketId);
          const peerPlayerId = peerObj?.id ?? peerPlayerIdsRef.current.get(peerSocketId);
          if (socket.id < peerSocketId && peerPlayerId) {
            await negotiateWithPeer(peerSocketId, peerPlayerId, true);
          } else {
            socket.emit('webrtc:renegotiate', { targetSocketId: peerSocketId });
          }
        }
      }
    },
    [negotiateWithPeer, socket]
  );

  const acquireMic = useCallback(async (): Promise<boolean> => {
    unlockRemoteAudio();
    setMicError(null);

    if (localStreamRef.current) return true;
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Voice chat requires HTTPS or localhost on mobile browsers.');
      return false;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
      } catch (constraintErr) {
        if (
          constraintErr instanceof DOMException &&
          constraintErr.name === 'OverconstrainedError'
        ) {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        } else {
          throw constraintErr;
        }
      }

      localStreamRef.current = stream;
      setMicError(null);
      startSpeakingDetector(selfPlayerId, stream, true);

      if (isRelayModeRef.current) {
        startRelayCapture(stream);
      }

      await attachLocalTracksToPeers(stream);
      socket?.emit('webrtc:ready');
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microphone access denied';
      setMicError(msg);
      return false;
    }
  }, [
    attachLocalTracksToPeers,
    selfPlayerId,
    socket,
    startRelayCapture,
    startSpeakingDetector,
    unlockRemoteAudio,
  ]);

  const enableVoice = useCallback(async () => {
    const ok = await acquireMic();
    if (ok && localStreamRef.current) {
      for (const t of localStreamRef.current.getAudioTracks()) {
        t.enabled = true;
      }
      isMutedRef.current = false;
      setIsMuted(false);
      if (isRelayModeRef.current) {
        startRelayCapture(localStreamRef.current);
      }
      socket?.emit('voice:state', { isMuted: false });
    }
  }, [acquireMic, socket, startRelayCapture]);

  const toggleMute = useCallback(async () => {
    unlockRemoteAudio();
    if (!localStreamRef.current) {
      await enableVoice();
      return;
    }
    const nextMuted = !isMuted;
    for (const track of localStreamRef.current.getAudioTracks()) {
      track.enabled = !nextMuted;
    }
    isMutedRef.current = nextMuted;
    setIsMuted(nextMuted);
    if (nextMuted) {
      setPlayerSpeaking(selfPlayerId, false);
    } else if (isRelayModeRef.current) {
      startRelayCapture(localStreamRef.current);
    }
    socket?.emit('voice:state', { isMuted: nextMuted, isSpeaking: false });
  }, [enableVoice, isMuted, selfPlayerId, setPlayerSpeaking, socket, startRelayCapture, unlockRemoteAudio]);

  const toggleDeafen = useCallback(() => {
    unlockRemoteAudio();
    const next = !isDeafened;
    isDeafenedRef.current = next;
    setIsDeafened(next);
    if (typeof document !== 'undefined') {
      document.querySelectorAll<HTMLAudioElement>('audio[data-voice-remote]').forEach((el) => {
        el.muted = next || isRelayModeRef.current;
        if (!el.muted && el.srcObject) {
          void el.play().catch(() => {});
        }
      });
    }
  }, [isDeafened, unlockRemoteAudio]);

  // Global tap unlock so iOS Safari and Android Chrome never silently block incoming remote audio
  useEffect(() => {
    if (!active) return;
    const onGesture = () => {
      unlockRemoteAudio();
    };
    window.addEventListener('pointerdown', onGesture, { passive: true, capture: true });
    window.addEventListener('touchstart', onGesture, { passive: true, capture: true });
    window.addEventListener('click', onGesture, { passive: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', onGesture, { capture: true });
      window.removeEventListener('touchstart', onGesture, { capture: true });
      window.removeEventListener('click', onGesture, { capture: true });
    };
  }, [active, unlockRemoteAudio]);

  // Sync relay mode flag from room state if joining a room already in relay fallback
  useEffect(() => {
    if (active && relayInitiallyActive && !isRelayModeRef.current) {
      activateRelayFallback(false);
    }
  }, [active, activateRelayFallback, relayInitiallyActive]);

  // Socket WebRTC signaling + Socket.io relay listeners
  useEffect(() => {
    if (!socket || !active || !roomCode) return;

    socket.emit('webrtc:ready');

    const flushPendingIce = async (fromSocketId: string, pc: RTCPeerConnection) => {
      const queued = pendingIceRef.current.get(fromSocketId);
      if (!queued || queued.length === 0) return;
      pendingIceRef.current.delete(fromSocketId);
      for (const candidate of queued) {
        try {
          if (candidate && candidate.candidate) {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          }
        } catch {
          // Ignore stale candidates
        }
      }
    };

    const onPeerReady = async ({ socketId, playerId }: { socketId: string; playerId: string }) => {
      if (!socket.id || socketId === socket.id) return;
      if (socket.id < socketId) {
        await negotiateWithPeer(socketId, playerId);
      }
    };

    const onRoomPeers = async ({
      peers,
      relayActive,
    }: {
      peers: Array<{ socketId: string; playerId: string }>;
      relayActive?: boolean;
    }) => {
      if (relayActive) {
        activateRelayFallback(false);
      }
      if (!socket.id) return;
      for (const peer of peers) {
        if (peer.socketId !== socket.id && socket.id < peer.socketId) {
          await negotiateWithPeer(peer.socketId, peer.playerId);
        }
      }
    };

    const onRenegotiate = async ({
      fromSocketId,
      fromPlayerId,
    }: {
      fromSocketId: string;
      fromPlayerId: string;
    }) => {
      if (!socket.id || !(socket.id < fromSocketId)) return;
      await negotiateWithPeer(fromSocketId, fromPlayerId, true);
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
      const pc = createPeerConnection(fromSocketId, fromPlayerId, false);
      if (!pc) return;
      try {
        if (pc.signalingState !== 'stable') {
          try {
            await pc.setLocalDescription({ type: 'rollback' });
          } catch {
            // Ignore rollback if unsupported
          }
        }
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await flushPendingIce(fromSocketId, pc);

        if (localStreamRef.current) {
          const track = localStreamRef.current.getAudioTracks()[0];
          if (track) {
            const audioTrans =
              pc
                .getTransceivers()
                .find(
                  (t) =>
                    t.receiver.track?.kind === 'audio' || t.sender.track?.kind === 'audio'
                ) ?? pc.getTransceivers()[0];
            if (audioTrans) {
              await audioTrans.sender.replaceTrack(track);
              audioTrans.direction = 'sendrecv';
            } else {
              pc.addTrack(track, localStreamRef.current);
            }
          }
        }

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
      if (!candidate || !candidate.candidate) return;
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

    const onRelayEnabled = () => {
      activateRelayFallback(false);
    };

    const onVoiceChunk = ({
      senderId,
      sampleRate,
      pcm,
    }: {
      senderId: string;
      sampleRate?: number;
      pcm: ArrayBuffer | Uint8Array;
    }) => {
      if (!senderId || senderId === selfPlayerId || !pcm) return;

      if (!isRelayModeRef.current) {
        activateRelayFallback(false);
      }

      // Visual speaking pulse for relay audio
      setPlayerSpeaking(senderId, true);
      const prevTimer = relaySpeakTimersRef.current.get(senderId);
      if (prevTimer !== undefined) window.clearTimeout(prevTimer);
      relaySpeakTimersRef.current.set(
        senderId,
        window.setTimeout(() => {
          relaySpeakTimersRef.current.delete(senderId);
          setPlayerSpeaking(senderId, false);
        }, 280)
      );

      if (isDeafenedRef.current) return;

      const ctx = ensureSharedAudioCtx();
      if (!ctx) return;

      let int16: Int16Array;
      if (pcm instanceof ArrayBuffer) {
        int16 = new Int16Array(pcm);
      } else if (ArrayBuffer.isView(pcm)) {
        const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
        if (bytes.byteOffset % 2 === 0) {
          int16 = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
        } else {
          int16 = new Int16Array(bytes.slice().buffer);
        }
      } else {
        return;
      }

      if (int16.length === 0) return;
      const sr =
        typeof sampleRate === 'number' && sampleRate >= 8000 && sampleRate <= 48000
          ? sampleRate
          : RELAY_TARGET_SAMPLE_RATE;

      const float32 = new Float32Array(int16.length);
      for (let i = 0; i < int16.length; i++) {
        float32[i] = int16[i] / 32768;
      }

      try {
        const buf = ctx.createBuffer(1, float32.length, sr);
        buf.copyToChannel(float32, 0);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);

        const now = ctx.currentTime;
        const scheduled = relayPlayTimeRef.current.get(senderId) ?? 0;
        let startAt = scheduled;
        if (scheduled < now + 0.015 || scheduled > now + 0.35) {
          startAt = now + 0.04;
        }
        src.start(startAt);
        relayPlayTimeRef.current.set(senderId, startAt + buf.duration);
      } catch {
        // Ignore playback schedule errors
      }
    };

    socket.on('webrtc:peer-ready', onPeerReady);
    socket.on('webrtc:room-peers', onRoomPeers);
    socket.on('webrtc:renegotiate', onRenegotiate);
    socket.on('webrtc:offer', onOffer);
    socket.on('webrtc:answer', onAnswer);
    socket.on('webrtc:ice-candidate', onIce);
    socket.on('webrtc:peer-left', onPeerLeft);
    socket.on('voice:peer-state', onVoicePeerState);
    socket.on('voice:relay-enabled', onRelayEnabled);
    socket.on('voice_chunk', onVoiceChunk);

    return () => {
      socket.off('webrtc:peer-ready', onPeerReady);
      socket.off('webrtc:room-peers', onRoomPeers);
      socket.off('webrtc:renegotiate', onRenegotiate);
      socket.off('webrtc:offer', onOffer);
      socket.off('webrtc:answer', onAnswer);
      socket.off('webrtc:ice-candidate', onIce);
      socket.off('webrtc:peer-left', onPeerLeft);
      socket.off('voice:peer-state', onVoicePeerState);
      socket.off('voice:relay-enabled', onRelayEnabled);
      socket.off('voice_chunk', onVoiceChunk);
    };
  }, [
    active,
    activateRelayFallback,
    cleanupPeer,
    createPeerConnection,
    ensureSharedAudioCtx,
    negotiateWithPeer,
    roomCode,
    selfPlayerId,
    setPlayerSpeaking,
    socket,
  ]);

  // Connect to peers already in room & prune stale peer socketIds when players list updates
  useEffect(() => {
    if (!socket?.id || !active || !roomCode) return;

    const activePeerSocketIds = new Set(
      players.filter((p) => p.id !== selfPlayerId && p.connected && p.socketId).map((p) => p.socketId)
    );

    for (const existingSid of Array.from(peersRef.current.keys())) {
      if (!activePeerSocketIds.has(existingSid)) {
        cleanupPeer(existingSid);
      }
    }

    for (const p of players) {
      if (p.id !== selfPlayerId && p.connected && p.socketId && !peersRef.current.has(p.socketId)) {
        if (socket.id < p.socketId) {
          void negotiateWithPeer(p.socketId, p.id);
        }
      }
    }
  }, [active, cleanupPeer, negotiateWithPeer, players, roomCode, selfPlayerId, socket]);

  // Full cleanup when leaving room
  useEffect(() => {
    if (active) return;

    stopRelayCapture();
    for (const timer of iceTimersRef.current.values()) {
      window.clearTimeout(timer);
    }
    iceTimersRef.current.clear();

    for (const timer of relaySpeakTimersRef.current.values()) {
      window.clearTimeout(timer);
    }
    relaySpeakTimersRef.current.clear();
    relayPlayTimeRef.current.clear();

    for (const sid of Array.from(peersRef.current.keys())) {
      cleanupPeer(sid);
    }
    pendingIceRef.current.clear();
    remoteStreamsMapRef.current.clear();
    syncRemoteStreamsState();

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) track.stop();
      localStreamRef.current = null;
    }

    for (const pid of Array.from(analyzersRef.current.keys())) {
      stopSpeakingDetector(pid);
    }

    if (sharedAudioCtxRef.current) {
      void sharedAudioCtxRef.current.close().catch(() => {});
      sharedAudioCtxRef.current = null;
    }

    isRelayModeRef.current = false;
    isMutedRef.current = true;
    setIsRelayMode(false);
    setHasAnyIceConnected(false);
    setIsConnected(false);
    setIsMuted(true);
    setMicError(null);
    setSpeakingPlayerIds({});
  }, [active, cleanupPeer, stopRelayCapture, stopSpeakingDetector, syncRemoteStreamsState]);

  const otherPlayersCount = players.filter((p) => p.id !== selfPlayerId).length;
  let status: VoiceConnectionStatus = 'mic-off';
  let statusLabel = 'Mic Off';
  if (micError) {
    status = 'mic-denied';
    statusLabel = 'Mic Denied';
  } else if (!isMuted) {
    if (otherPlayersCount === 0 || isRelayMode || hasAnyIceConnected) {
      status = 'connected';
      statusLabel = 'Voice Connected';
    } else {
      status = 'connecting';
      statusLabel = 'Connecting...';
    }
  }

  return {
    isConnected: isConnected || hasAnyIceConnected || isRelayMode,
    isMuted,
    isDeafened,
    isRelayMode,
    status,
    statusLabel,
    micError,
    speakingPlayerIds,
    remoteStreams,
    toggleMute,
    toggleDeafen,
    enableVoice,
    unlockRemoteAudio,
  };
}
