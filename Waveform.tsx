import React, { createContext, useContext, useEffect, useState, useRef } from "react";
import { v4 as uuidv4 } from "uuid";
import toast from "react-hot-toast";
import { supabase } from "../lib/supabase";

export type Message = {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  type: "text" | "audio" | "image";
  timestamp: number;
  replyToId?: string;
  isDeleted?: boolean;
};

export type User = {
  id: string;
  name: string;
};

interface ChatContextType {
  user: User;
  messages: Message[];
  sendMessage: (content: string, type?: "text" | "audio" | "image", replyToId?: string) => Promise<void>;
  deleteMessage: (id: string) => Promise<void>;
  friendId: string | null;
  setFriendId: (id: string | null) => void;
  unreadCount: number;
  clearUnread: () => void;
  isLoading: boolean;
  isChatOpen: boolean;
  setIsChatOpen: (isOpen: boolean) => void;
  requestNotificationPermission: () => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

// Room IDs are prefixed with "room_" (see ChatModal's Public Rooms list).
// Unlike 1-on-1 chats, a room has many possible senders, so message
// filtering/relevance checks need different logic for rooms vs direct chats.
const isRoomId = (id: string) => id.startsWith("room_");

export const ChatProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user] = useState<User>(() => {
    const saved = localStorage.getItem("studyhub_user");
    const newId = `guest_${uuidv4().slice(0, 8)}`; 
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (!parsed.id) return { id: newId, name: newId };
            return parsed;
        } catch {
            return { id: newId, name: newId };
        }
    }
    const newUser = { id: newId, name: newId };
    localStorage.setItem("studyhub_user", JSON.stringify(newUser));
    return newUser;
  });

  const [messages, setMessages] = useState<Message[]>([]);
  const [friendId, setFriendId] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);

  // Refs for accessing state inside callbacks without re-subscribing
  const friendIdRef = useRef(friendId);
  const isChatOpenRef = useRef(isChatOpen);
  const userRef = useRef(user);
  const unreadCountRef = useRef(unreadCount);

  useEffect(() => {
    friendIdRef.current = friendId;
  }, [friendId]);

  useEffect(() => {
    isChatOpenRef.current = isChatOpen;
    if (isChatOpen) {
        setUnreadCount(0);
        document.title = "StudyHub - Master Mathematics";
    }
  }, [isChatOpen]);

  useEffect(() => {
    unreadCountRef.current = unreadCount;
    if (unreadCount > 0 && !isChatOpen) {
        document.title = `(Meow ${unreadCount}) StudyHub`;
    } else if (unreadCount === 0) {
        document.title = "StudyHub - Master Mathematics";
    }
  }, [unreadCount, isChatOpen]);

  const requestNotificationPermission = () => {
    if ("Notification" in window && Notification.permission !== "granted") {
      Notification.requestPermission();
    }
  };

  // Fetch messages when friendId changes
  useEffect(() => {
    if (!friendId) {
      setMessages([]);
      return;
    }

    const fetchMessages = async () => {
      setIsLoading(true);
      try {
        let query = supabase
          .from('messages')
          .select('*')
          .order('created_at', { ascending: true });

        if (isRoomId(friendId)) {
          // Rooms are shared: show every message addressed to the room,
          // regardless of who sent it.
          query = query.eq('receiver_id', friendId);
        } else {
          // Direct chat: only messages between the current user and friendId.
          query = query.or(`and(sender_id.eq.${user.id},receiver_id.eq.${friendId}),and(sender_id.eq.${friendId},receiver_id.eq.${user.id})`);
        }

        const { data, error } = await query;

        if (error) {
          console.error('Error fetching messages:', error);
          toast.error('Failed to load messages');
        } else if (data) {
          const mappedMessages: Message[] = data.map((msg: any) => ({
            id: msg.id,
            senderId: msg.sender_id,
            receiverId: msg.receiver_id,
            content: msg.content,
            type: msg.type as "text" | "audio" | "image",
            timestamp: new Date(msg.created_at).getTime(),
            replyToId: msg.reply_to_id,
            isDeleted: msg.is_deleted
          }));
          setMessages(mappedMessages);
        }
      } catch (err) {
        console.error('Error:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchMessages();
  }, [friendId, user.id]);

  // Real-time subscription
  useEffect(() => {
    const channel = supabase
      .channel('public:messages')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          const currentFriendId = friendIdRef.current;
          const currentUser = userRef.current;
          const chatOpen = isChatOpenRef.current;

          if (payload.eventType === 'INSERT') {
            const newMsg = payload.new;
            
            // Check if message is relevant to the current conversation
            const isRelevant = !!currentFriendId && (
              isRoomId(currentFriendId)
                ? newMsg.receiver_id === currentFriendId
                : (
                    (newMsg.sender_id === currentUser.id && newMsg.receiver_id === currentFriendId) ||
                    (newMsg.sender_id === currentFriendId && newMsg.receiver_id === currentUser.id)
                  )
            );

            if (isRelevant) {
              const mappedMsg: Message = {
                id: newMsg.id,
                senderId: newMsg.sender_id,
                receiverId: newMsg.receiver_id,
                content: newMsg.content,
                type: newMsg.type as "text" | "audio" | "image",
                timestamp: new Date(newMsg.created_at).getTime(),
                replyToId: newMsg.reply_to_id,
                isDeleted: newMsg.is_deleted
              };
              setMessages((prev) => [...prev, mappedMsg]);
            }

            // Handle Notifications
            // Notify if:
            // 1. Message is for ME
            // 2. AND (Chat is closed OR Tab is hidden OR Not chatting with sender)
            if (newMsg.receiver_id === currentUser.id) {
                 const isChattingWithSender = (chatOpen && currentFriendId === newMsg.sender_id);
                 const isHidden = document.hidden;
                 
                 if (!isChattingWithSender || isHidden) {
                     const newCount = unreadCountRef.current + 1;
                     unreadCountRef.current = newCount;
                     setUnreadCount(newCount);

                     // System Notification
                     if ("Notification" in window && Notification.permission === "granted") {
                       const title = `(Meow ${newCount})`;
                       const options = {
                         body: "You have a new secret message",
                         icon: "/icon.svg",
                         tag: "studyhub-chat",
                         vibrate: [200, 100, 200]
                       };

                       // Use the Service Worker for notification if available (better for mobile background)
                       if ('serviceWorker' in navigator) {
                         navigator.serviceWorker.ready.then(registration => {
                           registration.showNotification(title, options);
                         });
                       } else {
                         // Fallback to standard notification
                         new Notification(title, options);
                       }
                     }

                     // Toast Notification inside the app
                     toast.custom((t) => (
                         <div className={`${t.visible ? 'animate-enter' : 'animate-leave'} max-w-md w-full bg-[#1c1c1e] shadow-lg rounded-lg pointer-events-auto flex ring-1 ring-black ring-opacity-5`}>
                           <div className="flex-1 w-0 p-4">
                             <div className="flex items-start">
                               <div className="ml-3 flex-1">
                                 <p className="text-sm font-medium text-white">
                                   (meow {newCount})
                                 </p>
                               </div>
                             </div>
                           </div>
                         </div>
                     ), { duration: 4000 });
                 }
            }

          } else if (payload.eventType === 'UPDATE') {
             const updatedMsg = payload.new;
             setMessages(prev => prev.map(msg => {
                 if (msg.id === updatedMsg.id) {
                     return {
                        ...msg,
                        content: updatedMsg.content,
                        isDeleted: updatedMsg.is_deleted
                     };
                 }
                 return msg;
             }));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []); 

  const sendMessage = async (content: string, type: "text" | "audio" | "image" = "text", replyToId?: string) => {
    if (!friendId) {
        toast.error("No active chat!");
        return;
    }

    const newMessage = {
      sender_id: user.id,
      receiver_id: friendId,
      content: content,
      type,
      reply_to_id: replyToId,
      is_deleted: false,
    };

    const { error } = await supabase.from('messages').insert(newMessage);

    if (error) {
        console.error('Error sending message:', error);
        toast.error('Failed to send message');
    }
  };

  const deleteMessage = async (id: string) => {
    const { error } = await supabase
        .from('messages')
        .update({ is_deleted: true, content: 'Message unsent' })
        .eq('id', id);
        
    if (error) {
        console.error('Error deleting message:', error);
        toast.error('Failed to delete message');
    }
  };

  const clearUnread = () => setUnreadCount(0);

  return (
    <ChatContext.Provider
      value={{
        user,
        messages,
        sendMessage,
        deleteMessage,
        friendId,
        setFriendId,
        unreadCount,
        clearUnread,
        isLoading,
        isChatOpen,
        setIsChatOpen,
        requestNotificationPermission
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};

export const useChat = () => {
  const context = useContext(ChatContext);
  if (!context) throw new Error("useChat must be used within a ChatProvider");
  return context;
};
