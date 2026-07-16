"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Bell, Wifi, WifiOff, Clock, HelpCircle, Activity } from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/api";

interface HeaderProps {
  unacknowledgedAlertsCount?: number;
  isWsConnected?: boolean;
}

export default function Header({ unacknowledgedAlertsCount = 0, isWsConnected = true }: HeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [timeStr, setTimeStr] = useState("");
  const [alertCount, setAlertCount] = useState(unacknowledgedAlertsCount);
  const [mode, setMode] = useState<string>("simulation");

  // Derive title from pathname
  const getPageTitle = () => {
    if (pathname === "/dashboard") return "Live Monitoring Dashboard";
    if (pathname === "/explorer") return "Incident Explorer";
    if (pathname === "/events") return "Event Intelligence Dashboard";
    if (pathname === "/geography") return "Geospatial Analytics Map";
    if (pathname === "/trends") return "Historical Trends & Analytics";
    if (pathname === "/alerts") return "Crisis Alert Center";
    if (pathname === "/model-insights") return "AI Pipeline & Explainability";
    if (pathname === "/admin") return "Platform Administration Panel";
    if (pathname === "/settings") return "System Configuration Settings";
    return "Crisis Intelligence Control Center";
  };

  useEffect(() => {
    // Clock ticked locally
    const timer = setInterval(() => {
      const d = new Date();
      setTimeStr(d.toLocaleTimeString("en-US", { hour12: false }) + " UTC");
    }, 1000);

    // Initial alert fetch
    api.alerts.list(false)
      .then(res => setAlertCount(res.length))
      .catch(() => {});

    // Fetch active mode
    api.system.getMode()
      .then(data => setMode(data.mode))
      .catch(console.error);

    // Sync mode status if updated from another page/component
    const handleModeChanged = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail && customEvent.detail.mode) {
        setMode(customEvent.detail.mode);
      }
    };
    window.addEventListener("system-mode-changed", handleModeChanged);

    return () => {
      clearInterval(timer);
      window.removeEventListener("system-mode-changed", handleModeChanged);
    };
  }, [pathname]);

  // Hook for updates on alertCount parameter
  useEffect(() => {
    if (unacknowledgedAlertsCount !== undefined) {
      setAlertCount(unacknowledgedAlertsCount);
    }
  }, [unacknowledgedAlertsCount]);

  const handleModeChange = async (newMode: string) => {
    if (mode === newMode) return;
    try {
      const data = await api.system.setMode(newMode);
      setMode(data.mode);
      window.dispatchEvent(new CustomEvent("system-mode-changed", { detail: { mode: data.mode } }));
    } catch (err: any) {
      alert(err.message || "Failed to switch dynamic ingestion mode.");
    }
  };

  return (
    <header className="h-16 border-b border-zinc-800 bg-zinc-950 flex items-center justify-between px-8 fixed top-0 right-0 left-64 z-20">
      {/* Route Title */}
      <div>
        <h2 className="text-sm font-semibold tracking-wider text-white uppercase">{getPageTitle()}</h2>
      </div>

      {/* Control Widgets */}
      <div className="flex items-center space-x-6 text-sm">
        {/* Dynamic Ingestion Mode Selector */}
        <div className="flex items-center space-x-1 bg-zinc-900 border border-zinc-850 p-0.5 rounded-full">
          <button
            onClick={() => handleModeChange("simulation")}
            className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all duration-200 cursor-pointer ${
              mode === "simulation"
                ? "bg-blue-600/15 text-blue-400 border border-blue-500/20 shadow-sm font-semibold"
                : "text-zinc-500 hover:text-zinc-300 border border-transparent"
            }`}
          >
            Simulation
          </button>
          <button
            onClick={() => handleModeChange("newsapi")}
            className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all duration-200 cursor-pointer ${
              mode === "newsapi"
                ? "bg-green-600/15 text-green-400 border border-green-500/20 shadow-sm font-semibold"
                : "text-zinc-500 hover:text-zinc-300 border border-transparent"
            }`}
          >
            NewsAPI
          </button>
        </div>

        {/* Network Connectivity */}
        <div className="flex items-center space-x-2">
          {isWsConnected ? (
            <div className="flex items-center space-x-1.5 text-xs text-green-400 bg-green-500/5 border border-green-500/20 px-2.5 py-1 rounded-md">
              <Wifi className="h-3 w-3" />
              <span>WS Connected</span>
            </div>
          ) : (
            <div className="flex items-center space-x-1.5 text-xs text-amber-500 bg-amber-500/5 border border-amber-500/20 px-2.5 py-1 rounded-md">
              <WifiOff className="h-3 w-3 text-amber-500 animate-pulse" />
              <span>WS Reconnecting</span>
            </div>
          )}
        </div>

        {/* Time clock */}
        <div className="flex items-center space-x-2 text-zinc-400 font-mono text-xs">
          <Clock className="h-3.5 w-3.5 text-zinc-500" />
          <span>{timeStr || "00:00:00 UTC"}</span>
        </div>

        {/* Alerts Bell Notifications */}
        <Link 
          href="/alerts" 
          className="relative text-zinc-400 hover:text-white p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-850 border border-zinc-800/80 transition-all duration-200"
        >
          <Bell className="h-4 w-4" />
          {alertCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 bg-red-650 text-white font-bold text-[9px] h-4 min-w-4 flex items-center justify-center rounded-full px-1 border border-zinc-950 animate-bounce">
              {alertCount}
            </span>
          )}
        </Link>
      </div>
    </header>
  );
}
