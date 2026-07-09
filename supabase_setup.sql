/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { X, Download, ZoomIn, ZoomOut } from 'lucide-react';

interface LightboxProps {
  url: string;
  type: 'image' | 'video';
  name?: string;
  onClose: () => void;
}

export const Lightbox: React.FC<LightboxProps> = ({ url, type, name = 'Media', onClose }) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      id="lightbox-backdrop"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 backdrop-blur-md animate-fade-in text-white"
      onClick={onClose}
    >
      {/* Top bar */}
      <div className="absolute top-0 inset-x-0 h-16 bg-gradient-to-b from-black/60 to-transparent flex items-center justify-between px-6 z-10 select-none">
        <span className="text-sm font-medium font-sans text-neutral-300 truncate max-w-xs">{name}</span>
        
        <div className="flex items-center gap-4">
          <a
            id="lightbox-download-link"
            href={url}
            download={name}
            className="p-2 hover:bg-white/10 rounded-full transition-colors cursor-pointer"
            title="Download"
            onClick={(e) => e.stopPropagation()}
          >
            <Download className="w-5 h-5 text-white" />
          </a>
          <button
            id="lightbox-close-button"
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-full transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5 text-white" />
          </button>
        </div>
      </div>

      {/* Main Container */}
      <div
        id="lightbox-media-container"
        className="w-full h-full flex items-center justify-center p-4"
        onClick={onClose}
      >
        <div
          id="lightbox-content-wrapper"
          className="relative max-w-5xl max-h-[85vh] flex items-center justify-center"
          onClick={(e) => e.stopPropagation()}
        >
          {type === 'image' ? (
            <img
              id="lightbox-zoom-image"
              src={url}
              alt={name}
              className="max-w-full max-h-[85vh] rounded-xl object-contain shadow-2xl select-none animate-scale-up"
            />
          ) : (
            <video
              id="lightbox-play-video"
              src={url}
              controls
              autoPlay
              className="max-w-full max-h-[85vh] rounded-xl object-contain shadow-2xl animate-scale-up"
            />
          )}
        </div>
      </div>
    </div>
  );
};
