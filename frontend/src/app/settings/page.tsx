"use client";

import { useEffect, useState } from "react";
import { getUsername, getUserRole, api } from "@/lib/api";
import { Settings as SettingsIcon, Volume2, VolumeX, Shield, Link, Database } from "lucide-react";

export default function Settings() {
  const [username, setUsername] = useState("Guest");
  const [role, setRole] = useState("Viewer");
  const [audioEnabled, setAudioEnabled] = useState(false);

  useEffect(() => {
    setUsername(getUsername());
    setRole(getUserRole());
    
    // Audio check
    const soundPref = localStorage.getItem("crisis_audio_alerts");
    setAudioEnabled(soundPref === "true");
  }, []);

  const toggleAudio = () => {
    const nextState = !audioEnabled;
    setAudioEnabled(nextState);
    localStorage.setItem("crisis_audio_alerts", String(nextState));
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 text-left">
      <div className="glass-panel p-6 rounded-xl border border-zinc-800 space-y-6">
        <h3 className="font-bold text-sm text-zinc-150 uppercase tracking-wider flex items-center space-x-2 border-b border-zinc-850 pb-2.5">
          <SettingsIcon className="h-4.5 w-4.5 text-zinc-400" />
          <span>System Configurations</span>
        </h3>

        <div className="space-y-6 text-xs">
          {/* Audio siren toggle */}
          <div className="flex justify-between items-center bg-zinc-900/20 border border-zinc-900 p-4 rounded-lg">
            <div className="space-y-1 pr-6">
              <span className="text-zinc-200 font-bold block text-sm">Critical Warning Audio Sirens</span>
              <p className="text-zinc-500 text-[11px]">
                Triggers an emergency audio alert beep in the browser when high-priority or critical disasters are detected.
              </p>
            </div>
            <button
              onClick={toggleAudio}
              className={`p-3 rounded-lg border transition-all duration-200 cursor-pointer flex items-center justify-center shrink-0 ${
                audioEnabled 
                  ? "bg-red-500/10 border-red-500/30 text-red-500 hover:bg-red-550/20" 
                  : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-850"
              }`}
            >
              {audioEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
            </button>
          </div>

          {/* User profile */}
          <div className="space-y-3">
            <span className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider">Active Security Profile</span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-zinc-900/30 p-3.5 rounded border border-zinc-850 flex items-center space-x-3">
                <Shield className="h-5 w-5 text-zinc-500" />
                <div>
                  <span className="text-zinc-500 block uppercase tracking-wider text-[9px]">Logged Username</span>
                  <strong className="text-zinc-200">{username}</strong>
                </div>
              </div>

              <div className="bg-zinc-900/30 p-3.5 rounded border border-zinc-850 flex items-center space-x-3">
                <Shield className="h-5 w-5 text-red-500 animate-pulse" />
                <div>
                  <span className="text-zinc-500 block uppercase tracking-wider text-[9px]">Security Credentials Role</span>
                  <strong className="text-zinc-200">{role}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Connection API URLs */}
          <div className="space-y-3">
            <span className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider">Platform Connectivity Links</span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-[11px]">
              <div className="bg-zinc-900/30 p-3.5 rounded border border-zinc-850 space-y-1.5">
                <div className="flex items-center space-x-1.5 text-zinc-500">
                  <Link className="h-3.5 w-3.5" />
                  <span>FastAPI HTTP Gateway</span>
                </div>
                <span className="text-zinc-300 block">http://localhost:8000/api/v1</span>
              </div>

              <div className="bg-zinc-900/30 p-3.5 rounded border border-zinc-850 space-y-1.5">
                <div className="flex items-center space-x-1.5 text-zinc-500">
                  <Link className="h-3.5 w-3.5 animate-pulse" />
                  <span>FastAPI Real-Time WebSocket</span>
                </div>
                <span className="text-zinc-300 block">{api.getWsUrl()}</span>
              </div>
            </div>
          </div>

          {/* DB Fallbacks details */}
          <div className="bg-zinc-900/30 border border-zinc-900 p-4 rounded-lg flex items-start space-x-3">
            <Database className="h-5 w-5 text-zinc-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="text-zinc-400 font-bold block">Relational Database Integration</span>
              <p className="text-zinc-550 text-[10.5px] leading-relaxed">
                Adapts out-of-the-box using local SQLAlchemy file sessions on SQLite (`crisis_intelligence.db`) or maps database commands directly to PostgreSQL pools when running within Docker or production environments.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
