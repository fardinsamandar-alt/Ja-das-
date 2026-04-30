/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Monitor, Phone, Share2, Eye, LayoutGrid, Settings, Power, CircleDot, Info, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { io, Socket } from 'socket.io-client';
import { BroadcastView } from './components/BroadcastView';
import { WatchView } from './components/WatchView';

export default function App() {
  const [mode, setMode] = useState<'home' | 'broadcast' | 'watch'>('home');
  const [roomId, setRoomId] = useState<string>('');
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    const newSocket = io();
    setSocket(newSocket);
    return () => {
      newSocket.close();
    };
  }, []);

  const handleStartBroadcast = () => {
    const id = Math.random().toString(36).substring(2, 8).toUpperCase();
    setRoomId(id);
    setMode('broadcast');
  };

  const handleJoinMirror = (id: string) => {
    if (!id) return;
    setRoomId(id.toUpperCase());
    setMode('watch');
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-slate-200 font-sans selection:bg-orange-500/30">
      {/* OBS-style Header */}
      <header className="h-12 border-bottom border-slate-800 bg-[#141414] flex items-center px-4 justify-between select-none">
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 bg-orange-500 rounded-sm flex items-center justify-center">
            <Monitor className="w-4 h-4 text-black font-bold" />
          </div>
          <span className="text-sm font-medium tracking-tight">MIRROR<span className="text-orange-500">LINK</span> STUDIO</span>
          <div className="h-4 w-px bg-slate-700 mx-2" />
          <nav className="flex gap-4 text-xs font-medium text-slate-400">
            <button className="hover:text-white transition-colors cursor-pointer">File</button>
            <button className="hover:text-white transition-colors cursor-pointer">Edit</button>
            <button className="hover:text-white transition-colors cursor-pointer">View</button>
            <button className="hover:text-white transition-colors cursor-pointer">Tools</button>
            <button className="hover:text-white transition-colors cursor-pointer">Help</button>
          </nav>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-slate-500 font-mono uppercase tracking-widest">
          <span className="flex items-center gap-1.5"><CircleDot className="w-2.5 h-2.5" /> Live: {mode !== 'home' ? 'Active' : 'Standby'}</span>
          <span className="flex items-center gap-1.5 text-orange-500/80"><Power className="w-2.5 h-2.5" /> CPU: 0.8%</span>
        </div>
      </header>

      <main className="p-6 max-w-5xl mx-auto">
        <AnimatePresence mode="wait">
          {mode === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mt-12 text-center"
            >
              <div className="mb-8 inline-flex p-4 rounded-full bg-orange-500/10 border border-orange-500/20">
                <Share2 className="w-12 h-12 text-orange-500" />
              </div>
              <h1 className="text-5xl font-bold tracking-tighter mb-4 text-white">
                Mirror your screen <br/> <span className="text-slate-500 italic font-serif">instantly.</span>
              </h1>
              <p className="text-slate-400 max-w-md mx-auto mb-12 text-lg">
                Connect two iPhones or any devices over the same Wi-Fi. No cables, no latency, just pure streaming.
              </p>

              <div className="grid md:grid-cols-2 gap-6 max-w-2xl mx-auto">
                <button
                  onClick={handleStartBroadcast}
                  className="group relative overflow-hidden bg-white text-black p-10 rounded-3xl transition-all hover:scale-[1.02] active:scale-[0.98] border-b-4 border-slate-300 shadow-xl"
                >
                  <div className="flex flex-col items-center gap-6 text-center">
                    <div className="p-4 bg-orange-500 rounded-2xl text-white shadow-lg shadow-orange-500/20">
                      <Share2 className="w-10 h-10" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-black leading-none mb-2 uppercase tracking-tight text-slate-900 font-sans">Share Screen</h3>
                      <p className="text-slate-500 text-sm font-medium">Broadcast this device's screen to others.</p>
                    </div>
                  </div>
                </button>

                <div className="bg-[#141414] border-2 border-slate-800 p-10 rounded-3xl flex flex-col items-center gap-6 transition-all hover:border-orange-500/50 shadow-xl">
                  <div className="p-4 bg-slate-800 rounded-2xl text-orange-500 shadow-lg">
                    <Eye className="w-10 h-10" />
                  </div>
                  <div className="text-center w-full">
                    <h3 className="text-2xl font-black leading-none mb-2 uppercase tracking-tight text-white font-sans">Receive Screen</h3>
                    <p className="text-slate-500 text-sm mb-6 font-medium">Watch another device's screen here.</p>
                    <div className="flex flex-col gap-3">
                       <input
                         type="text"
                         placeholder="ENTER PIN CODE"
                         className="w-full bg-[#0A0A0A] border-2 border-slate-800 rounded-xl px-4 py-4 text-center text-lg font-mono font-bold tracking-[0.2em] focus:outline-none focus:border-orange-500 transition-colors uppercase placeholder:tracking-normal placeholder:text-slate-600"
                         value={roomId}
                         maxLength={6}
                         onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                       />
                       <button
                         onClick={() => handleJoinMirror(roomId)}
                         className="w-full bg-orange-500 text-black py-4 rounded-xl font-black text-sm hover:bg-orange-400 transition-all uppercase tracking-widest shadow-lg shadow-orange-500/20"
                       >
                         Start Receiving
                       </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-16 flex justify-center gap-8 text-xs font-mono text-slate-600 uppercase tracking-widest">
                <div className="flex items-center gap-2"><Phone className="w-3.5 h-3.5" /> Optimized for iOS</div>
                <div className="flex items-center gap-2"><LayoutGrid className="w-3.5 h-3.5" /> P2P Low Latency</div>
                <div className="flex items-center gap-2"><Settings className="w-3.5 h-3.5" /> No App Needed</div>
              </div>
            </motion.div>
          )}

          {mode === 'broadcast' && socket && (
            <motion.div
              key="broadcast"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <BroadcastView socket={socket} roomId={roomId} onBack={() => setMode('home')} />
            </motion.div>
          )}

          {mode === 'watch' && socket && (
            <motion.div
              key="watch"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <WatchView socket={socket} roomId={roomId} onBack={() => setMode('home')} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Info Banner for iOS users */}
      <footer className="fixed bottom-0 left-0 right-0 p-4 bg-orange-500/5 border-t border-orange-500/10 hidden sm:block">
        <div className="max-w-5xl mx-auto flex items-center justify-between text-[11px] text-slate-500">
           <div className="flex items-center gap-2">
             <AlertCircle className="w-3.5 h-3.5 text-orange-500" />
             <p><b>iOS Tip:</b> When broadcasting, ensure Screen Recording is allowed in Control Center for Safari.</p>
           </div>
           <div className="flex gap-4">
             <span>v1.0.4-beta</span>
             <span>Status: Optimized</span>
           </div>
        </div>
      </footer>
    </div>
  );
}
