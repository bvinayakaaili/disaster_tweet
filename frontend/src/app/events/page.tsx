"use client";

import { useEffect, useState } from "react";
import { api, getUserRole } from "@/lib/api";
import { Layers, CheckCircle2, ChevronRight, AlertOctagon, Shield, Clock } from "lucide-react";

interface EventData {
  id: number;
  name: string;
  category: string;
  severity: string;
  status: string;
  latitude?: number;
  longitude?: number;
  created_at: string;
  updated_at: string;
  post_count?: number;
}

interface PostData {
  id: number;
  text: string;
  username: string;
  created_at: string;
  prediction?: {
    severity: string;
    fused_confidence: number;
  };
}

export default function Events() {
  const [events, setEvents] = useState<EventData[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<EventData | null>(null);
  const [associatedPosts, setAssociatedPosts] = useState<PostData[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [role, setRole] = useState("Viewer");
  const [actionLoading, setActionLoading] = useState(false);

  const fetchEventsList = () => {
    setLoadingEvents(true);
    api.events.list()
      .then((data) => {
        setEvents(data);
        if (data.length > 0 && !selectedEvent) {
          // Auto select first event
          handleSelectEvent(data[0]);
        }
      })
      .catch(console.error)
      .finally(() => setLoadingEvents(false));
  };

  useEffect(() => {
    setRole(getUserRole());
    fetchEventsList();

    // WS Event handler to keep cluster updates fresh
    const handleWsMessage = (e: Event) => {
      const customEvent = e as CustomEvent;
      const packet = customEvent.detail;
      
      if (packet.type === "EVENT_UPDATE") {
        const updatedEvent: EventData = packet.data;
        setEvents(prev => prev.map(ev => ev.id === updatedEvent.id ? updatedEvent : ev));
        if (selectedEvent && selectedEvent.id === updatedEvent.id) {
          setSelectedEvent(updatedEvent);
        }
      } else if (packet.type === "NEW_POST" && packet.event) {
        // A new post spawned or updated a cluster, refresh the list
        fetchEventsList();
      }
    };

    window.addEventListener("ws-message", handleWsMessage);
    return () => window.removeEventListener("ws-message", handleWsMessage);
  }, []);

  const handleSelectEvent = (event: EventData) => {
    setSelectedEvent(event);
    setLoadingPosts(true);
    api.events.posts(event.id)
      .then((data) => {
        setAssociatedPosts(data);
      })
      .catch(console.error)
      .finally(() => setLoadingPosts(false));
  };

  const handleResolveEvent = async (eventId: number) => {
    if (role === "Viewer") return;
    setActionLoading(true);
    try {
      await api.events.update(eventId, { status: "Resolved" });
      // Update local state details
      if (selectedEvent && selectedEvent.id === eventId) {
        setSelectedEvent({ ...selectedEvent, status: "Resolved" });
      }
      fetchEventsList();
    } catch (err) {
      console.error("Could not resolve event:", err);
    } finally {
      setActionLoading(false);
    }
  };

  const getSeverityColor = (severity: string) => {
    if (severity === "Critical") return "text-red-500 bg-red-950/20 border-red-900/30";
    if (severity === "High") return "text-orange-400 bg-orange-950/20 border-orange-900/30";
    if (severity === "Medium") return "text-yellow-400 bg-yellow-950/20 border-yellow-900/30";
    return "text-zinc-400 bg-zinc-800/40 border-zinc-700";
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Column: Events List */}
      <div className="lg:col-span-5 glass-panel border border-zinc-800 rounded-xl flex flex-col h-[650px] overflow-hidden">
        <div className="p-4 border-b border-zinc-800 bg-zinc-950/40 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Layers className="h-4.5 w-4.5 text-zinc-400" />
            <h3 className="font-bold text-sm text-zinc-150 uppercase tracking-wider">Active Event Clusters</h3>
          </div>
          <span className="text-[10px] text-zinc-500 font-mono">DBSCAN resolved</span>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-zinc-900/50 p-2 space-y-2">
          {loadingEvents ? (
            <div className="h-full flex items-center justify-center text-zinc-500 text-sm">
              <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-red-500 mx-auto"></div>
            </div>
          ) : events.length === 0 ? (
            <div className="h-full flex items-center justify-center text-zinc-500 text-sm text-center p-6">
              No active events found. Connect to simulator to generate clusters.
            </div>
          ) : (
            events.map((event) => {
              const isSelected = selectedEvent?.id === event.id;
              const isResolved = event.status === "Resolved";
              return (
                <div
                  key={event.id}
                  onClick={() => handleSelectEvent(event)}
                  className={`p-3.5 rounded-lg border text-left cursor-pointer transition-all duration-200 ${
                    isSelected 
                      ? "bg-zinc-900 border-zinc-700 text-white" 
                      : "bg-zinc-900/20 border-zinc-850 hover:bg-zinc-900/40 text-zinc-300"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-bold text-xs leading-snug">{event.name}</h4>
                      <span className="text-[10px] text-zinc-500 font-mono block mt-1">
                        Centroid: {event.latitude?.toFixed(3)}, {event.longitude?.toFixed(3)}
                      </span>
                    </div>
                    <span className={`text-[8.5px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider ${
                      isResolved ? "bg-green-950 text-green-400 border border-green-900/50" : "bg-red-950 text-red-400 border border-red-900/50"
                    }`}>
                      {event.status}
                    </span>
                  </div>

                  <div className="flex items-center justify-between mt-3.5 pt-2.5 border-t border-zinc-900 text-[10px] text-zinc-500">
                    <span className={`px-2 py-0.5 rounded font-bold uppercase border ${getSeverityColor(event.severity)}`}>
                      {event.severity}
                    </span>
                    <span>Reports grouped: <strong className="text-zinc-300 font-mono">{event.post_count}</strong></span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Column: Selected Cluster Details & Reports list */}
      <div className="lg:col-span-7 flex flex-col h-[650px] space-y-6">
        {selectedEvent ? (
          <>
            {/* Event Summary Box */}
            <div className="glass-panel p-5 rounded-xl border border-zinc-800 space-y-4">
              <div className="flex items-start justify-between border-b border-zinc-800 pb-3">
                <div>
                  <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-semibold block">Disaster Cluster Centroid Details</span>
                  <h3 className="text-base font-bold text-white mt-1">{selectedEvent.name}</h3>
                </div>

                {selectedEvent.status === "Active" && role !== "Viewer" && (
                  <button
                    onClick={() => handleResolveEvent(selectedEvent.id)}
                    disabled={actionLoading}
                    className="bg-green-750 hover:bg-green-750 disabled:bg-zinc-850 text-white px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 flex items-center space-x-1 border border-green-700/20 cursor-pointer shadow"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Resolve Threat</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                <div className="bg-zinc-900/30 p-2.5 rounded border border-zinc-850">
                  <span className="text-zinc-500 block uppercase tracking-wider text-[9px]">Cluster Category</span>
                  <strong className="text-zinc-300 mt-1 block">{selectedEvent.category}</strong>
                </div>
                <div className="bg-zinc-900/30 p-2.5 rounded border border-zinc-850">
                  <span className="text-zinc-500 block uppercase tracking-wider text-[9px]">Calculated Centroid</span>
                  <strong className="text-zinc-300 mt-1 block font-mono">
                    {selectedEvent.latitude?.toFixed(4)}, {selectedEvent.longitude?.toFixed(4)}
                  </strong>
                </div>
                <div className="bg-zinc-900/30 p-2.5 rounded border border-zinc-850">
                  <span className="text-zinc-500 block uppercase tracking-wider text-[9px]">Active Severity</span>
                  <strong className="text-zinc-300 mt-1 block uppercase">{selectedEvent.severity}</strong>
                </div>
                <div className="bg-zinc-900/30 p-2.5 rounded border border-zinc-850">
                  <span className="text-zinc-500 block uppercase tracking-wider text-[9px]">Created Time</span>
                  <strong className="text-zinc-300 mt-1 block">
                    {new Date(selectedEvent.created_at).toLocaleDateString()}
                  </strong>
                </div>
              </div>
            </div>

            {/* Reports List grouped inside event */}
            <div className="glass-panel border border-zinc-800 rounded-xl flex-1 flex flex-col overflow-hidden">
              <div className="p-4 border-b border-zinc-800 bg-zinc-950/40 flex items-center justify-between">
                <h4 className="font-bold text-xs text-zinc-355 uppercase tracking-wider">Reports Aggregated in this Cluster</h4>
                <span className="text-[10px] text-zinc-500 font-mono">Count: {associatedPosts.length}</span>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-zinc-900/60 p-3 space-y-2">
                {loadingPosts ? (
                  <div className="h-full flex items-center justify-center">
                    <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-red-500"></div>
                  </div>
                ) : associatedPosts.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-zinc-500 text-xs">
                    No posts linked to this event.
                  </div>
                ) : (
                  associatedPosts.map((post) => (
                    <div key={post.id} className="p-3.5 bg-zinc-900/20 border border-zinc-850 rounded-lg space-y-2">
                      <div className="flex justify-between items-center text-xs text-zinc-500">
                        <span className="font-semibold text-zinc-400">@{post.username}</span>
                        <span className="font-mono flex items-center space-x-1">
                          <Clock className="h-3 w-3" />
                          <span>{new Date(post.created_at).toLocaleTimeString()}</span>
                        </span>
                      </div>
                      <p className="text-zinc-300 text-xs leading-relaxed">"{post.text}"</p>
                      
                      {post.prediction && (
                        <div className="flex items-center space-x-4 text-[9px] pt-1 text-zinc-550 border-t border-zinc-900/50">
                          <span>Report Severity: <strong className="text-zinc-400 uppercase">{post.prediction.severity}</strong></span>
                          <span>Confidence: <strong className="text-zinc-400">{(post.prediction.fused_confidence * 100).toFixed(0)}%</strong></span>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="glass-panel border border-zinc-800 rounded-xl h-full flex flex-col items-center justify-center text-zinc-500 text-sm p-8">
            <Layers className="h-10 w-10 text-zinc-650 mb-3 animate-pulse" />
            <span>Select an event cluster from the left panel to inspect detailed telemetry.</span>
          </div>
        )}
      </div>
    </div>
  );
}
