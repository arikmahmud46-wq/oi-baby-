import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft, Pin, Ban, Smile, Paperclip, Mic, Send, Search, Check, CheckCheck,
  ChevronDown, X, Trash2, Reply as ReplyIcon, ShieldAlert, FileText, Play, Eye
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Message, MessageType } from './types';
import { VoiceRecorder } from './VoiceRecorder';
import { Waveform } from './Waveform';
import { ContextMenu } from './ContextMenu';
import { Lightbox } from './Lightbox';

interface ChatWindowProps {
  conversationId: string;
  currentUser: User;
  otherUser?: User;
  messages: Message[];
  typing: boolean;
  onSendMessage: (text: string, type: MessageType, replyTo?: string, fileData?: any) => Promise<void>;
  onMarkSeen: (messageId: string) => void;
  onMarkSeenAll: () => void;
  onReact: (messageId: string, emoji: string) => void;
  onPinToggle: (messageId: string) => void;
  onDeleteForMe: (messageId: string) => void;
  onUnsend: (messageId: string) => void;
  onBlockToggle: (targetId: string) => void;
  onBackToSidebar: () => void;
  onLoadOlder: () => Promise<boolean>;
  isPublic?: boolean;
  roomName?: string;
  roomDescription?: string;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  conversationId,
  currentUser,
  otherUser,
  messages,
  typing,
  onSendMessage,
  onMarkSeen,
  onMarkSeenAll,
  onReact,
  onPinToggle,
  onDeleteForMe,
  onUnsend,
  onBlockToggle,
  onBackToSidebar,
  onLoadOlder,
  isPublic = false,
  roomName,
  roomDescription,
}) => {
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [activeContextMenuMsg, setActiveContextMenuMsg] = useState<Message | null>(null);
  const [activeLightbox, setActiveLightbox] = useState<{ url: string; type: 'image' | 'video'; name: string } | null>(null);
  const [showPinnedOnly, setShowPinnedOnly] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  // Mark all as seen on mount/new messages
  useEffect(() => {
    onMarkSeenAll();
  }, [conversationId, messages.length]);

  // Scroll to bottom on load/new message
  useEffect(() => {
    if (!showPinnedOnly) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, typing, showPinnedOnly]);

  // Handle local typing notification
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputText(e.target.value);

    if (!isTyping) {
      setIsTyping(true);
      sendTypingStatus(true);
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      sendTypingStatus(false);
    }, 2000);
  };

  const sendTypingStatus = (typingState: boolean) => {
    fetch(`/api/conversations/${conversationId}/typing`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': currentUser.id
      },
      body: JSON.stringify({ typing: typingState })
    }).catch(err => console.error('Failed to notify typing state', err));
  };

  // Text submit
  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const textToSend = inputText;
    setInputText('');
    setReplyingTo(null);

    // Cancel typing
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    setIsTyping(false);
    sendTypingStatus(false);

    await onSendMessage(textToSend, 'text', replyingTo?.id || undefined);
  };

  // Voice note submit
  const handleSendVoice = async (pureBase64: string, duration: number) => {
    setIsRecording(false);
    const audioDataUrl = `data:audio/webm;base64,${pureBase64}`;
    await onSendMessage('', 'voice', replyingTo?.id || undefined, {
      name: `Voice-${Date.now()}.webm`,
      type: 'audio/webm',
      base64: pureBase64,
      size: Math.floor(pureBase64.length * 0.75) // approximate bytes
    });
  };

  // File / Attachment submit
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64String = reader.result as string;
      const pureBase64 = base64String.split(',')[1];
      const isImg = file.type.startsWith('image/');
      const isVid = file.type.startsWith('video/');
      const msgType: MessageType = isImg ? 'image' : isVid ? 'video' : 'file';

      await onSendMessage(file.name, msgType, replyingTo?.id || undefined, {
        name: file.name,
        type: file.type,
        base64: pureBase64,
        size: file.size
      });
    };
    reader.readAsDataURL(file);
  };

  const scrollToMessage = (msgId: string) => {
    const el = document.getElementById(`msg-bubble-${msgId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ring-2', 'ring-indigo-500/50', 'bg-indigo-500/10');
      setTimeout(() => {
        el.classList.remove('ring-2', 'ring-indigo-500/50', 'bg-indigo-500/10');
      }, 2000);
    }
  };

  const filteredMessages = showPinnedOnly ? messages.filter(m => m.pinned && !m.deleted) : messages;

  const isBlocked = otherUser?.blockedUsers?.includes(currentUser.id) || currentUser?.blockedUsers?.includes(otherUser?.id || '');

  const formatLastSeen = (isoString?: string) => {
    if (!isoString) return 'Offline';
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));

    if (diffMins < 1) return 'Active just now';
    if (diffMins < 60) return `Active ${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `Active ${diffHours}h ago`;
    return `Active ${date.toLocaleDateString()}`;
  };

  return (
    <div className="flex flex-col h-full bg-slate-950 text-slate-100 flex-1 relative font-sans">
      
      {/* Header bar */}
      <div className="h-18 border-b border-slate-800/60 bg-slate-900/40 backdrop-blur-md px-4 flex items-center justify-between select-none shrink-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBackToSidebar}
            className="p-1.5 hover:bg-slate-800/80 rounded-xl transition-colors cursor-pointer text-slate-400 hover:text-white md:hidden"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {isPublic ? (
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-indigo-600/10 border border-indigo-500/25 flex items-center justify-center text-indigo-400 font-mono font-bold text-lg shrink-0">
                #
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-sm text-white truncate">{roomName}</span>
                <span className="text-[10px] text-slate-400 truncate leading-relaxed">{roomDescription}</span>
              </div>
            </div>
          ) : (
            otherUser && (
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative shrink-0">
                  <img
                    src={otherUser.avatar}
                    alt={otherUser.name}
                    className="w-10 h-10 rounded-full object-cover bg-slate-800 border border-slate-800"
                    referrerPolicy="no-referrer"
                  />
                  {otherUser.online && (
                    <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-slate-950" />
                  )}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-bold text-sm text-white truncate">{otherUser.name}</span>
                  <span className="text-[10px] text-slate-400 truncate leading-none mt-0.5 font-semibold">
                    {otherUser.online ? 'Active now' : formatLastSeen(otherUser.lastSeen)}
                  </span>
                </div>
              </div>
            )
          )}
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowPinnedOnly(!showPinnedOnly)}
            className={`p-2 rounded-xl transition-colors cursor-pointer relative ${
              showPinnedOnly
                ? 'bg-yellow-500/10 text-yellow-500 border border-yellow-500/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
            title={showPinnedOnly ? "Show all messages" : "Show pinned messages"}
          >
            <Pin className="w-4.5 h-4.5" />
            {messages.some(m => m.pinned && !m.deleted) && !showPinnedOnly && (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-yellow-500 rounded-full" />
            )}
          </button>

          {!isPublic && otherUser && (
            <button
              onClick={() => onBlockToggle(otherUser.id)}
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                currentUser.blockedUsers.includes(otherUser.id)
                  ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                  : 'text-slate-400 hover:text-red-400 hover:bg-slate-800/50'
              }`}
              title={currentUser.blockedUsers.includes(otherUser.id) ? "Unblock User" : "Block User"}
            >
              <Ban className="w-4.5 h-4.5" />
            </button>
          )}
        </div>
      </div>

      {/* Messages layout */}
      <div
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto px-4 py-6 space-y-4 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent select-text"
      >
        {filteredMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-500 text-center select-none py-12">
            <p className="text-xs font-mono tracking-widest uppercase mb-1">END OF SECURE FEED</p>
            <p className="text-[10px] text-slate-600 max-w-xs leading-relaxed font-sans">
              {showPinnedOnly ? 'No pinned messages in this chat yet.' : 'All chats are encrypted and routed locally.'}
            </p>
          </div>
        ) : (
          filteredMessages.map((msg, index) => {
            const isMe = msg.senderId === currentUser.id;
            const hasReactions = msg.reactions && msg.reactions.length > 0;

            return (
              <div
                key={msg.id}
                id={`msg-bubble-${msg.id}`}
                className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} group transition-all duration-300`}
              >
                {/* Reply display context */}
                {msg.replyToMessage && (
                  <button
                    onClick={() => scrollToMessage(msg.replyTo || '')}
                    className="flex items-center gap-1.5 text-[10px] text-slate-400 bg-slate-900/50 hover:bg-slate-900 px-3 py-1.5 rounded-full border border-slate-800/80 mb-1 max-w-[70%] truncate text-left select-none cursor-pointer"
                  >
                    <ReplyIcon className="w-3 h-3 text-indigo-400 shrink-0" />
                    <span className="truncate">
                      Replying to <span className="font-bold text-slate-300">{msg.replyToMessage.senderName}</span>:{' '}
                      {msg.replyToMessage.text || '[Attachment]'}
                    </span>
                  </button>
                )}

                <div className={`flex items-end gap-2 max-w-[75%] ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                  {/* Sender Name for public rooms */}
                  {isPublic && !isMe && (
                    <span className="text-[9px] text-slate-400 font-mono tracking-wide absolute -mt-4 select-none">
                      {msg.senderName}
                    </span>
                  )}

                  {/* Message container */}
                  <div
                    onDoubleClick={() => setActiveContextMenuMsg(msg)}
                    className={`relative px-4.5 py-3 rounded-2.5xl break-words group/bubble ${
                      isMe
                        ? 'bg-indigo-600 text-white rounded-br-sm shadow-lg shadow-indigo-600/5'
                        : 'bg-slate-900 text-slate-100 rounded-bl-sm border border-slate-800/80'
                    } ${msg.deleted ? 'bg-transparent border border-red-900/30 text-red-400/80 italic font-medium' : ''}`}
                  >
                    {msg.deleted ? (
                      <span className="text-xs">Message was unsent</span>
                    ) : (
                      <>
                        {/* Text Message */}
                        {msg.type === 'text' && (
                          <span className="text-sm font-sans leading-relaxed whitespace-pre-wrap">{msg.text}</span>
                        )}

                        {/* Image Attachment */}
                        {msg.type === 'image' && msg.attachmentUrl && (
                          <div className="space-y-1">
                            <img
                              src={msg.attachmentUrl}
                              alt={msg.attachmentName || 'Media'}
                              className="max-h-64 max-w-full rounded-xl cursor-pointer hover:opacity-90 select-none border border-slate-800"
                              onClick={() => setActiveLightbox({ url: msg.attachmentUrl!, type: 'image', name: msg.attachmentName || 'Media' })}
                            />
                            {msg.text && (
                              <p className="text-xs mt-2 text-slate-200 border-t border-white/5 pt-1.5">{msg.text}</p>
                            )}
                          </div>
                        )}

                        {/* Video Attachment */}
                        {msg.type === 'video' && msg.attachmentUrl && (
                          <div className="space-y-1">
                            <video
                              src={msg.attachmentUrl}
                              className="max-h-64 max-w-full rounded-xl border border-slate-800"
                              controls
                            />
                            {msg.text && (
                              <p className="text-xs mt-2 text-slate-200 border-t border-white/5 pt-1.5">{msg.text}</p>
                            )}
                          </div>
                        )}

                        {/* Voice Attachment */}
                        {msg.type === 'voice' && msg.attachmentUrl && (
                          <Waveform url={msg.attachmentUrl} />
                        )}

                        {/* File Attachment */}
                        {msg.type === 'file' && msg.attachmentUrl && (
                          <a
                            href={msg.attachmentUrl}
                            download={msg.attachmentName}
                            className="flex items-center gap-3 bg-black/10 hover:bg-black/20 p-3 rounded-xl border border-white/5 shrink-0 text-white select-none cursor-pointer"
                          >
                            <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-lg">
                              <FileText className="w-5 h-5" />
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="text-xs font-bold truncate max-w-[120px]">{msg.attachmentName}</span>
                              <span className="text-[9px] text-slate-400 font-mono">
                                {msg.attachmentSize ? `${Math.round(msg.attachmentSize / 1024)} KB` : 'Attachment'}
                              </span>
                            </div>
                          </a>
                        )}
                      </>
                    )}

                    {/* Reactions Pill overlay */}
                    {hasReactions && !msg.deleted && (
                      <div className="absolute -bottom-2 right-2 flex items-center bg-slate-900 border border-slate-800 text-[10px] px-1.5 py-0.5 rounded-full gap-1 select-none shadow shadow-black">
                        {Array.from(new Set(msg.reactions!.map(r => r.emoji))).map(emoji => (
                          <span key={emoji}>{emoji}</span>
                        ))}
                        <span className="text-[8px] font-bold text-slate-400">{msg.reactions!.length}</span>
                      </div>
                    )}
                  </div>

                  {/* Pin overlay indicator */}
                  {msg.pinned && !msg.deleted && (
                    <span title="Pinned"><Pin className="w-3.5 h-3.5 text-yellow-500 shrink-0 select-none animate-bounce" /></span>
                  )}
                </div>

                {/* Subtext info (Time, ticks) */}
                <div className={`flex items-center gap-1.5 mt-1 text-[9px] font-mono select-none text-slate-500 ${isMe ? 'mr-1' : 'ml-1'}`}>
                  <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  {isMe && !msg.deleted && (
                    <span>
                      {msg.status === 'sending' ? (
                        '...'
                      ) : msg.status === 'sent' ? (
                        <Check className="w-3 h-3 text-slate-500" />
                      ) : msg.status === 'delivered' ? (
                        <CheckCheck className="w-3 h-3 text-slate-500" />
                      ) : (
                        <CheckCheck className="w-3 h-3 text-indigo-400" />
                      )}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Typing Bubble */}
      {typing && (
        <div className="px-5 pb-3 flex items-center gap-2 select-none animate-pulse">
          <div className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center border border-slate-700 shrink-0">
            <Smile className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <div className="flex items-center gap-1 bg-slate-900 px-3 py-2 rounded-full border border-slate-800/80 text-[10px] font-mono text-slate-400 font-semibold">
            <span>typing</span>
            <span className="animate-bounce">.</span>
            <span className="animate-bounce delay-150">.</span>
            <span className="animate-bounce delay-300">.</span>
          </div>
        </div>
      )}

      {/* Reply ref indicator above input */}
      {replyingTo && (
        <div className="px-4 py-2 bg-slate-900 border-t border-slate-800/60 flex items-center justify-between select-none z-10">
          <div className="flex items-center gap-2 text-xs truncate">
            <ReplyIcon className="w-4 h-4 text-indigo-400" />
            <div className="flex flex-col truncate">
              <span className="font-bold text-slate-300">Replying to {replyingTo.senderName || 'user'}</span>
              <span className="text-[10px] text-slate-400 truncate">{replyingTo.text || '[Attachment]'}</span>
            </div>
          </div>
          <button onClick={() => setReplyingTo(null)} className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Input controls layout */}
      <div className="p-4 border-t border-slate-800/60 bg-slate-900/10 backdrop-blur-md z-10 shrink-0">
        {isBlocked ? (
          <div className="flex items-center justify-center gap-2 py-4 bg-red-950/20 text-red-400 text-xs font-semibold rounded-2xl border border-red-900/30 font-sans">
            <ShieldAlert className="w-4.5 h-4.5" />
            <span>Messaging blocked in this secure feed.</span>
          </div>
        ) : isRecording ? (
          <VoiceRecorder onSend={handleSendVoice} onCancel={() => setIsRecording(false)} />
        ) : (
          <form onSubmit={handleSendText} className="flex gap-2.5 items-end">
            <div className="flex items-center gap-1 bg-slate-900/90 border border-slate-800/80 rounded-2xl px-2 py-1.5 flex-1 relative min-h-11">
              
              {/* Attachment selector */}
              <label className="p-2 hover:bg-slate-850 text-slate-400 hover:text-white rounded-xl transition-colors cursor-pointer flex items-center justify-center shrink-0">
                <Paperclip className="w-4.5 h-4.5" />
                <input type="file" onChange={handleFileChange} className="hidden" />
              </label>

              {/* Chat Input Field */}
              <textarea
                value={inputText}
                onChange={handleInputChange}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendText(e);
                  }
                }}
                placeholder="Secure message..."
                rows={1}
                className="flex-1 max-h-32 bg-transparent text-white border-0 outline-none focus:ring-0 text-sm py-1.5 px-2 resize-none placeholder-slate-500 font-sans leading-relaxed"
              />

              {/* Microphone Voice button */}
              <button
                type="button"
                onClick={() => setIsRecording(true)}
                className="p-2 hover:bg-slate-850 text-slate-400 hover:text-white rounded-xl transition-colors cursor-pointer shrink-0 flex items-center justify-center"
                title="Record audio message"
              >
                <Mic className="w-4.5 h-4.5" />
              </button>
            </div>

            {/* Send Button */}
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="p-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-900 disabled:text-slate-600 text-white font-bold rounded-2xl transition-all shadow-md shadow-indigo-600/10 hover:scale-103 active:scale-97 shrink-0 cursor-pointer flex items-center justify-center h-11 w-11"
            >
              <Send className="w-4 h-4 fill-current" />
            </button>
          </form>
        )}
      </div>

      {/* Right Click/Double Tap Context Menu */}
      {activeContextMenuMsg && (
        <ContextMenu
          message={activeContextMenuMsg}
          currentUserId={currentUser.id}
          onClose={() => setActiveContextMenuMsg(null)}
          onReact={(emoji) => onReact(activeContextMenuMsg.id, emoji)}
          onReply={() => setReplyingTo(activeContextMenuMsg)}
          onCopy={() => navigator.clipboard.writeText(activeContextMenuMsg.text || '')}
          onPinToggle={() => onPinToggle(activeContextMenuMsg.id)}
          onDeleteForMe={() => onDeleteForMe(activeContextMenuMsg.id)}
          onUnsend={() => onUnsend(activeContextMenuMsg.id)}
        />
      )}

      {/* Lightbox for large media viewing */}
      {activeLightbox && (
        <Lightbox
          url={activeLightbox.url}
          type={activeLightbox.type}
          name={activeLightbox.name}
          onClose={() => setActiveLightbox(null)}
        />
      )}
    </div>
  );
};
