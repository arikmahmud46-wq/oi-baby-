/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Mic, Square, Trash2, Send, Volume2 } from 'lucide-react';

interface VoiceRecorderProps {
  onSend: (base64Data: string, duration: number) => void;
  onCancel: () => void;
}

export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({ onSend, onCancel }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const [waveHeights, setWaveHeights] = useState<number[]>([10, 10, 10, 10, 10, 10, 10, 10, 10, 10]);

  useEffect(() => {
    startRecording();
    return () => {
      cleanup();
    };
  }, []);

  const cleanup = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        
        // Convert Blob to Base64 for upload
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          const base64String = reader.result as string;
          // Extract pure base64 data without prefix
          const pureBase64 = base64String.split(',')[1];
          onSend(pureBase64, duration);
        };

        // Stop all tracks to release microphone
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start(200);
      setIsRecording(true);

      // Start duration timer
      setDuration(0);
      timerRef.current = setInterval(() => {
        setDuration((prev) => {
          // Generate active waveform animations while recording
          setWaveHeights(Array.from({ length: 12 }, () => Math.floor(Math.random() * 80) + 20));
          return prev + 1;
        });
      }, 1000);

    } catch (err) {
      console.error('Microphone access denied or error starting recording', err);
      onCancel();
    }
  };

  const stopAndSend = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const cancelRecording = () => {
    cleanup();
    onCancel();
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div id="voice-recorder-container" className="flex items-center justify-between w-full bg-slate-900 text-white rounded-2xl px-4 py-3 animate-pulse border border-indigo-500/25 shadow-lg shadow-indigo-500/5">
      <div className="flex items-center gap-3">
        {/* Pulsing indicator */}
        <div className="w-3 h-3 rounded-full bg-red-500 animate-ping" />
        <span className="font-mono text-sm tracking-widest text-red-400 font-semibold">{formatTime(duration)}</span>
        
        {/* Dynamic Waveform Visualizer */}
        <div className="flex items-center gap-[3px] h-6 px-2">
          {waveHeights.map((h, i) => (
            <div
              key={i}
              className="w-[2px] bg-red-400 rounded-full transition-all duration-150"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          id="cancel-voice-recording"
          onClick={cancelRecording}
          className="p-2.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
          title="Cancel"
        >
          <Trash2 className="w-5 h-5" />
        </button>

        <button
          id="send-voice-recording"
          onClick={stopAndSend}
          className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer shadow-md flex items-center justify-center"
          title="Send voice note"
        >
          <Send className="w-4 h-4 fill-current" />
        </button>
      </div>
    </div>
  );
};
