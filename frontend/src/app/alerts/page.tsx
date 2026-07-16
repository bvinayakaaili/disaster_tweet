"use client";

import { useEffect, useState } from "react";
import { api, getUserRole } from "@/lib/api";
import { Bell, ShieldAlert, CheckCircle2, AlertOctagon, Shield, Clock } from "lucide-react";

interface AlertData {
  id: number;
  event_id?: number;
  post_id: number;
  message: string;
  severity: string;
  is_acknowledged: boolean;
  created_at: string;
}

export default function AlertCenter() {
  const [activeAlerts, setActiveAlerts] = useState<AlertData[]>([]);
  const [historyAlerts, setHistoryAlerts] = useState<AlertData[]>([]);
  const [role, setRole] = useState("Viewer");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const fetchAlerts = () => {
    setLoading(true);
    Promise.all([
      api.alerts.list(false), // unacknowledged
      api.alerts.list(true)   // acknowledged
    ]).then(([active, history]) => {
      setActiveAlerts(active);
      setHistoryAlerts(history);
    }).catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setRole(getUserRole());
    fetchAlerts();

    // WS connection updates
    const handleWsMessage = (e: Event) => {
      const customEvent = e as CustomEvent;
      const packet = customEvent.detail;
      
      // If a new alert was raised by simulator, prepend to activeAlerts
      if (packet.alert) {
        const newAlert: AlertData = packet.alert;
        setActiveAlerts(prev => {
          if (prev.find(a => a.id === newAlert.id)) return prev;
          return [newAlert, ...prev];
        });
      }
      
      // If alert was acknowledged or escalated
      if (packet.type === "ALERT_UPDATE") {
        const updatedAlert: AlertData = packet.data;
        if (updatedAlert.is_acknowledged) {
          // Remove from active, add to history
          setActiveAlerts(prev => prev.filter(a => a.id !== updatedAlert.id));
          setHistoryAlerts(prev => {
            if (prev.find(a => a.id === updatedAlert.id)) return prev;
            return [updatedAlert, ...prev];
          });
        } else {
          // Just update content (e.g. escalated alert)
          setActiveAlerts(prev => prev.map(a => a.id === updatedAlert.id ? updatedAlert : a));
        }
      }
    };

    window.addEventListener("ws-message", handleWsMessage);
    return () => window.removeEventListener("ws-message", handleWsMessage);
  }, []);

  const handleAcknowledge = async (alertId: number) => {
    if (role === "Viewer") return;
    setActionLoading(alertId);
    try {
      await api.alerts.acknowledge(alertId);
      // Local state is automatically refreshed by the WS listener, 
      // but in case WS is down:
      setActiveAlerts(prev => prev.filter(a => a.id !== alertId));
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleEscalate = async (alertId: number) => {
    if (role === "Viewer") return;
    setActionLoading(alertId);
    try {
      await api.alerts.escalate(alertId);
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const getSeverityColor = (severity: string) => {
    if (severity === "Critical") return "bg-red-500/10 border-red-500/30 text-red-500";
    if (severity === "High") return "bg-orange-500/10 border-orange-500/30 text-orange-500";
    return "bg-yellow-500/10 border-yellow-500/30 text-yellow-500";
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Column: Active unacknowledged Alerts */}
      <div className="lg:col-span-7 flex flex-col h-[650px] glass-panel border border-zinc-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-zinc-800 bg-zinc-950/40 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Bell className="h-4.5 w-4.5 text-red-500 animate-bounce" />
            <h3 className="font-bold text-sm text-zinc-150 uppercase tracking-wider">Outstanding Crisis Alarms</h3>
          </div>
          <span className="text-[10px] text-red-400 bg-red-950/40 border border-red-900/30 px-2 py-0.5 rounded font-mono font-semibold">
            {activeAlerts.length} Action Needed
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {loading ? (
            <div className="h-full flex items-center justify-center text-zinc-500">
              <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-red-500"></div>
            </div>
          ) : activeAlerts.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-zinc-500 text-xs p-6 text-center space-y-2">
              <CheckCircle2 className="h-8 w-8 text-zinc-650" />
              <span>All active crisis threats acknowledged and resolved.</span>
            </div>
          ) : (
            activeAlerts.map((alert) => (
              <div
                key={alert.id}
                className={`p-4 rounded-lg border flex flex-col justify-between space-y-4 md:flex-row md:space-y-0 md:space-x-4 items-start md:items-center ${
                  getSeverityColor(alert.severity)
                }`}
              >
                <div className="flex items-start space-x-3 text-xs text-left">
                  <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold leading-relaxed text-zinc-200">{alert.message}</p>
                    <span className="text-[9.5px] text-zinc-500 font-mono block mt-1.5 flex items-center space-x-1">
                      <Clock className="h-3 w-3" />
                      <span>{new Date(alert.created_at).toLocaleString()}</span>
                      {alert.event_id && (
                        <>
                          <span>•</span>
                          <span className="underline font-bold text-zinc-400">Cluster ID: #{alert.event_id}</span>
                        </>
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex space-x-2 shrink-0 w-full md:w-auto">
                  {role !== "Viewer" ? (
                    <>
                      <button
                        onClick={() => handleAcknowledge(alert.id)}
                        disabled={actionLoading === alert.id}
                        className="flex-1 md:flex-initial bg-zinc-900 hover:bg-zinc-800 text-white text-[10.5px] font-bold px-3 py-1.5 rounded border border-zinc-800 hover:border-zinc-700 cursor-pointer transition"
                      >
                        Acknowledge
                      </button>
                      {alert.severity !== "Critical" && (
                        <button
                          onClick={() => handleEscalate(alert.id)}
                          disabled={actionLoading === alert.id}
                          className="flex-1 md:flex-initial bg-red-650 hover:bg-red-700 text-white text-[10.5px] font-bold px-3 py-1.5 rounded cursor-pointer transition"
                        >
                          Escalate
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="text-[10px] text-zinc-500 bg-zinc-900 border border-zinc-850 px-2.5 py-1.5 rounded flex items-center space-x-1 w-full md:w-auto">
                      <Shield className="h-3.5 w-3.5" />
                      <span>Viewer View</span>
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Right Column: Alerts History */}
      <div className="lg:col-span-5 flex flex-col h-[650px] glass-panel border border-zinc-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-zinc-800 bg-zinc-950/40 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="h-4.5 w-4.5 text-zinc-400" />
            <h3 className="font-bold text-sm text-zinc-150 uppercase tracking-wider">Resolved Alerts History</h3>
          </div>
          <span className="text-[10px] text-zinc-500 font-mono">Archive logs</span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <div className="h-full flex items-center justify-center text-zinc-500">
              <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-zinc-500"></div>
            </div>
          ) : historyAlerts.length === 0 ? (
            <div className="h-full flex items-center justify-center text-zinc-600 text-xs">
              No historical alerts archived.
            </div>
          ) : (
            historyAlerts.map((alert) => (
              <div key={alert.id} className="p-3 bg-zinc-900/10 border border-zinc-900 rounded-lg text-left text-xs text-zinc-400 space-y-2">
                <p className="leading-snug">"{alert.message}"</p>
                <div className="flex items-center justify-between text-[9px] text-zinc-500 pt-1 border-t border-zinc-900/50">
                  <span>Severity: <strong className="uppercase text-zinc-450">{alert.severity}</strong></span>
                  <span className="font-mono">{new Date(alert.created_at).toLocaleTimeString()}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
