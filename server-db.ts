/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface User {
  id: string;
  ud: string; // UD-XXXXXX format
  name: string;
  avatar: string; // URL or base64 or fallback initial
  online: boolean;
  lastSeen: string; // ISO string
  privacyReadReceipts: boolean;
  privacyOnline: boolean;
  privacyLastSeen: boolean;
  blockedUsers: string[]; // IDs of blocked users
  createdAt: string;
}

export interface Conversation {
  id: string;
  createdAt: string;
  updatedAt: string;
  pinnedMessageIds: string[];
  isPublic?: boolean;
  name?: string;
  description?: string;
}

export interface ConversationMember {
  conversationId: string;
  userId: string;
  joinedAt: string;
}

export type MessageType = 'text' | 'image' | 'video' | 'voice' | 'file';
export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'seen';

export interface Attachment {
  id: string;
  messageId: string;
  url: string;
  type: string; // mime type
  name: string;
  size: number;
  thumbnailUrl?: string;
  createdAt: string;
}

export interface Reaction {
  id: string;
  messageId: string;
  userId: string;
  emoji: string;
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  receiverId: string;
  senderName?: string;
  senderAvatar?: string;
  text: string;
  type: MessageType;
  replyTo?: string; // id of replied message
  replyToMessage?: {
    id: string;
    text: string;
    type: MessageType;
    senderName: string;
  };
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentSize?: number;
  attachmentThumbnail?: string;
  status: MessageStatus;
  createdAt: string;
  updatedAt: string;
  deleted: boolean; // unsend for everyone
  edited: boolean;
  pinned: boolean;
  deletedForUsers: string[]; // list of userIds who deleted for themselves
  reactions?: Reaction[];
}

export interface ConnectionRequest {
  id: string;
  senderId: string;
  receiverId: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
  senderUd?: string;
  senderName?: string;
  senderAvatar?: string;
}

export interface RealtimeEvent {
  type: 'message' | 'message_status' | 'typing' | 'reaction' | 'online_status' | 'connection_request' | 'unsend' | 'delete' | 'pin';
  payload: any;
}
