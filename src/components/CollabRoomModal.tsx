import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Hand,
  Lock,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  Shield,
  Unlock,
  UserMinus,
  Users,
  Video,
  VideoOff,
  WifiOff,
  X,
} from 'lucide-react';
import type { RoomChatMessage, RoomPeer, RoomRole } from '../types/collab';
import type { RemoteStreamEntry } from '../hooks/useCollabRoom';

interface CollabRoomModalProps {
  isOnline: boolean;
  displayName: string;
  onChangeDisplayName: (name: string) => void;
  status: 'idle' | 'connecting' | 'connected' | 'error';
  errorMsg: string | null;
  pendingInviteRoomId: string | null;
  onCreateRoom: (passcode: string) => void;
  onJoinRoom: (roomId: string, passcode: string) => void;
  onClose: () => void;
}

export const CollabRoomModal: React.FC<CollabRoomModalProps> = ({
  isOnline,
  displayName,
  onChangeDisplayName,
  status,
  errorMsg,
  pendingInviteRoomId,
  onCreateRoom,
  onJoinRoom,
  onClose,
}) => {
  const [tab, setTab] = useState<'create' | 'join'>(pendingInviteRoomId ? 'join' : 'create');
  const [roomCode, setRoomCode] = useState(pendingInviteRoomId || '');
  const [passcode, setPasscode] = useState('');

  useEffect(() => {
    if (pendingInviteRoomId) {
      setTab('join');
      setRoomCode(pendingInviteRoomId);
    }
  }, [pendingInviteRoomId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline || status === 'connecting') return;
    if (tab === 'create') {
      onCreateRoom(passcode);
    } else {
      onJoinRoom(roomCode, passcode);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="st-modal w-full max-w-md rounded-2xl border overflow-hidden text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--st-border)]">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#C85A17] dark:text-[#E07A2E]" />
            <div>
              <h2 className="text-sm font-semibold">Live Studio Room</h2>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                Free online watch, edit requests, chat, voice &amp; video
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="st-tile rounded-lg p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            aria-label="Close room dialog"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {!isOnline && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 flex items-start gap-2 text-[11px] text-amber-700 dark:text-amber-300">
              <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                You are offline. Solo blocking, cameras, keyframes, and exports work fully without internet. Reconnect to start or join a live room with friends.
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5 st-well p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setTab('create')}
              className={`rounded-lg py-1.5 text-[11px] font-medium cursor-pointer ${
                tab === 'create' ? 'st-pill-active font-semibold' : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              Create Room
            </button>
            <button
              type="button"
              onClick={() => setTab('join')}
              className={`rounded-lg py-1.5 text-[11px] font-medium cursor-pointer ${
                tab === 'join' ? 'st-pill-active font-semibold' : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              Join Room
            </button>
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              Your Display Name
            </label>
            <input
              type="text"
              maxLength={24}
              value={displayName}
              onChange={(e) => onChangeDisplayName(e.target.value)}
              placeholder="Director, DP, Friend..."
              className="st-well w-full rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#E07A2E]"
            />
          </div>

          {tab === 'join' && (
            <div className="space-y-1">
              <label className="block text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                Room Code
              </label>
              <input
                type="text"
                maxLength={12}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="e.g. SRX4K9M2"
                className="st-well w-full rounded-lg px-3 py-2 text-xs font-mono-tabular tracking-wider uppercase focus:outline-none focus:border-[#E07A2E]"
                required
              />
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              {tab === 'create' ? 'Optional Passcode (leave blank for link-only)' : 'Passcode (if room requires one)'}
            </label>
            <input
              type="password"
              maxLength={32}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Optional"
              className="st-well w-full rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#E07A2E]"
            />
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-2.5 text-[11px] text-red-600 dark:text-red-400">
              {errorMsg}
            </div>
          )}

          <div className="st-well rounded-xl p-2.5 flex items-start gap-2 text-[10px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
            <Shield className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
            <span>
              Friends join as View Only and must request edit permission. Voice &amp; video connect peer-to-peer with encryption; room data is kept in memory only while active.
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="st-tile rounded-lg px-3.5 py-1.5 text-[11px] font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isOnline || status === 'connecting' || (tab === 'join' && roomCode.trim().length < 4)}
              className="st-pill-active rounded-lg px-4 py-1.5 text-[11px] font-semibold disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              {status === 'connecting'
                ? 'Connecting...'
                : tab === 'create'
                ? 'Start Live Room'
                : 'Join Room'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface CollabRoomDockProps {
  roomId: string;
  inviteUrl: string;
  selfId: string | null;
  role: RoomRole;
  locked: boolean;
  hasPasscode: boolean;
  peers: RoomPeer[];
  editRequests: RoomPeer[];
  chat: RoomChatMessage[];
  micOn: boolean;
  camOn: boolean;
  mediaError: string | null;
  localStream: MediaStream | null;
  remoteStreams: RemoteStreamEntry[];
  onToggleMic: () => void;
  onToggleCam: () => void;
  onRequestEdit: () => void;
  onRespondEdit: (peerId: string, approve: boolean) => void;
  onRevokeEdit: (peerId: string) => void;
  onToggleLock: () => void;
  onKickPeer: (peerId: string) => void;
  onSendChat: (text: string) => void;
  onLeave: () => void;
  onCloseDock: () => void;
}

const MediaVideoTile: React.FC<{
  stream: MediaStream;
  label: string;
  muted?: boolean;
  micOn: boolean;
  camOn: boolean;
}> = ({ stream, label, muted, micOn, camOn }) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.play().catch(() => {});
  }, [stream]);

  return (
    <div className="relative rounded-lg overflow-hidden bg-zinc-900 border border-white/10 aspect-video flex items-center justify-center">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        className={`w-full h-full object-cover ${camOn ? 'opacity-100' : 'opacity-0 absolute'}`}
      />
      {!camOn && (
        <span className="text-[10px] font-semibold text-zinc-300 truncate px-2">
          {label}
        </span>
      )}
      <div className="absolute bottom-1 left-1 right-1 flex items-center justify-between text-[9px] text-white bg-black/55 rounded px-1.5 py-0.5">
        <span className="truncate">{label}</span>
        {micOn ? (
          <Mic className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
        ) : (
          <MicOff className="w-2.5 h-2.5 text-red-400 shrink-0" />
        )}
      </div>
    </div>
  );
};

export const CollabRoomDock: React.FC<CollabRoomDockProps> = ({
  roomId,
  inviteUrl,
  selfId,
  role,
  locked,
  hasPasscode,
  peers,
  editRequests,
  chat,
  micOn,
  camOn,
  mediaError,
  localStream,
  remoteStreams,
  onToggleMic,
  onToggleCam,
  onRequestEdit,
  onRespondEdit,
  onRevokeEdit,
  onToggleLock,
  onKickPeer,
  onSendChat,
  onLeave,
  onCloseDock,
}) => {
  const [activeTab, setActiveTab] = useState<'chat' | 'people'>('chat');
  const [chatInput, setChatInput] = useState('');
  const [copied, setCopied] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const selfPeer = peers.find((p) => p.id === selfId);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat.length, activeTab]);

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput('');
  };

  const showMediaStrip =
    (localStream && (micOn || camOn)) || remoteStreams.length > 0;

  return (
    <div className="st-panel fixed right-3 bottom-24 z-40 w-72 max-h-[68vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden text-xs">
      {/* Header */}
      <div className="px-3 py-2 border-b border-[var(--st-border)] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="font-mono-tabular font-semibold text-[11px] truncate">
              {roomId}
            </span>
            {hasPasscode && <Lock className="w-3 h-3 text-zinc-400 shrink-0" />}
          </div>
          <div className="text-[10px] text-zinc-500 dark:text-zinc-400 capitalize">
            {role === 'viewer' ? 'View Only' : role} · {peers.length} online
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={copyInvite}
            className="st-tile rounded-lg p-1.5 cursor-pointer"
            title="Copy invite link"
            aria-label="Copy room invite link"
          >
            {copied ? (
              <Check className="w-3 h-3 text-emerald-500" />
            ) : (
              <Copy className="w-3 h-3" />
            )}
          </button>
          {role === 'host' && (
            <button
              type="button"
              onClick={onToggleLock}
              className={`rounded-lg p-1.5 cursor-pointer ${
                locked ? 'st-pill-active' : 'st-tile'
              }`}
              title={locked ? 'Unlock room' : 'Lock room (prevent new joins)'}
              aria-label={locked ? 'Unlock room' : 'Lock room'}
            >
              {locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
            </button>
          )}
          <button
            type="button"
            onClick={onLeave}
            className="st-tile rounded-lg p-1.5 text-red-500 hover:bg-red-500/15 cursor-pointer"
            title="Leave room"
            aria-label="Leave room"
          >
            <LogOut className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onCloseDock}
            className="st-tile rounded-lg p-1.5 cursor-pointer"
            title="Minimize room panel"
            aria-label="Minimize room panel"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Viewer Edit Request Bar */}
      {role === 'viewer' && (
        <div className="px-3 py-2 border-b border-[var(--st-border)] bg-amber-500/10 flex items-center justify-between gap-2">
          <span className="text-[10px] font-medium text-amber-700 dark:text-amber-300">
            {selfPeer?.editRequested ? 'Waiting for host approval' : 'Viewing live scene'}
          </span>
          <button
            type="button"
            disabled={Boolean(selfPeer?.editRequested)}
            onClick={onRequestEdit}
            className="flex items-center gap-1 rounded-lg bg-[#C85A17] dark:bg-[#E07A2E] text-white px-2 py-1 text-[10px] font-semibold disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            <Hand className="w-3 h-3" />
            {selfPeer?.editRequested ? 'Requested' : 'Request Edit'}
          </button>
        </div>
      )}

      {/* Host Incoming Edit Requests */}
      {role === 'host' && editRequests.length > 0 && (
        <div className="px-3 py-2 border-b border-[var(--st-border)] bg-[#C85A17]/10 space-y-1.5">
          {editRequests.map((req) => (
            <div key={req.id} className="flex items-center justify-between gap-2 text-[10px]">
              <span className="font-medium truncate">{req.name} wants to edit</span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onRespondEdit(req.id, true)}
                  className="rounded bg-emerald-600 hover:bg-emerald-500 text-white px-2 py-0.5 font-semibold cursor-pointer"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => onRespondEdit(req.id, false)}
                  className="st-tile rounded px-1.5 py-0.5 cursor-pointer"
                >
                  Deny
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Mic & Camera Controls */}
      <div className="px-3 py-2 border-b border-[var(--st-border)] flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleMic}
          className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[10px] font-semibold cursor-pointer ${
            micOn ? 'bg-emerald-600 text-white' : 'st-tile text-zinc-700 dark:text-zinc-200'
          }`}
        >
          {micOn ? <Mic className="w-3 h-3" /> : <MicOff className="w-3 h-3" />}
          {micOn ? 'Mic On' : 'Talk (Mic)'}
        </button>
        <button
          type="button"
          onClick={onToggleCam}
          className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[10px] font-semibold cursor-pointer ${
            camOn ? 'st-pill-active' : 'st-tile text-zinc-700 dark:text-zinc-200'
          }`}
        >
          {camOn ? <Video className="w-3 h-3" /> : <VideoOff className="w-3 h-3" />}
          {camOn ? 'Cam On' : 'Video'}
        </button>
      </div>

      {mediaError && (
        <div className="px-3 py-1.5 text-[10px] text-red-600 dark:text-red-400 bg-red-500/10 border-b border-[var(--st-border)]">
          {mediaError}
        </div>
      )}

      {/* Live Video / Audio Tiles */}
      {showMediaStrip && (
        <div className="p-2 border-b border-[var(--st-border)] grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
          {localStream && (micOn || camOn) && (
            <MediaVideoTile
              stream={localStream}
              label="You"
              muted
              micOn={micOn}
              camOn={camOn}
            />
          )}
          {remoteStreams.map((entry) => {
            const p = peers.find((x) => x.id === entry.peerId);
            return (
              <MediaVideoTile
                key={entry.peerId}
                stream={entry.stream}
                label={p?.name || 'Friend'}
                micOn={Boolean(p?.micOn)}
                camOn={Boolean(p?.camOn)}
              />
            );
          })}
        </div>
      )}

      {/* Tabs: Chat / People */}
      <div className="px-3 py-1.5 border-b border-[var(--st-border)] grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={`flex items-center justify-center gap-1 rounded-lg py-1 text-[10px] font-medium cursor-pointer ${
            activeTab === 'chat' ? 'st-pill-active font-semibold' : 'st-tile'
          }`}
        >
          <MessageSquare className="w-3 h-3" />
          Chat
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('people')}
          className={`flex items-center justify-center gap-1 rounded-lg py-1 text-[10px] font-medium cursor-pointer ${
            activeTab === 'people' ? 'st-pill-active font-semibold' : 'st-tile'
          }`}
        >
          <Users className="w-3 h-3" />
          People ({peers.length})
        </button>
      </div>

      {/* Body */}
      {activeTab === 'chat' ? (
        <>
          <div className="flex-1 min-h-[120px] max-h-52 overflow-y-auto p-2.5 space-y-1.5 text-[11px]">
            {chat.length === 0 && (
              <div className="text-center text-[10px] text-zinc-400 py-6">
                No messages yet. Say hello to your crew.
              </div>
            )}
            {chat.map((m) =>
              m.system ? (
                <div
                  key={m.id}
                  className="text-center text-[10px] text-zinc-500 dark:text-zinc-400 italic px-2 py-0.5"
                >
                  {m.text}
                </div>
              ) : (
                <div key={m.id} className="st-well rounded-lg px-2 py-1.5 space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-[9px]">
                    <span className="font-semibold truncate" style={{ color: m.senderColor }}>
                      {m.senderName}
                    </span>
                    <span className="text-zinc-400 font-mono-tabular shrink-0">
                      {new Date(m.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="text-[11px] leading-snug break-words">{m.text}</div>
                </div>
              )
            )}
            <div ref={chatEndRef} />
          </div>
          <form onSubmit={handleChatSubmit} className="p-2 border-t border-[var(--st-border)] flex gap-1.5">
            <input
              type="text"
              maxLength={400}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Message room..."
              className="st-well flex-1 rounded-lg px-2.5 py-1 text-[11px] focus:outline-none focus:border-[#E07A2E]"
            />
            <button
              type="submit"
              className="st-pill-active rounded-lg px-2.5 py-1 cursor-pointer"
              aria-label="Send message"
            >
              <Send className="w-3 h-3" />
            </button>
          </form>
        </>
      ) : (
        <div className="flex-1 min-h-[120px] max-h-56 overflow-y-auto p-2.5 space-y-1.5">
          {peers.map((p) => {
            const isSelf = p.id === selfId;
            return (
              <div
                key={p.id}
                className="st-well rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: p.color }}
                    />
                    <span className="truncate">
                      {p.name}
                      {isSelf ? ' (You)' : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 text-[9px] text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">
                    <span>{p.role}</span>
                    {p.micOn && <Mic className="w-2.5 h-2.5 text-emerald-500" />}
                    {p.camOn && <Video className="w-2.5 h-2.5 text-sky-500" />}
                  </div>
                </div>
                {role === 'host' && !isSelf && (
                  <div className="flex items-center gap-1 shrink-0">
                    {p.role === 'viewer' ? (
                      <button
                        type="button"
                        onClick={() => onRespondEdit(p.id, true)}
                        className="st-tile rounded px-1.5 py-0.5 text-[9px] font-medium text-emerald-600 dark:text-emerald-400 cursor-pointer"
                        title="Allow editing"
                      >
                        Allow
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRevokeEdit(p.id)}
                        className="st-tile rounded px-1.5 py-0.5 text-[9px] font-medium text-amber-600 dark:text-amber-400 cursor-pointer"
                        title="Set to View Only"
                      >
                        View
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onKickPeer(p.id)}
                      className="rounded p-1 text-red-500 hover:bg-red-500/15 cursor-pointer"
                      title="Remove from room"
                      aria-label={`Remove ${p.name}`}
                    >
                      <UserMinus className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
