"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { api } from "@/lib/api";
import { Globe, MapPin, Layers, RefreshCw } from "lucide-react";

// Dynamically import Map component to prevent server-side window errors
const Map = dynamic(() => import("@/components/Map"), { ssr: false });

interface PostData {
  id: number;
  text: string;
  location_name?: string;
  latitude?: number;
  longitude?: number;
  created_at: string;
  prediction?: {
    fused_category: string;
    severity: string;
    is_disaster: boolean;
  };
}

export default function Geography() {
  const [posts, setPosts] = useState<PostData[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("");
  
  // Region densities
  const [regionDensities, setRegionDensities] = useState<Record<string, number>>({});

  const fetchGeoData = () => {
    setLoading(true);
    api.posts.list({ limit: 100 })
      .then((data: any) => {
        // filter only crisis posts with coordinates
        const crisisWithCoords = data.filter((p: any) => p.prediction?.is_disaster && p.latitude && p.longitude);
        setPosts(crisisWithCoords);
        
        // Calculate regional counts
        const densities: Record<string, number> = {};
        crisisWithCoords.forEach((post: any) => {
          const region = post.location_name || "Unknown Region";
          densities[region] = (densities[region] || 0) + 1;
        });
        setRegionDensities(densities);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchGeoData();

    // Listen to WS to update markers in real-time
    const handleWsMessage = (e: Event) => {
      const customEvent = e as CustomEvent;
      const packet = customEvent.detail;
      if (packet.type === "NEW_POST") {
        const newPost: PostData = packet.data;
        if (newPost.prediction?.is_disaster && newPost.latitude && newPost.longitude) {
          setPosts(prev => [newPost, ...prev]);
          const region = newPost.location_name || "Unknown Region";
          setRegionDensities(prev => ({
            ...prev,
            [region]: (prev[region] || 0) + 1
          }));
        }
      }
    };

    window.addEventListener("ws-message", handleWsMessage);
    return () => window.removeEventListener("ws-message", handleWsMessage);
  }, []);

  // Filter markers based on category state
  const getFilteredMarkers = () => {
    const filtered = categoryFilter 
      ? posts.filter(p => p.prediction?.fused_category === categoryFilter)
      : posts;
      
    return filtered.map(p => ({
      id: p.id,
      lat: p.latitude!,
      lng: p.longitude!,
      title: p.text,
      category: p.prediction!.fused_category,
      severity: p.prediction!.severity,
      location_name: p.location_name
    }));
  };

  return (
    <div className="h-[calc(100vh-10rem)] relative flex border border-zinc-800 rounded-xl overflow-hidden glass-panel">
      {/* Left panel: Filters & regional densities lists */}
      <div className="w-80 border-r border-zinc-850 bg-zinc-950/80 p-5 flex flex-col justify-between relative z-10 shrink-0">
        <div className="space-y-6">
          <div className="border-b border-zinc-800 pb-3 flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <Layers className="h-4.5 w-4.5 text-red-500 animate-pulse" />
              <h3 className="font-bold text-sm text-zinc-150 uppercase tracking-wider">Map Controller</h3>
            </div>
            <button
              onClick={fetchGeoData}
              title="Refresh Geo Data"
              className="text-zinc-500 hover:text-white p-1 rounded transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Map Filters */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider">Modality Filter</label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-red-500"
            >
              <option value="">Display All Crisis Pins</option>
              <option value="Flood">Flooding Incidents</option>
              <option value="Fire">Fire / Smoke Blazes</option>
              <option value="Earthquake">Earthquakes / Collapses</option>
              <option value="Hurricane">Hurricanes / Tornadoes</option>
            </select>
          </div>

          {/* Density list */}
          <div className="space-y-3">
            <span className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider">Crisis Density by Region</span>
            <div className="overflow-y-auto max-h-72 space-y-2 pr-1">
              {Object.keys(regionDensities).length === 0 ? (
                <div className="text-zinc-650 text-xs text-center py-4">No geolocated data available.</div>
              ) : (
                Object.entries(regionDensities)
                  .sort((a, b) => b[1] - a[1])
                  .map(([region, count]) => (
                    <div key={region} className="flex justify-between items-center bg-zinc-900/30 border border-zinc-900 px-3 py-2 rounded text-xs">
                      <span className="text-zinc-350 flex items-center space-x-2 truncate">
                        <MapPin className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                        <span className="truncate">{region}</span>
                      </span>
                      <span className="font-mono font-bold text-white bg-zinc-850 px-2 py-0.5 rounded shrink-0">
                        {count} {count === 1 ? "report" : "reports"}
                      </span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-zinc-900 text-[10px] text-zinc-550 flex items-center space-x-1.5 justify-center">
          <Globe className="h-3 w-3" />
          <span>Ingesting geo-referenced streams</span>
        </div>
      </div>

      {/* Main Map */}
      <div className="flex-1 relative z-0 h-full">
        {loading ? (
          <div className="absolute inset-0 bg-zinc-950 flex flex-col items-center justify-center text-zinc-550 text-xs">
            <div className="animate-spin rounded-full h-7 w-7 border-t-2 border-red-500 mb-3"></div>
            <span>Plotting coordinates...</span>
          </div>
        ) : (
          <Map markers={getFilteredMarkers()} zoom={3} />
        )}
      </div>
    </div>
  );
}
