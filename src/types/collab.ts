import type { PrevisProject } from './previs';

export type RoomRole = 'host' | 'editor' | 'viewer';

export interface RoomPeer {
  id: string;
  name: string;
  color: string;
  role: RoomRole;
  micOn: boolean;
  camOn: boolean;
  editRequested: boolean;
  joinedAt: number;
}

export interface RoomChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  text: string;
  ts: number;
  system?: boolean;
}

export type WebRtcSignalType = 'offer' | 'answer' | 'ice';

export interface RoomJoinedPayload {
  roomId: string;
  selfId: string;
  role: RoomRole;
  hostToken?: string;
  locked: boolean;
  hasPasscode: boolean;
  peers: RoomPeer[];
  chat: RoomChatMessage[];
  project: PrevisProject;
  currentTime: number;
  activeCameraId: string | null;
}
