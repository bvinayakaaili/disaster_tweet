"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { api, getAuthToken } from "@/lib/api";
import { Lock, Globe, ShieldAlert } from "lucide-react";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isWsConnected, setIsWsConnected] = useState(false);
  const [unacknowledgedAlertsCount, setUnacknowledgedAlertsCount] = useState(0);
  const [loading, setLoading] = useState(true);

  // Authentication State Variables
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [usernameInput, setUsernameInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [roleInput, setRoleInput] = useState("Viewer");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const isLandingPage = pathname === "/";

  // Check auth status
  useEffect(() => {
    const token = getAuthToken();
    if (token) {
      setIsAuthenticated(true);
    } else {
      setIsAuthenticated(false);
    }
    setLoading(false);
  }, [pathname]);

  // WebSocket Connection Lifecycle
  useEffect(() => {
    if (!isAuthenticated || isLandingPage) return;

    let ws: WebSocket;
    let reconnectTimeout: NodeJS.Timeout;

    const connectWs = () => {
      try {
        const wsUrl = api.getWsUrl();
        ws = new WebSocket(wsUrl);

        ws.onopen = () => {
          setIsWsConnected(true);
          console.log("[WebSocket Client] Connected to backend.");
        };

        ws.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data);
            
            // Dispatch a custom event so child pages can subscribe locally
            window.dispatchEvent(new CustomEvent("ws-message", { detail: payload }));

            // Update alert counter if metrics are bundled
            if (payload.metrics) {
              setUnacknowledgedAlertsCount(payload.metrics.unacknowledged_alerts);
            }
          } catch (err) {
            console.error("[WebSocket Client] Error parsing packet:", err);
          }
        };

        ws.onclose = () => {
          setIsWsConnected(false);
          console.log("[WebSocket Client] Disconnected. Reconnecting in 5 seconds...");
          reconnectTimeout = setTimeout(connectWs, 5000);
        };

        ws.onerror = (err) => {
          console.error("[WebSocket Client] Socket encountered error: ", err);
          ws.close();
        };
      } catch (e) {
        console.error("[WebSocket Client] Instantiation failed:", e);
      }
    };

    connectWs();
    
    // Fetch initial metrics
    api.alerts.list(false)
      .then(res => setUnacknowledgedAlertsCount(res.length))
      .catch(() => {});

    return () => {
      if (ws) ws.close();
      clearTimeout(reconnectTimeout);
    };
  }, [isAuthenticated, isLandingPage]);

  // Auth Handlers
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);

    try {
      if (authMode === "login") {
        await api.auth.login(usernameInput, passwordInput);
        setIsAuthenticated(true);
      } else {
        await api.auth.register(usernameInput, passwordInput, roleInput);
        // Automatically login after successful registration
        await api.auth.login(usernameInput, passwordInput);
        setIsAuthenticated(true);
      }
      
      setUsernameInput("");
      setPasswordInput("");
      router.push("/dashboard");
    } catch (err: any) {
      setAuthError(err.message || "Authentication failed. Please try again.");
    } finally {
      setAuthLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="h-screen bg-zinc-950 flex flex-col items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-red-500"></div>
      </div>
    );
  }

  // Allow landing page to load unconditionally
  if (isLandingPage) {
    return <>{children}</>;
  }

  // If not authenticated, present the login dialog overlay
  if (!isAuthenticated) {
    return (
      <div className="h-screen bg-zinc-950 flex items-center justify-center p-4 relative overflow-hidden">
        {/* Background grids */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f2937_1px,transparent_1px),linear-gradient(to_bottom,#1f2937_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-30"></div>
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] bg-red-500/10 rounded-full blur-[120px]"></div>

        <div className="w-full max-w-md glass-panel p-8 rounded-xl border border-zinc-800 shadow-2xl relative z-10">
          <div className="flex flex-col items-center mb-6">
            <div className="bg-red-500/10 p-3 rounded-xl border border-red-500/30 mb-3">
              <Globe className="h-8 w-8 text-red-500 animate-pulse" />
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight">Crisis Intelligence Engine</h2>
            <p className="text-xs text-zinc-400 mt-1">Multi-modal Disaster Forecasting & Analytics</p>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authError && (
              <div className="p-3 bg-red-950/60 border border-red-900/50 rounded-lg flex items-start space-x-2 text-xs text-red-400">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">Username</label>
              <input
                type="text"
                required
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="e.g. disaster_operator"
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 transition-all duration-200"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">Password</label>
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 transition-all duration-200"
              />
            </div>

            {authMode === "register" && (
              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">Security Role</label>
                <select
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-red-500 transition-all duration-200"
                >
                  <option value="Viewer">Viewer (Read-only)</option>
                  <option value="Responder">Responder (Acknowledge & Triage)</option>
                  <option value="Admin">Admin (Full Control)</option>
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full bg-red-650 hover:bg-red-700 disabled:bg-zinc-800 disabled:text-zinc-500 text-white py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 flex items-center justify-center space-x-2 mt-6 cursor-pointer"
            >
              {authLoading ? (
                <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-white"></div>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  <span>{authMode === "login" ? "Sign In to Control Room" : "Create Security Profile"}</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-zinc-850 text-center">
            <button
              onClick={() => {
                setAuthMode(authMode === "login" ? "register" : "login");
                setAuthError("");
              }}
              className="text-xs text-red-400 hover:text-red-300 font-medium transition-colors"
            >
              {authMode === "login" 
                ? "Request security authorization credentials" 
                : "Return to Secure Login Page"}
            </button>
            <div className="mt-4 text-[10px] text-zinc-650 flex flex-col space-y-1">
              <span>Standard Access: Admin (admin / admin123)</span>
              <span>Standard Access: Responder (responder / responder123)</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex">
      {/* Navigation */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 ml-64">
        {/* Top Header */}
        <Header 
          unacknowledgedAlertsCount={unacknowledgedAlertsCount} 
          isWsConnected={isWsConnected} 
        />

        {/* Dynamic Pages */}
        <main className="flex-1 p-8 mt-16 overflow-y-auto min-h-[calc(100vh-4rem)]">
          {children}
        </main>
      </div>
    </div>
  );
}
