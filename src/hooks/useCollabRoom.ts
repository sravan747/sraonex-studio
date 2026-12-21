import { useCallback, useEffect, useRef, useState } from 'react';
import type { PrevisProject } from '../types/previs';
import type {
  RoomChatMessage,
  RoomJoinedPayload,
  RoomPeer,
  RoomRole,
  WebRtcSignalType,
} from '../types/collab';

const NAME_STORAGE_KEY = 'sraonex_collab_name_v1';
const HOST_TOKEN_PREFIX = 'sraonex_room_host_';

function buildRtcConfig(): RTCConfiguration {
  const iceServers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];
  const turnUrl = (import.meta.env.VITE_TURN_URL as string | undefined)?.trim();
  if (turnUrl) {
    const turnUser = (import.meta.env.VITE_TURN_USERNAME as string | undefined)?.trim();
    const turnPass = (import.meta.env.VITE_TURN_CREDENTIAL as string | undefined)?.trim();
    iceServers.push({
      urls: turnUrl,
      ...(turnUser ? { username: turnUser } : {}),
      ...(turnPass ? { credential: turnPass } : {}),
    });
  }
  return { iceServers };
}

const RTC_CONFIG: RTCConfiguration = buildRtcConfig();

function getCollabWsUrl(): string {
  const custom = (import.meta.env.VITE_COLLAB_WS_URL as string | undefined)?.trim();
  if (custom) return custom;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/room`;
}

function loadSavedName(): string {
  try {
    return localStorage.getItem(NAME_STORAGE_KEY)?.slice(0, 24) || 'Director';
  } catch {
    return 'Director';
  }
}

function saveDisplayName(name: string) {
  try {
    localStorage.setItem(NAME_STORAGE_KEY, name.slice(0, 24));
  } catch {
    // ignore storage failures
  }
}

function saveHostToken(roomId: string, token: string) {
  try {
    sessionStorage.setItem(`${HOST_TOKEN_PREFIX}${roomId}`, token);
  } catch {
    // ignore
  }
}

function getHostToken(roomId: string): string | undefined {
  try {
    return sessionStorage.getItem(`${HOST_TOKEN_PREFIX}${roomId}`) || undefined;
  } catch {
    return undefined;
  }
}

export interface RemoteStreamEntry {
  peerId: string;
  stream: MediaStream;
}

interface UseCollabRoomOptions {
  isOnline: boolean;
  onRemoteScene: (project: PrevisProject, currentTime: number, activeCameraId: string | null) => void;
  onRemoteCamera: (activeCameraId: string | null, currentTime: number) => void;
  onNotice: (msg: string) => void;
}

export function useCollabRoom({
  isOnline,
  onRemoteScene,
  onRemoteCamera,
  onNotice,
}: UseCollabRoomOptions) {
  const [displayName, setDisplayNameState] = useState<string>(() => loadSavedName());
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [roomId, setRoomId] = useState<string | null>(null);
  const [selfId, setSelfId] = useState<string | null>(null);
  const [role, setRole] = useState<RoomRole>('viewer');
  const [locked, setLocked] = useState(false);
  const [hasPasscode, setHasPasscode] = useState(false);
  const [peers, setPeers] = useState<RoomPeer[]>([]);
  const [chat, setChat] = useState<RoomChatMessage[]>([]);
  const [pendingInviteRoomId, setPendingInviteRoomId] = useState<string | null>(null);

  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<RemoteStreamEntry[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const selfIdRef = useRef<string | null>(null);
  const roomIdRef = useRef<string | null>(null);
  const roleRef = useRef<RoomRole>('viewer');
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const makingOfferRef = useRef<Map<string, boolean>>(new Map());
  const syncTimerRef = useRef<number | null>(null);
  const pendingSyncRef = useRef<{
    project: PrevisProject;
    currentTime: number;
    activeCameraId: string | null;
  } | null>(null);
  const onRemoteSceneRef = useRef(onRemoteScene);
  onRemoteSceneRef.current = onRemoteScene;
  const onRemoteCameraRef = useRef(onRemoteCamera);
  onRemoteCameraRef.current = onRemoteCamera;
  const onNoticeRef = useRef(onNotice);
  onNoticeRef.current = onNotice;
  const micOnRef = useRef(micOn);
  micOnRef.current = micOn;
  const camOnRef = useRef(camOn);
  camOnRef.current = camOn;

  // Detect invite code from ?room=CODE
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('room');
      if (code) {
        const cleaned = code.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 12);
        if (cleaned.length >= 4) setPendingInviteRoomId(cleaned);
      }
    } catch {
      // ignore
    }
  }, []);

  const setDisplayName = useCallback((name: string) => {
    const trimmed = name.slice(0, 24);
    setDisplayNameState(trimmed);
    saveDisplayName(trimmed);
  }, []);

  const sendRaw = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const closeAllMedia = useCallback(() => {
    peerConnsRef.current.forEach((pc) => {
      try {
        pc.close();
      } catch {
        // ignore
      }
    });
    peerConnsRef.current.clear();
    makingOfferRef.current.clear();
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    setLocalStream(null);
    setRemoteStreams([]);
    setMicOn(false);
    setCamOn(false);
  }, []);

  const resetRoomState = useCallback(() => {
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    pendingSyncRef.current = null;
    closeAllMedia();
    selfIdRef.current = null;
    roomIdRef.current = null;
    roleRef.current = 'viewer';
    setRoomId(null);
    setSelfId(null);
    setRole('viewer');
    setLocked(false);
    setHasPasscode(false);
    setPeers([]);
    setChat([]);
    setStatus('idle');
    setMediaError(null);
  }, [closeAllMedia]);

  const ensurePeerConnection = useCallback(
    (peerId: string): RTCPeerConnection => {
      const existing = peerConnsRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);

      // Attach any existing local audio/video tracks
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendRaw({
            type: 'webrtc:signal',
            targetPeerId: peerId,
            signalType: 'ice',
            data: ev.candidate,
          });
        }
      };

      pc.ontrack = (ev) => {
        const incomingStream = ev.streams[0];
        if (!incomingStream) return;
        setRemoteStreams((prev) => {
          const exists = prev.find((entry) => entry.peerId === peerId);
          if (exists) {
            return prev.map((entry) =>
              entry.peerId === peerId ? { peerId, stream: incomingStream } : entry
            );
          }
          return [...prev, { peerId, stream: incomingStream }];
        });
      };

      pc.onnegotiationneeded = async () => {
        try {
          makingOfferRef.current.set(peerId, true);
          await pc.setLocalDescription();
          if (pc.localDescription) {
            sendRaw({
              type: 'webrtc:signal',
              targetPeerId: peerId,
              signalType: 'offer',
              data: pc.localDescription,
            });
          }
        } catch {
          // ignore transient negotiation errors
        } finally {
          makingOfferRef.current.set(peerId, false);
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          setRemoteStreams((prev) => prev.filter((e) => e.peerId !== peerId));
        }
      };

      peerConnsRef.current.set(peerId, pc);
      return pc;
    },
    [sendRaw]
  );

  const handleWebRtcSignal = useCallback(
    async (fromPeerId: string, signalType: WebRtcSignalType, data: unknown) => {
      const pc = ensurePeerConnection(fromPeerId);
      const myId = selfIdRef.current || '';
      const polite = myId < fromPeerId;

      try {
        if (signalType === 'offer' || signalType === 'answer') {
          const desc = new RTCSessionDescription(data as RTCSessionDescriptionInit);
          const offerCollision =
            desc.type === 'offer' &&
            (Boolean(makingOfferRef.current.get(fromPeerId)) || pc.signalingState !== 'stable');
          if (offerCollision && !polite) return;
          await pc.setRemoteDescription(desc);
          if (desc.type === 'offer') {
            await pc.setLocalDescription();
            if (pc.localDescription) {
              sendRaw({
                type: 'webrtc:signal',
                targetPeerId: fromPeerId,
                signalType: 'answer',
                data: pc.localDescription,
              });
            }
          }
        } else if (signalType === 'ice' && data) {
          await pc.addIceCandidate(new RTCIceCandidate(data as RTCIceCandidateInit));
        }
      } catch {
        // ignore stale ICE or offer race
      }
    },
    [ensurePeerConnection, sendRaw]
  );

  const syncLocalTracksToPeers = useCallback(
    (stream: MediaStream) => {
      const tracks = stream.getTracks();
      peerConnsRef.current.forEach((pc) => {
        const senders = pc.getSenders();
        for (const track of tracks) {
          const existing = senders.find((s) => s.track?.kind === track.kind);
          if (existing) {
            existing.replaceTrack(track).catch(() => {});
          } else {
            pc.addTrack(track, stream);
          }
        }
      });
    },
    []
  );

  const renegotiateWithPeers = useCallback(
    (peerList: RoomPeer[]) => {
      const myId = selfIdRef.current;
      for (const p of peerList) {
        if (p.id === myId) continue;
        ensurePeerConnection(p.id);
      }
      // Clean up departed peers
      const activeIds = new Set(peerList.map((p) => p.id));
      for (const [id, pc] of peerConnsRef.current.entries()) {
        if (!activeIds.has(id)) {
          pc.close();
          peerConnsRef.current.delete(id);
          makingOfferRef.current.delete(id);
          setRemoteStreams((prev) => prev.filter((e) => e.peerId !== id));
        }
      }
    },
    [ensurePeerConnection]
  );

  const connectAndSend = useCallback(
    (initialMsg: Record<string, unknown>) => {
      if (!isOnline) {
        setErrorMsg('You are offline. Rooms require an internet connection.');
        setStatus('error');
        return;
      }

      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }

      setStatus('connecting');
      setErrorMsg(null);

      let ws: WebSocket;
      try {
        ws = new WebSocket(getCollabWsUrl());
      } catch {
        setErrorMsg('Could not open a secure WebSocket connection.');
        setStatus('error');
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify(initialMsg));
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'room:joined': {
            const p = msg as unknown as RoomJoinedPayload;
            selfIdRef.current = p.selfId;
            roomIdRef.current = p.roomId;
            roleRef.current = p.role;
            if (p.hostToken) saveHostToken(p.roomId, p.hostToken);
            setRoomId(p.roomId);
            setSelfId(p.selfId);
            setRole(p.role);
            setLocked(p.locked);
            setHasPasscode(p.hasPasscode);
            setPeers(p.peers);
            setChat(p.chat);
            setStatus('connected');
            setErrorMsg(null);

            // Update URL cleanly without reloading so user can also copy from address bar
            try {
              const url = new URL(window.location.href);
              url.searchParams.set('room', p.roomId);
              window.history.replaceState({}, '', url.toString());
            } catch {
              // ignore
            }

            if (p.role !== 'host') {
              onRemoteSceneRef.current(p.project, p.currentTime, p.activeCameraId);
            }
            renegotiateWithPeers(p.peers);
            onNoticeRef.current(`Connected to room ${p.roomId}`);
            break;
          }
          case 'room:state': {
            const nextPeers = Array.isArray(msg.peers) ? (msg.peers as RoomPeer[]) : [];
            setLocked(Boolean(msg.locked));
            setHasPasscode(Boolean(msg.hasPasscode));
            setPeers(nextPeers);
            const me = nextPeers.find((x) => x.id === selfIdRef.current);
            if (me) {
              roleRef.current = me.role;
              setRole(me.role);
            }
            renegotiateWithPeers(nextPeers);
            break;
          }
          case 'room:error': {
            const text = typeof msg.message === 'string' ? msg.message : 'Room error.';
            setErrorMsg(text);
            if (!roomIdRef.current) setStatus('error');
            onNoticeRef.current(text);
            break;
          }
          case 'room:kicked': {
            const reason = typeof msg.reason === 'string' ? msg.reason : 'Removed from room.';
            onNoticeRef.current(reason);
            resetRoomState();
            setErrorMsg(reason);
            break;
          }
          case 'scene:remote': {
            if (msg.project && typeof msg.project === 'object') {
              onRemoteSceneRef.current(
                msg.project as PrevisProject,
                typeof msg.currentTime === 'number' ? msg.currentTime : 0,
                typeof msg.activeCameraId === 'string' ? msg.activeCameraId : null
              );
            }
            break;
          }
          case 'scene:camera': {
            onRemoteCameraRef.current(
              typeof msg.activeCameraId === 'string' ? msg.activeCameraId : null,
              typeof msg.currentTime === 'number' ? msg.currentTime : 0
            );
            break;
          }
          case 'chat:message': {
            if (msg.message && typeof msg.message === 'object') {
              const incoming = msg.message as RoomChatMessage;
              setChat((prev) => {
                if (prev.some((m) => m.id === incoming.id)) return prev;
                return [...prev.slice(-79), incoming];
              });
            }
            break;
          }
          case 'edit:requested': {
            const peerName = typeof msg.peerName === 'string' ? msg.peerName : 'A viewer';
            onNoticeRef.current(`${peerName} requested edit access`);
            break;
          }
          case 'edit:updated': {
            if (msg.selfRole === 'host' || msg.selfRole === 'editor' || msg.selfRole === 'viewer') {
              roleRef.current = msg.selfRole;
              setRole(msg.selfRole);
            }
            if (typeof msg.message === 'string') {
              onNoticeRef.current(msg.message);
            }
            break;
          }
          case 'media:updated': {
            const peerId = String(msg.peerId || '');
            setPeers((prev) =>
              prev.map((p) =>
                p.id === peerId
                  ? { ...p, micOn: Boolean(msg.micOn), camOn: Boolean(msg.camOn) }
                  : p
              )
            );
            break;
          }
          case 'webrtc:signal': {
            const fromPeerId = String(msg.fromPeerId || '');
            const sigType = msg.signalType as WebRtcSignalType;
            if (fromPeerId && (sigType === 'offer' || sigType === 'answer' || sigType === 'ice')) {
              void handleWebRtcSignal(fromPeerId, sigType, msg.data);
            }
            break;
          }
          default:
            break;
        }
      };

      ws.onerror = () => {
        if (!roomIdRef.current) {
          setErrorMsg(
            'Cannot reach the live room server on this host. Publish with the full Node server (e.g. AI Studio / Render / Railway) or set VITE_COLLAB_WS_URL. Solo offline mode still works.'
          );
          setStatus('error');
        }
      };

      ws.onclose = () => {
        wsRef.current = null;
        if (roomIdRef.current) {
          onNoticeRef.current('Disconnected from room.');
          resetRoomState();
        }
      };
    },
    [isOnline, handleWebRtcSignal, renegotiateWithPeers, resetRoomState]
  );

  // Application-level keepalive ping so cloud proxies never drop idle rooms
  useEffect(() => {
    if (status !== 'connected') return;
    const timer = window.setInterval(() => {
      sendRaw({ type: 'ping' });
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [status, sendRaw]);

  // Disconnect cleanly if browser drops offline
  useEffect(() => {
    if (!isOnline && wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
      resetRoomState();
      onNoticeRef.current('Went offline — switched to solo offline mode');
    }
  }, [isOnline, resetRoomState]);

  useEffect(() => {
    return () => {
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
      }
      closeAllMedia();
    };
  }, [closeAllMedia]);

  const createRoom = useCallback(
    (
      project: PrevisProject,
      currentTime: number,
      activeCameraId: string | null,
      passcode: string,
      customName?: string
    ) => {
      const cleanName = (customName ?? displayName).trim().slice(0, 24) || 'Director';
      setDisplayName(cleanName);
      connectAndSend({
        type: 'room:create',
        name: cleanName,
        passcode: passcode.trim(),
        project,
        currentTime,
        activeCameraId,
      });
    },
    [displayName, setDisplayName, connectAndSend]
  );

  const joinRoom = useCallback(
    (targetRoomId: string, passcode: string, customName?: string) => {
      const cleanId = targetRoomId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 12);
      if (cleanId.length < 4) {
        setErrorMsg('Enter a valid room code.');
        return;
      }
      const cleanName = (customName ?? displayName).trim().slice(0, 24) || 'Guest';
      setDisplayName(cleanName);
      connectAndSend({
        type: 'room:join',
        roomId: cleanId,
        name: cleanName,
        passcode: passcode.trim(),
        hostToken: getHostToken(cleanId),
      });
    },
    [displayName, setDisplayName, connectAndSend]
  );

  const leaveRoom = useCallback(() => {
    sendRaw({ type: 'room:leave' });
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
    resetRoomState();
    onNoticeRef.current('Left room — solo mode active');
  }, [sendRaw, resetRoomState]);

  const broadcastScene = useCallback(
    (project: PrevisProject, currentTime: number, activeCameraId: string | null) => {
      if (!roomIdRef.current || roleRef.current === 'viewer') return;
      pendingSyncRef.current = { project, currentTime, activeCameraId };
      if (syncTimerRef.current !== null) return;
      syncTimerRef.current = window.setTimeout(() => {
        syncTimerRef.current = null;
        const payload = pendingSyncRef.current;
        pendingSyncRef.current = null;
        if (payload && roomIdRef.current && roleRef.current !== 'viewer') {
          sendRaw({
            type: 'scene:sync',
            project: payload.project,
            currentTime: payload.currentTime,
            activeCameraId: payload.activeCameraId,
          });
        }
      }, 120);
    },
    [sendRaw]
  );

  const requestEditAccess = useCallback(() => {
    sendRaw({ type: 'edit:request' });
  }, [sendRaw]);

  const respondEditRequest = useCallback(
    (targetPeerId: string, approve: boolean) => {
      sendRaw({ type: 'edit:respond', targetPeerId, approve });
    },
    [sendRaw]
  );

  const revokeEditAccess = useCallback(
    (targetPeerId: string) => {
      sendRaw({ type: 'edit:revoke', targetPeerId });
    },
    [sendRaw]
  );

  const toggleRoomLock = useCallback(() => {
    sendRaw({ type: 'room:lock', locked: !locked });
  }, [sendRaw, locked]);

  const kickPeer = useCallback(
    (targetPeerId: string) => {
      sendRaw({ type: 'peer:kick', targetPeerId });
    },
    [sendRaw]
  );

  const sendChatMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      sendRaw({ type: 'chat:send', text: trimmed });
    },
    [sendRaw]
  );

  const toggleMic = useCallback(async () => {
    setMediaError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError('Microphone is not supported in this browser or context (HTTPS required).');
      return;
    }

    if (micOnRef.current) {
      localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = false));
      setMicOn(false);
      sendRaw({ type: 'media:state', micOn: false, camOn: camOnRef.current });
      return;
    }

    try {
      let stream = localStreamRef.current;
      const existingAudio = stream?.getAudioTracks() ?? [];
      if (existingAudio.length > 0) {
        existingAudio.forEach((t) => (t.enabled = true));
      } else {
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!stream) {
          stream = audioStream;
          localStreamRef.current = stream;
        } else {
          audioStream.getAudioTracks().forEach((t) => stream!.addTrack(t));
        }
        setLocalStream(new MediaStream(stream.getTracks()));
        syncLocalTracksToPeers(stream);
      }
      setMicOn(true);
      sendRaw({ type: 'media:state', micOn: true, camOn: camOnRef.current });
    } catch {
      setMediaError('Microphone access denied. Allow mic permission in browser settings.');
    }
  }, [sendRaw, syncLocalTracksToPeers]);

  const toggleCam = useCallback(async () => {
    setMediaError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError('Camera is not supported in this browser or context (HTTPS required).');
      return;
    }

    if (camOnRef.current) {
      localStreamRef.current?.getVideoTracks().forEach((t) => {
        t.enabled = false;
      });
      setCamOn(false);
      sendRaw({ type: 'media:state', micOn: micOnRef.current, camOn: false });
      return;
    }

    try {
      let stream = localStreamRef.current;
      const existingVideo = stream?.getVideoTracks() ?? [];
      if (existingVideo.length > 0 && existingVideo[0].readyState === 'live') {
        existingVideo.forEach((t) => (t.enabled = true));
      } else {
        const videoStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: 'user' },
        });
        if (!stream) {
          stream = videoStream;
          localStreamRef.current = stream;
        } else {
          videoStream.getVideoTracks().forEach((t) => stream!.addTrack(t));
        }
        setLocalStream(new MediaStream(stream.getTracks()));
        syncLocalTracksToPeers(stream);
      }
      setCamOn(true);
      sendRaw({ type: 'media:state', micOn: micOnRef.current, camOn: true });
    } catch {
      setMediaError('Camera access denied. Allow camera permission in browser settings.');
    }
  }, [sendRaw, syncLocalTracksToPeers]);

  const inRoom = status === 'connected' && roomId !== null;
  const canEdit = !inRoom || role === 'host' || role === 'editor';
  const selfPeer = peers.find((p) => p.id === selfId) ?? null;
  const editRequests = peers.filter((p) => p.role === 'viewer' && p.editRequested);

  const inviteUrl = roomId
    ? (() => {
        try {
          const url = new URL(window.location.href);
          url.searchParams.set('room', roomId);
          return url.toString();
        } catch {
          return `?room=${roomId}`;
        }
      })()
    : '';

  return {
    displayName,
    setDisplayName,
    status,
    errorMsg,
    mediaError,
    inRoom,
    roomId,
    selfId,
    selfPeer,
    role,
    canEdit,
    locked,
    hasPasscode,
    peers,
    editRequests,
    chat,
    inviteUrl,
    pendingInviteRoomId,
    micOn,
    camOn,
    localStream,
    remoteStreams,
    createRoom,
    joinRoom,
    leaveRoom,
    broadcastScene,
    requestEditAccess,
    respondEditRequest,
    revokeEditAccess,
    toggleRoomLock,
    kickPeer,
    sendChatMessage,
    toggleMic,
    toggleCam,
  };
}
