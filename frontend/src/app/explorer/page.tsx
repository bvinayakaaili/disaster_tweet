"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Search, Filter, RefreshCw, AlertTriangle, Layers, Calendar } from "lucide-react";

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

export default function Explorer() {
  const [posts, setPosts] = useState<PostData[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filter States
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [severity, setSeverity] = useState("");
  const [source, setSource] = useState("");
  const [selectedPost, setSelectedPost] = useState<PostData | null>(null);

  const fetchFilteredPosts = () => {
    setLoading(true);
    api.posts.list({
      search: search || undefined,
      category: category || undefined,
      severity: severity || undefined,
      source: source || undefined,
      limit: 100
    }).then((data) => {
      setPosts(data);
    }).catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchFilteredPosts();
    
    // Auto refresh posts from WebSocket messages
    const handleWsMessage = (e: Event) => {
      const customEvent = e as CustomEvent;
      const packet = customEvent.detail;
      if (packet.type === "NEW_POST") {
        // Prepend and maintain filters client-side
        const newPost: PostData = packet.data;
        setPosts(prev => {
          // If search is running or specific filters, we just keep it simple
          return [newPost, ...prev];
        });
      }
    };
    
    window.addEventListener("ws-message", handleWsMessage);
    return () => window.removeEventListener("ws-message", handleWsMessage);
  }, []);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchFilteredPosts();
  };

  const clearFilters = () => {
    setSearch("");
    setCategory("");
    setSeverity("");
    setSource("");
    // Delay slightly to allow states to clear
    setTimeout(fetchFilteredPosts, 50);
  };

  const getSeverityBadgeColor = (severity: string) => {
    if (severity === "Critical") return "bg-red-950 text-red-400 border-red-900/50";
    if (severity === "High") return "bg-orange-950 text-orange-400 border-orange-900/50";
    if (severity === "Medium") return "bg-yellow-950 text-yellow-400 border-yellow-900/50";
    return "bg-zinc-800 text-zinc-400 border-zinc-700";
  };

  return (
    <div className="space-y-6">
      {/* Search & Filters form */}
      <div className="glass-panel p-5 rounded-xl border border-zinc-800">
        <form onSubmit={handleFilterSubmit} className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-1.5">Search Post Text</label>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search keywords (e.g. fire, flood, trapped)..."
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-lg pl-10 pr-3 py-2 text-sm focus:outline-none focus:border-red-500 transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-1.5">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-red-500"
            >
              <option value="">All Categories</option>
              <option value="Normal">Normal</option>
              <option value="Flood">Flood</option>
              <option value="Fire">Fire</option>
              <option value="Earthquake">Earthquake</option>
              <option value="Hurricane">Hurricane</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-1.5">Severity</label>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-red-500"
            >
              <option value="">All Severities</option>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
          </div>

          <div className="flex space-x-2">
            <button
              type="submit"
              className="flex-1 bg-red-650 hover:bg-red-700 text-white text-xs font-bold py-2.5 rounded-lg border border-red-600/20 flex items-center justify-center space-x-1.5 cursor-pointer"
            >
              <Filter className="h-3.5 w-3.5" />
              <span>Apply Filters</span>
            </button>
            
            <button
              type="button"
              onClick={clearFilters}
              title="Reset Filters"
              className="bg-zinc-800 hover:bg-zinc-750 text-zinc-400 p-2.5 rounded-lg border border-zinc-700 transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>

      {/* Explorer Results Table */}
      <div className="glass-panel border border-zinc-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-zinc-800 bg-zinc-950/40 flex items-center justify-between">
          <h3 className="font-bold text-sm text-zinc-150 uppercase tracking-wider">Reports Database Explorer</h3>
          <span className="text-[10px] text-zinc-500 font-mono">Found {posts.length} entries</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-500 font-semibold uppercase tracking-wider bg-zinc-900/30">
                <th className="p-4">Author</th>
                <th className="p-4">Incident Text</th>
                <th className="p-4">Region</th>
                <th className="p-4">AI Class</th>
                <th className="p-4">Severity</th>
                <th className="p-4">Cluster ID</th>
                <th className="p-4">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center p-12 text-zinc-500">
                    <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-red-500 mx-auto mb-3"></div>
                    Querying records...
                  </td>
                </tr>
              ) : posts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center p-12 text-zinc-500">
                    No matching post records found in the database.
                  </td>
                </tr>
              ) : (
                posts.map((post) => {
                  const isCrisis = post.prediction?.is_disaster;
                  return (
                    <tr
                      key={post.id}
                      onClick={() => setSelectedPost(post)}
                      className="hover:bg-zinc-900/40 transition-colors cursor-pointer"
                    >
                      <td className="p-4 font-semibold text-zinc-300">@{post.username}</td>
                      <td className="p-4 text-zinc-400 max-w-xs truncate">{post.text}</td>
                      <td className="p-4 text-zinc-450">{post.location_name || "—"}</td>
                      <td className="p-4">
                        <span className={`px-2 py-0.5 rounded font-bold uppercase ${
                          isCrisis ? "text-red-400 bg-red-950/20 border border-red-900/30" : "text-zinc-500 bg-zinc-900/50"
                        }`}>
                          {post.prediction?.fused_category || "Normal"}
                        </span>
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-0.5 rounded font-bold uppercase border text-[10px] ${
                          getSeverityBadgeColor(post.prediction?.severity || "Low")
                        }`}>
                          {post.prediction?.severity || "Low"}
                        </span>
                      </td>
                      <td className="p-4 font-mono text-zinc-500">
                        {post.event_id ? `#${post.event_id}` : "Isolated"}
                      </td>
                      <td className="p-4 text-zinc-500 font-mono">
                        {new Date(post.created_at).toLocaleTimeString("en-US", { hour12: false })}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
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
