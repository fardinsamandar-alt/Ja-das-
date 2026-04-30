import React, { useRef, useState, useEffect } from 'react';
import { Eye, ArrowLeft, Wifi, Zap, Maximize, Shield, Camera, Plus, Trash2, Layers, Move, Monitor } from 'lucide-react';
import { Socket } from 'socket.io-client';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

interface Props {
  socket: Socket;
  roomId: string;
  onBack: () => void;
}

interface Source {
  id: string;
  type: 'mirror' | 'camera';
  label: string;
  visible: boolean;
  zOrder: number;
}

export function WatchView({ socket, roomId, onBack }: Props) {
  const [isConnected, setIsConnected] = useState(false);
  const [sources, setSources] = useState<Source[]>([
    { id: 'mirror', type: 'mirror', label: 'Screen Mirror', visible: true, zOrder: 1 }
  ]);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const mirrorVideoRef = useRef<HTMLVideoElement>(null);
  const cameraVideoRef = useRef<HTMLVideoElement>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    socket.emit('join-room', roomId);

    socket.on('offer', async ({ from, offer }) => {
      await handleOffer(offer);
    });

    socket.on('stream-ready', () => {
      socket.emit('join-room', roomId);
    });

    socket.on('ice-candidate', async ({ from, candidate }) => {
      if (peerConnectionRef.current) {
        await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(candidate));
      }
    });

    return () => {
      if (peerConnectionRef.current) peerConnectionRef.current.close();
      if (cameraStream) cameraStream.getTracks().forEach(t => t.stop());
      socket.off('offer');
      socket.off('ice-candidate');
      socket.off('stream-ready');
    };
  }, [roomId]);

  const handleOffer = async (offer: RTCSessionDescriptionInit) => {
    const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });
    peerConnectionRef.current = pc;

    pc.ontrack = (event) => {
        if (mirrorVideoRef.current) {
            mirrorVideoRef.current.srcObject = event.streams[0];
            setIsConnected(true);
        }
    };

    pc.onicecandidate = (event) => {
        if (event.candidate) {
            socket.emit('ice-candidate', { roomId, candidate: event.candidate });
        }
    };

    await pc.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    socket.emit('answer', { roomId, answer });
  };

  const addCameraSource = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      setCameraStream(stream);
      setTimeout(() => {
        if (cameraVideoRef.current) cameraVideoRef.current.srcObject = stream;
      }, 100);
      
      if (!sources.find(s => s.type === 'camera')) {
        setSources([...sources, { id: 'camera', type: 'camera', label: 'My Camera', visible: true, zOrder: 2 }]);
      }
    } catch (err) {
      console.error(err);
      alert("Could not access camera");
    }
  };

  const toggleVisibility = (id: string) => {
    setSources(sources.map(s => s.id === id ? { ...s, visible: !s.visible } : s));
  };

  const removeSource = (id: string) => {
    if (id === 'camera' && cameraStream) {
      cameraStream.getTracks().forEach(t => t.stop());
      setCameraStream(null);
    }
    setSources(sources.filter(s => s.id !== id));
  };

  const triggerAirPlay = () => {
    const video = mirrorVideoRef.current;
    if (video && (video as any).webkitShowPlaybackTargetPicker) {
      (video as any).webkitShowPlaybackTargetPicker();
    } else {
      alert("AirPlay is only supported in Safari on iOS/macOS");
    }
  };

  const toggleFullScreen = () => {
    if (canvasRef.current?.requestFullscreen) {
      canvasRef.current.requestFullscreen();
    }
  };

  return (
    <div className="flex flex-col gap-4 h-[calc(100vh-140px)]">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Studio
        </button>
        <div className="flex items-center gap-2">
          <button 
            onClick={triggerAirPlay}
            className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-[10px] font-bold uppercase tracking-widest text-white transition-all shadow-lg"
          >
            <Wifi className="w-3.5 h-3.5 text-blue-400" /> AirPlay
          </button>
          <div className="px-3 py-1.5 bg-green-500/10 border border-green-500/20 rounded-lg flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-slate-700'}`} />
            <span className="text-[10px] font-mono text-green-500 uppercase tracking-widest">{isConnected ? 'Source Live' : 'Waiting'}</span>
          </div>
        </div>
      </div>

      <div className="flex-1 grid lg:grid-cols-4 gap-6 min-h-0">
        {/* Main Canvas Area (OBS Preview) */}
        <div className="lg:col-span-3 bg-[#050505] rounded-2xl border-2 border-slate-800 relative overflow-hidden flex items-center justify-center shadow-2xl" ref={canvasRef}>
          {/* Canvas Background Grid */}
          <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '20px 20px' }} />
          
          <div className="relative w-full h-full">
            {/* Mirror Source */}
            <AnimatePresence>
              {sources.find(s => s.id === 'mirror')?.visible && (
                <motion.div 
                  drag
                  dragMomentum={false}
                  dragConstraints={canvasRef}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="absolute inset-0"
                >
                  {isConnected ? (
                    <video 
                      ref={mirrorVideoRef} 
                      autoPlay 
                      playsInline 
                      className="w-full h-full object-contain pointer-events-none"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-4 text-slate-700 font-mono text-xs">
                      <Wifi className="w-12 h-12 opacity-20 animate-pulse" />
                      AWAITING SIGNAL FROM ROOM {roomId}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Camera Source Overlay */}
            <AnimatePresence>
              {sources.find(s => s.id === 'camera')?.visible && (
                <motion.div 
                  drag
                  dragMomentum={false}
                  dragConstraints={canvasRef}
                  initial={{ width: 220, height: 160, x: 20, y: 20 }}
                  className="absolute z-20 group"
                  style={{ width: 220, height: 160 }}
                >
                   <div className="relative w-full h-full bg-black rounded-xl border-2 border-orange-500 shadow-2xl overflow-hidden">
                      <video 
                        ref={cameraVideoRef} 
                        autoPlay 
                        playsInline 
                        muted 
                        className="w-full h-full object-cover pointer-events-none"
                      />
                      <div className="absolute top-2 left-2 px-1.5 py-0.5 bg-orange-500 text-[8px] font-black uppercase text-black rounded">Local Cam</div>
                      <div className="absolute inset-0 border-2 border-transparent group-hover:border-white/20 transition-colors pointer-events-none" />
                   </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {!isConnected && !cameraStream && (
             <div className="absolute inset-0 pointer-events-none border-2 border-dashed border-slate-800 m-8 rounded-xl flex items-center justify-center">
                <span className="text-slate-800 font-mono text-[10px] tracking-[0.5em] uppercase">Studio Preview Area</span>
             </div>
          )}
        </div>

        {/* Console / Controls */}
        <div className="flex flex-col gap-4 overflow-hidden">
          {/* Sources Panel */}
          <div className="bg-[#141414] border border-slate-800 rounded-2xl flex-1 flex flex-col min-h-0 shadow-lg">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-500">Sources</h3>
              <button 
                onClick={addCameraSource}
                className="p-1.5 hover:bg-slate-800 rounded-lg text-orange-500 transition-colors"
                title="Add Camera"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
              {sources.map(source => (
                <div key={source.id} className="group flex items-center gap-3 p-3 bg-slate-800/20 hover:bg-slate-800/50 rounded-xl border border-transparent hover:border-slate-700 transition-all">
                  <div className="w-8 h-8 rounded-lg bg-black flex items-center justify-center text-slate-500">
                    {source.type === 'mirror' ? <Monitor className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
                  </div>
                  <div className="flex-1 min-w-0 text-left">
                    <p className="text-[11px] font-bold text-slate-300 truncate">{source.label}</p>
                    <p className="text-[9px] text-slate-500 uppercase tracking-tighter">Overlay Active</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => toggleVisibility(source.id)} className={cn("p-1.5 rounded-md transition-colors", source.visible ? "text-orange-500 hover:bg-orange-500/10" : "text-slate-600 hover:bg-slate-700")}>
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    {source.id !== 'mirror' && (
                      <button onClick={() => removeSource(source.id)} className="p-1.5 text-slate-600 hover:text-red-500 hover:bg-red-500/10 rounded-md transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {sources.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center gap-2 opacity-20 py-10">
                   <Layers className="w-8 h-8" />
                   <span className="text-[10px] font-mono">No sources</span>
                </div>
              )}
            </div>
          </div>

          {/* Mixer / Stats */}
          <div className="bg-[#141414] border border-slate-800 rounded-2xl p-4 space-y-3">
             <div className="flex items-center justify-between">
                <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Studio Output</span>
                <span className="text-[9px] font-mono text-orange-500">{isConnected ? 'LIVE' : 'IDLE'}</span>
             </div>
             <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: "0%" }}
                  animate={{ width: isConnected ? "100%" : "0%" }}
                  className="h-full bg-orange-500"
                />
             </div>
             <div className="grid grid-cols-2 gap-2">
                <button 
                  onClick={toggleFullScreen}
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-[9px] font-bold text-white uppercase tracking-widest flex items-center justify-center gap-2 transition-colors"
                >
                  <Maximize className="w-3 h-3" /> Full
                </button>
                <div className="px-3 py-2 bg-black border border-slate-800 rounded-lg text-[9px] font-mono text-slate-500 uppercase flex items-center justify-center gap-2">
                  <Shield className="w-3 h-3 text-green-500" /> P2P
                </div>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}
