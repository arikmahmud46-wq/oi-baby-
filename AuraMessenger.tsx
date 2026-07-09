import React from 'react';
import AuraMessenger from './AuraMessenger';

interface ChatModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChatModal: React.FC<ChatModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-0 md:p-6 animate-fade-in font-sans">
      <div className="w-full h-full md:max-w-6xl md:h-[90vh] bg-slate-950 md:rounded-3xl shadow-2xl md:border border-slate-800/80 overflow-hidden flex flex-col relative">
        <AuraMessenger onClose={onClose} />
      </div>
    </div>
  );
};
