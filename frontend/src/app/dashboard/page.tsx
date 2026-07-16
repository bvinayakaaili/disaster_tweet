"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { 
  AlertTriangle, 
  Layers, 
  ShieldAlert, 
  Activity, 
  MessageSquare,
  Sparkles,
  ChevronRight
} from "lucide-react";
import { api } from "@/lib/api";

// Dynamically import Map component to prevent server-side window errors
const Map = dynamic(() => import("@/components/Map"), { ssr: false });

interface PostData {
  id: number;
  text: string;
  source: string;
  username: string;
  location_name?: string;
  latitude?: number;
  longitude?: number;
  created_at: string;
  event_id?: number;
  images?: Array<{ file_path: string; predicted_class?: string; confidence?: number }>;
  prediction?: {
    nlp_category: string;
    nlp_confidence: number;
    cv_category?: string;
    cv_confidence?: number;
    fused_category: string;
    fused_confidence: number;
    severity: string;
    is_disaster: boolean;
  };
}

interface Metrics {
  total_posts: number;
  disaster_posts: number;
  active_events: number;
  unacknowledged_alerts: number;
  avg_confidence: number;
}

export default function Dashboard() {
  const [metrics, setMetrics] = useState<Metrics>({
    total_posts: 0,
    disaster_posts: 0,
    active_events: 0,
    unacknowledged_alerts: 0,
    avg_confidence: 0.0,
  });

  const [posts, setPosts] = useState<PostData[]>([]);
  const [selectedPost, setSelectedPost] = useState<PostData | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number]>([37.7749, -122.4194]); // default SF
  const [mapZoom, setMapZoom] = useState(4);

  // NewsAPI/Simulation mode status state
  const [mode, setMode] = useState<string>("simulation");
  const [lastRefreshTime, setLastRefreshTime] = useState<string | null>(null);
  const [articlesProcessed, setArticlesProcessed] = useState<number>(0);
  const [activeEvents, setActiveEvents] = useState<number>(0);

  useEffect(() => {
    // 1. Fetch initial statistics
    api.analytics.summary().then((data) => {
      setMetrics({
        total_posts: data.total_posts,
        disaster_posts: data.disaster_posts,
        active_events: data.active_events,
        unacknowledged_alerts: data.unacknowledged_alerts,
        avg_confidence: data.avg_confidence || 0.85,
      });
    }).catch(console.error);

    // 2. Fetch initial posts
    api.posts.list({ limit: 15 }).then((data: any) => {
      setPosts(data);
      // Center map on the latest crisis post if available
      const latestCrisis = data.find((p: PostData) => p.prediction?.is_disaster && p.latitude && p.longitude);
      if (latestCrisis && latestCrisis.latitude && latestCrisis.longitude) {
        setMapCenter([latestCrisis.latitude, latestCrisis.longitude]);
        setMapZoom(6);
      }
    }).catch(console.error);

    // 3. Listen to WS events from MainLayout
    const handleWsMessage = (e: Event) => {
      const customEvent = e as CustomEvent;
      const packet = customEvent.detail;

      if (packet.type === "NEW_POST") {
        const newPost: PostData = packet.data;
        
        // Add to active posts scrolling feed
        setPosts((prev) => {
          // Prevent duplicates by ID
          if (prev.some((p) => p.id === newPost.id)) {
            return prev;
          }
          const updated = [newPost, ...prev];
          return updated.slice(0, 15);
        });

        // Pan map to new crisis point
        if (newPost.prediction?.is_disaster && newPost.latitude && newPost.longitude) {
          setMapCenter([newPost.latitude, newPost.longitude]);
          setMapZoom(7);
        }

        // Update dashboard dials if metrics are attached
        if (packet.metrics) {
          setMetrics({
            total_posts: packet.metrics.total_posts,
            disaster_posts: packet.metrics.disaster_posts,
            active_events: packet.metrics.active_events,
            unacknowledged_alerts: packet.metrics.unacknowledged_alerts,
            avg_confidence: 0.86, // seeded default
          });
        }
      }
    };

    // 4. Fetch system ingestion status
    const fetchSystemStatus = () => {
      api.system.getMode().then((data) => {
        setMode(data.mode);
        setLastRefreshTime(data.last_refresh_time);
        setArticlesProcessed(data.articles_processed);
        setActiveEvents(data.active_events);
      }).catch(console.error);
    };

    fetchSystemStatus();

    // Poll status periodically (every 10s)
    const pollInterval = setInterval(fetchSystemStatus, 10000);

    // Sync status if mode changes in Header selector
    const handleModeChanged = () => {
      fetchSystemStatus();
    };

    window.addEventListener("ws-message", handleWsMessage);
    window.addEventListener("system-mode-changed", handleModeChanged);

    return () => {
      window.removeEventListener("ws-message", handleWsMessage);
      window.removeEventListener("system-mode-changed", handleModeChanged);
      clearInterval(pollInterval);
    };
  }, []);

  // Map markers generator
  const getMapMarkers = () => {
    return posts
      .filter((p) => p.prediction?.is_disaster && p.latitude && p.longitude)
      .map((p) => ({
        id: p.id,
        lat: p.latitude!,
        lng: p.longitude!,
        title: p.text.length > 50 ? p.text.substring(0, 50) + "..." : p.text,
        category: p.prediction!.fused_category,
        severity: p.prediction!.severity,
        location_name: p.location_name
      }));
  };

  const getSeverityBadgeColor = (severity: string) => {
    if (severity === "Critical") return "bg-red-950 text-red-400 border-red-900/50";
    if (severity === "High") return "bg-orange-950 text-orange-400 border-orange-900/50";
    if (severity === "Medium") return "bg-yellow-950 text-yellow-400 border-yellow-900/50";
    return "bg-zinc-800 text-zinc-400 border-zinc-700";
  };

  const formatLastRefreshTime = (isoString: string | null) => {
    if (!isoString) return "N/A";
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString("en-US", { hour12: false });
    } catch {
      return "N/A";
    }
  };

  return (
    <div className="space-y-6">
      {/* 5 Card Metrics grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
        <div className="glass-panel p-5 rounded-xl border border-zinc-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-zinc-500 font-semibold tracking-wider uppercase">Ingested Streams</span>
            <h3 className="text-2xl font-bold text-white mt-1">{metrics.total_posts}</h3>
            <p className="text-[10px] text-zinc-500 mt-1">Live updates via API</p>
          </div>
          <div className="bg-zinc-900 p-3 rounded-lg border border-zinc-800">
            <MessageSquare className="h-5 w-5 text-zinc-400" />
          </div>
        </div>

        <div className="glass-panel p-5 rounded-xl border border-zinc-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-zinc-500 font-semibold tracking-wider uppercase">Active Events</span>
            <h3 className="text-2xl font-bold text-white mt-1">{metrics.active_events}</h3>
            <p className="text-[10px] text-zinc-500 mt-1">DBSCAN resolved clusters</p>
          </div>
          <div className="bg-orange-500/10 p-3 rounded-lg border border-orange-500/20">
            <Layers className="h-5 w-5 text-orange-400" />
          </div>
        </div>

        <div className="glass-panel p-5 rounded-xl border border-zinc-800 flex items-center justify-between">
          <div>
            <span className="text-xs text-zinc-500 font-semibold tracking-wider uppercase">Alerts Center</span>
            <h3 className="text-2xl font-bold text-white mt-1">{metrics.unacknowledged_alerts}</h3>
            <p className="text-[10px] text-red-500 mt-1 animate-pulse">Needs responder triage</p>
          </div>
          <div className="bg-red-500/10 p-3 rounded-lg border border-red-500/20">
            <ShieldAlert className="h-5 w-5 text-red-500" />
          </div>
        </div>

        {/* Dynamic Data Source Status Card */}
        <div className="glass-panel p-5 rounded-xl border border-zinc-800 flex items-center justify-between sm:col-span-2 lg:col-span-1">
          <div>
            <span className="text-xs text-zinc-500 font-semibold tracking-wider uppercase">Data Source</span>
            <div className="flex items-center space-x-2 mt-1">
              <span className={`h-2 w-2 rounded-full ${mode === 'newsapi' ? 'bg-green-500' : 'bg-blue-500'} animate-pulse`}></span>
              <h3 className="text-sm font-bold text-white tracking-tight leading-none">
                {mode === 'newsapi' ? 'NewsAPI Live Feed' : 'Simulation'}
              </h3>
            </div>
            <div className="text-[10px] text-zinc-400 mt-2 space-y-1.5 font-medium">
              <div>Refreshed: <span className="text-zinc-200">{formatLastRefreshTime(lastRefreshTime)}</span></div>
              <div>Processed: <span className="text-zinc-200">{articlesProcessed}</span></div>
              <div>Active Events: <span className="text-zinc-200">{activeEvents}</span></div>
            </div>
          </div>
          <div className={`p-3 rounded-lg border ${mode === 'newsapi' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-blue-500/10 border-blue-500/20 text-blue-400'}`}>
            <Activity className="h-5 w-5 animate-pulse" />
          </div>
        </div>
      </div>

      {/* Main Grid: Feed + Map/Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Live Ingestion Feed */}
        <div className="lg:col-span-5 flex flex-col h-[600px] glass-panel border border-zinc-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/40">
            <div className="flex items-center space-x-2">
              <span className="h-2 w-2 rounded-full bg-red-500 animate-ping"></span>
              <h3 className="font-bold text-sm text-zinc-150 uppercase tracking-wider">Live Incident Ingestion Feed</h3>
            </div>
            <span className="text-[10px] text-zinc-500 font-mono">Scrolling latest 15</span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-zinc-900/60 p-2 space-y-2">
            {posts.length === 0 ? (
              <div className="h-full flex items-center justify-center text-zinc-500 text-sm">
                Awaiting ingestion stream packets...
              </div>
            ) : (
              posts.map((post) => {
                const isCrisis = post.prediction?.is_disaster;
                return (
                  <div
                    key={post.id}
                    onClick={() => {
                      setSelectedPost(post);
                      if (post.latitude && post.longitude) {
                        setMapCenter([post.latitude, post.longitude]);
                        setMapZoom(8);
                      }
                    }}
                    className={`p-3.5 rounded-lg border text-left cursor-pointer transition-all duration-200 ${
                      isCrisis 
                        ? "bg-zinc-900/40 border-red-500/10 hover:border-red-500/35 hover:bg-zinc-900/80 shadow-md shadow-red-500/2" 
                        : "bg-zinc-900/10 border-zinc-850 hover:border-zinc-700/60 hover:bg-zinc-900/40"
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2 text-xs">
                        <span className="text-zinc-300 font-semibold">@{post.username}</span>
                        <span className="text-zinc-650">•</span>
                        <span className="text-zinc-500">{new Date(post.created_at).toLocaleTimeString()}</span>
                      </div>
                      
                      {isCrisis && (
                        <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold border uppercase tracking-wider ${
                          getSeverityBadgeColor(post.prediction!.severity)
                        }`}>
                          {post.prediction!.fused_category} : {post.prediction!.severity}
                        </span>
                      )}
                    </div>

                    <p className="text-zinc-300 text-xs mt-2 leading-relaxed line-clamp-2">{post.text}</p>

                    <div className="flex items-center justify-between mt-3 text-[10px] text-zinc-500">
                      <span>Source: <strong className="text-zinc-400">{post.source}</strong></span>
                      {post.location_name && (
                        <span className="bg-zinc-800/40 px-2 py-0.5 rounded border border-zinc-800 text-zinc-400 truncate max-w-[120px]">
                          📍 {post.location_name}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Spatial Heatmap Map */}
        <div className="lg:col-span-7 flex flex-col h-[600px] glass-panel border border-zinc-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/40">
            <h3 className="font-bold text-sm text-zinc-150 uppercase tracking-wider">Spatial Incident Centroids</h3>
            <span className="text-xs text-zinc-500 font-semibold uppercase tracking-wider">Leaflet Core engine</span>
          </div>
          <div className="flex-1">
            <Map markers={getMapMarkers()} center={mapCenter} zoom={mapZoom} />
          </div>
        </div>
      </div>


      {/* Selected Post Modal Detail View */}
      {selectedPost && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-2xl border border-zinc-850 rounded-xl p-6 shadow-2xl relative">
            <button 
              onClick={() => setSelectedPost(null)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white font-bold"
            >
              ✕
            </button>

            <h3 className="text-lg font-bold text-white mb-4 border-b border-zinc-800 pb-3 flex items-center space-x-2">
              <AlertTriangle className="h-5 w-5 text-red-500" />
              <span>Joint Prediction Analysis Report</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <span className="text-[10px] text-zinc-500 font-semibold uppercase tracking-wider">Raw Input Post</span>
                  <p className="text-zinc-200 text-sm mt-1 bg-zinc-900/50 p-3 rounded-lg border border-zinc-850 leading-relaxed font-mono">
                    "{selectedPost.text}"
                  </p>
                </div>
                
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div className="bg-zinc-900/30 p-2.5 rounded border border-zinc-850">
                    <span className="text-zinc-500 block uppercase tracking-wider text-[9px]">Author</span>
                    <strong className="text-zinc-300 mt-1 block">@{selectedPost.username}</strong>
                  </div>
                  <div className="bg-zinc-900/30 p-2.5 rounded border border-zinc-850">
                    <span className="text-zinc-500 block uppercase tracking-wider text-[9px]">Location Entity</span>
                    <strong className="text-zinc-300 mt-1 block">{selectedPost.location_name || "None Detected"}</strong>
                  </div>
                </div>

                <div className="bg-zinc-900/30 p-3 rounded border border-zinc-850 text-xs">
                  <span className="text-zinc-500 block uppercase tracking-wider text-[9px] mb-2">Clustering Assignment</span>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">Event Cluster ID</span>
                    <span className="font-bold text-white bg-zinc-800 px-2 py-0.5 rounded">
                      {selectedPost.event_id ? `#${selectedPost.event_id}` : "Unclustered / Isolated Incident"}
                    </span>
                  </div>
                </div>
              </div>

              {/* AI predictions details */}
              <div className="space-y-4">
                <div className="glass-panel p-4 rounded-xl border border-zinc-800 space-y-3">
                  <span className="text-xs font-bold text-zinc-300 block border-b border-zinc-800 pb-1.5 uppercase tracking-wider">Multi-Modal Fusion Outputs</span>
                  
                  {selectedPost.prediction ? (
                    <div className="space-y-3 text-xs">
                      <div className="flex justify-between items-center bg-zinc-900/40 p-2 rounded">
                        <span className="text-zinc-500 font-semibold">NLP Prediction (Text)</span>
                        <span className="text-zinc-350">{selectedPost.prediction.nlp_category} ({(selectedPost.prediction.nlp_confidence * 100).toFixed(0)}%)</span>
                      </div>
                      
                      <div className="flex justify-between items-center bg-zinc-900/40 p-2 rounded">
                        <span className="text-zinc-500 font-semibold">CV Prediction (Image)</span>
                        <span className="text-zinc-350">
                          {selectedPost.prediction.cv_category 
                            ? `${selectedPost.prediction.cv_category} (${(selectedPost.prediction.cv_confidence! * 100).toFixed(0)}%)`
                            : "No Visual Modality"
                          }
                        </span>
                      </div>

                      <div className="flex justify-between items-center bg-red-950/20 border border-red-900/35 p-2 rounded-lg text-red-400">
                        <span className="font-bold uppercase tracking-wide">Fused Category</span>
                        <span className="font-bold">{selectedPost.prediction.fused_category} ({(selectedPost.prediction.fused_confidence * 100).toFixed(0)}%)</span>
                      </div>

                      <div className="flex justify-between items-center bg-zinc-900/40 p-2 rounded">
                        <span className="text-zinc-500 font-semibold">Severity Matrix</span>
                        <span className={`px-2 py-0.5 rounded font-bold uppercase ${
                          getSeverityBadgeColor(selectedPost.prediction.severity)
                        }`}>
                          {selectedPost.prediction.severity}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-zinc-500">No predictions recorded for this event.</div>
                  )}
                </div>

                {selectedPost.images && selectedPost.images.length > 0 && (
                  <div>
                    <span className="text-[10px] text-zinc-500 font-semibold uppercase tracking-wider block mb-1.5">Submitted Image Modality</span>
                    <div className="relative h-40 border border-zinc-800 rounded-lg overflow-hidden bg-zinc-950 flex items-center justify-center">
                      <img 
                        src={api.getMediaUrl(selectedPost.images[0].file_path)} 
                        alt="Submitted visual modality" 
                        className="w-full h-full object-contain"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                          const fallback = e.currentTarget.parentElement?.querySelector('.image-fallback');
                          if (fallback) fallback.classList.remove('hidden');
                        }}
                      />
                      <div className="image-fallback hidden text-zinc-500 text-[11px] font-mono px-3 text-center">
                        {selectedPost.images[0].file_path}
                      </div>
                      <div className="absolute bottom-2 left-2 right-2 bg-black/85 px-2 py-1.5 rounded text-[9px] border border-zinc-850 flex justify-between">
                        <span className="text-zinc-400">Visual Category:</span>
                        <span className="text-orange-400 font-bold">
                          {selectedPost.images[0].predicted_class || "Normal"} ({(selectedPost.images[0].confidence! * 100).toFixed(0)}%)
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-zinc-850 flex justify-end">
              <button 
                onClick={() => setSelectedPost(null)}
                className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer"
              >
                Close Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
