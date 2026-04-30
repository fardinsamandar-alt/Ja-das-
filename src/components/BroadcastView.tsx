import React, { useRef, useState, useEffect } from 'react';
import { Monitor, StopCircle, Copy, Check, ArrowLeft, Users, Zap, Share2 } from 'lucide-react';
import { Socket } from 'socket.io-client';
import { motion } from 'motion/react';

interface Props {
  socket: Socket;
  roomId: string;
  onBack: () => void;
}

export function BroadcastView({ socket, roomId, onBack }: Props) {
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const peerConnections = useRef<Map<string, RTCPeerConnection>>(new Map());
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    socket.emit('join-room', roomId);

    socket.on('user-joined', (userId: string) => {
      console.log('Receiver joined:', userId);
      if (streamRef.current) {
        createOffer(userId);
      }
    });

    socket.on('answer', async ({ from, answer }) => {
      const pc = peerConnections.current.get(from);
      if (pc) {
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
      }
    });

    socket.on('ice-candidate', async ({ from, candidate }) => {
      const pc = peerConnections.current.get(from);
      if (pc) {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      }
    });

    return () => {
      stopBroadcast();
      socket.off('user-joined');
      socket.off('answer');
      socket.off('ice-candidate');
    };
  }, [roomId]);

  const createOffer = async (userId: string) => {
    if (!streamRef.current) return;

    const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });

    peerConnections.current.set(userId, pc);

    streamRef.current.getTracks().forEach(track => pc.addTrack(track, streamRef.current!));

    pc.onicecandidate = (event) => {
        if (event.candidate) {
            socket.emit('ice-candidate', { roomId, candidate: event.candidate, to: userId });
        }
    };

    pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
            peerConnections.current.delete(userId);
        }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socket.emit('offer', { roomId, offer, to: userId });
  };

  const startBroadcast = async () => {
    try {
      setError(null);
      
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        throw new Error('BROWSER_UNSUPPORTED');
      }

      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      streamRef.current = stream;
      setIsBroadcasting(true);

      // Notify anyone already in the room that we are starting
      socket.emit('stream-ready', { roomId });

      stream.getVideoTracks()[0].onended = () => {
         stopBroadcast();
      };

    } catch (err: any) {
      console.error('Error starting broadcast:', err);
      if (err.message === 'BROWSER_UNSUPPORTED') {
        setError('Your browser does not support screen sharing. Please open this app in SAFARI on iOS or in a NEW TAB if you are in the preview.');
      } else {
        setError('Could not access screen. Ensure you accepted the permission and are on a secure connection (HTTPS).');
      }
    }
  };

  const stopBroadcast = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    peerConnections.current.forEach(pc => pc.close());
    peerConnections.current.clear();
    
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsBroadcasting(false);
  };

  const copyRoomId = () => {
    navigator.clipboard.writeText(roomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Studio
        </button>
        <div className="flex items-center gap-3">
           <div className="bg-[#141414] border border-slate-800 rounded-lg px-4 py-2 flex items-center gap-3">
             <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest">Room ID</span>
             <span className="font-mono font-bold text-orange-500 select-all">{roomId}</span>
             <button onClick={copyRoomId} className="hover:text-orange-500 transition-colors">
               {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
             </button>
           </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3 space-y-4">
           {/* Monitor Preview */}
           <div className="aspect-video bg-black rounded-2xl border-2 border-slate-800 relative overflow-hidden group">
             {isBroadcasting ? (
               <video
                 ref={videoRef}
                 autoPlay
                 playsInline
                 muted
                 className="w-full h-full object-contain"
               />
             ) : (
               <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-slate-600">
                 <Monitor className="w-16 h-16 opacity-20" />
                 <p className="text-sm font-medium">Capture source not initialized</p>
               </div>
             )}

             <div className="absolute top-4 left-4 flex gap-2">
               <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-widest ${isBroadcasting ? 'bg-red-500 text-white' : 'bg-slate-800 text-slate-400'}`}>
                 {isBroadcasting ? 'Live' : 'Off'}
               </span>
               <span className="px-2 py-1 rounded bg-black/50 backdrop-blur-md text-[10px] font-mono text-white/50 uppercase tracking-widest">
                 4K 0.0 MBPS
               </span>
             </div>
           </div>

           {error && (
             <div className="flex flex-col gap-4">
               <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500 text-sm flex items-center gap-3">
                 <Zap className="w-4 h-4" /> {error}
               </div>
               {error.includes('NEW TAB') && (
                 <a 
                   href={window.location.href} 
                   target="_blank" 
                   rel="noopener noreferrer"
                   className="flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-white p-4 rounded-xl font-bold transition-all"
                 >
                   Open in New Tab <Share2 className="w-4 h-4" />
                 </a>
               )}
             </div>
           )}
        </div>

        <div className="space-y-4">
           <div className="bg-[#141414] border border-slate-800 rounded-2xl p-6 h-full flex flex-col">
              <h3 className="text-xs font-mono font-bold text-slate-500 uppercase tracking-widest mb-6">Controls</h3>

              <div className="space-y-4 flex-1">
                {!isBroadcasting ? (
                  <button
                    onClick={startBroadcast}
                    className="w-full bg-orange-500 hover:bg-orange-400 text-black font-bold py-4 rounded-xl flex items-center justify-center gap-3 transition-all active:scale-95"
                  >
                    <Monitor className="w-5 h-5" /> Start Screen Capture
                  </button>
                ) : (
                  <button
                    onClick={stopBroadcast}
                    className="w-full bg-red-500 hover:bg-red-400 text-white font-bold py-4 rounded-xl flex items-center justify-center gap-3 transition-all active:scale-95"
                  >
                    <StopCircle className="w-5 h-5" /> Stop Broadcast
                  </button>
                )}

                <div className="pt-4 border-t border-slate-800 space-y-4">
                   <div className="flex items-center justify-between text-xs">
                     <span className="text-slate-500">Connections</span>
                     <span className="flex items-center gap-1.5 text-slate-300"><Users className="w-3.5 h-3.5" /> 0</span>
                   </div>
                   <div className="flex items-center justify-between text-xs">
                     <span className="text-slate-500">Latency</span>
                     <span className="text-slate-300 font-mono">12ms</span>
                   </div>
                   <div className="flex items-center justify-between text-xs">
                     <span className="text-slate-500">Dropped Frames</span>
                     <span className="text-slate-300 font-mono">0</span>
                   </div>
                </div>
              </div>

              <div className="mt-auto pt-6 text-[10px] text-slate-600 uppercase leading-relaxed font-mono">
                Ensure you are on the same Wi-Fi network as the receiver for best performance.
              </div>
           </div>
        </div>
      </div>
    </div>
  );
}
