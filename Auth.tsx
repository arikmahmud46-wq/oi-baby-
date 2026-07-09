import { Message, useChat } from "../../context/ChatContext";
import { format } from "date-fns";
import { Trash2, Reply } from "lucide-react";
import { cn } from "../../utils/cn";

export interface MessageBubbleProps {
  message: Message;
  isMe: boolean;
  showAvatar: boolean;
  onReply: () => void;
}

export const MessageBubble = ({ message, isMe, showAvatar, onReply }: MessageBubbleProps) => {
  const { deleteMessage, messages } = useChat();
  
  const repliedMessage = message.replyToId ? messages.find(m => m.id === message.replyToId) : null;

  return (
    <div className={cn("flex w-full group mb-1", isMe ? "justify-end" : "justify-start")}>
      {!isMe && showAvatar ? (
         <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-yellow-400 to-pink-600 p-[2px] mr-2 self-end">
           <div className="w-full h-full rounded-full bg-gray-900 border-2 border-black" />
         </div>
      ) : !isMe && !showAvatar ? (
        <div className="w-8 mr-2" /> 
      ) : null}

      <div className="flex flex-col max-w-[70%] relative">
        {repliedMessage && (
           <div className="text-[10px] text-gray-400 mb-1 ml-2 bg-gray-800/50 p-2 rounded-lg self-start border-l-2 border-gray-600 flex items-center gap-2 max-w-full truncate">
             <Reply className="w-3 h-3" />
             <span className="truncate">
               {repliedMessage.isDeleted ? "Deleted message" : 
                repliedMessage.type === 'image' ? "Image" :
                repliedMessage.type === 'audio' ? "Audio" :
                repliedMessage.content}
             </span>
           </div>
        )}

        <div className={cn(
          "px-4 py-2 rounded-2xl break-words relative",
          isMe ? "bg-blue-600 text-white rounded-br-sm" : "bg-[#262626] text-white rounded-bl-sm",
          message.isDeleted && "bg-transparent border border-red-900/50 text-gray-500 italic"
        )}>
          {message.isDeleted ? (
            <span>Message unsent</span>
          ) : message.type === "image" ? (
             <img src={message.content} alt="Shared" className="max-w-full rounded-lg" />
          ) : message.type === "audio" ? (
             <div className="flex items-center gap-2 min-w-[200px]">
                <audio controls src={message.content} className="w-full h-8" />
             </div>
          ) : (
            <span>{message.content}</span>
          )}
        </div>
        
        {/* Timestamp */}
        <span className={cn(
            "text-[10px] text-gray-500 mt-1 opacity-0 group-hover:opacity-100 transition-opacity",
            isMe ? "text-right" : "text-left"
        )}>
            {format(message.timestamp, "h:mm a")}
        </span>

        {/* Actions (Reply/Delete) */}
        {!message.isDeleted && (
            <div className={cn(
                "absolute top-1/2 -translate-y-1/2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 backdrop-blur rounded-full p-1 z-10",
                isMe ? "-left-16" : "-right-16"
            )}>
                <button onClick={onReply} className="p-1 hover:text-blue-400 text-gray-300">
                    <Reply className="w-4 h-4" />
                </button>
                {isMe && (
                    <button onClick={() => deleteMessage(message.id)} className="p-1 hover:text-red-400 text-gray-300">
                        <Trash2 className="w-4 h-4" />
                    </button>
                )}
            </div>
        )}
      </div>
    </div>
  );
};
