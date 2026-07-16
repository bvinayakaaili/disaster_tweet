"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  BarChart, 
  Bar, 
  Legend 
} from "recharts";
import { BarChart3, TrendingUp, PieChart as PieIcon, Layers } from "lucide-react";

interface TrendData {
  hour: string;
  crisis: number;
  normal: number;
}

interface DistData {
  name: string;
  value: number;
}

const COLORS = ["#3b82f6", "#ef4444", "#ea580c", "#eab308", "#8b5cf6"];
const SEVERITY_COLORS = {
  Low: "#3b82f6",
  Medium: "#eab308",
  High: "#ea580c",
  Critical: "#dc2626"
};

export default function Trends() {
  const [trends, setTrends] = useState<TrendData[]>([]);
  const [categories, setCategories] = useState<DistData[]>([]);
  const [severities, setSeverities] = useState<DistData[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = () => {
    setLoading(true);
    Promise.all([
      api.analytics.trends(),
      api.analytics.distributions()
    ]).then(([trendsRes, distRes]) => {
      setTrends(trendsRes);
      // Clean up categories (filter out Normal if desired, or keep all)
      setCategories(distRes.categories.filter((c: any) => c.name !== "Normal" && c.value > 0));
      setSeverities(distRes.severities);
    }).catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchAnalytics();
    
    // Refresh graphs periodically on new WebSocket signals
    const handleWsMessage = (e: Event) => {
      const customEvent = e as CustomEvent;
      const packet = customEvent.detail;
      if (packet.type === "NEW_POST") {
        fetchAnalytics();
      }
    };
    window.addEventListener("ws-message", handleWsMessage);
    return () => window.removeEventListener("ws-message", handleWsMessage);
  }, []);

  if (loading) {
    return (
      <div className="h-[600px] flex items-center justify-center text-zinc-500">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-red-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Area chart: Ingestion Volume over last 24h */}
      <div className="glass-panel p-5 rounded-xl border border-zinc-800">
        <h3 className="font-bold text-sm text-zinc-150 uppercase tracking-wider mb-6 flex items-center space-x-2">
          <TrendingUp className="h-4 w-4 text-red-500" />
          <span>Ingested Crisis vs Normal Streams (24 Hour Volume)</span>
        </h3>

        <div className="h-72 w-full text-xs">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorCrisis" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.25}/>
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorNormal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#27272a" stopOpacity={0.15}/>
                  <stop offset="95%" stopColor="#27272a" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" opacity={0.3} />
              <XAxis dataKey="hour" stroke="#71717a" tickLine={false} />
              <YAxis stroke="#71717a" tickLine={false} />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: "rgba(9, 9, 11, 0.95)", 
                  border: "1px solid #27272a", 
                  borderRadius: "8px",
                  color: "#fafafa" 
                }} 
              />
              <Legend />
              <Area type="monotone" dataKey="crisis" name="Disaster Reports" stroke="#ef4444" strokeWidth={2} fillOpacity={1} fill="url(#colorCrisis)" />
              <Area type="monotone" dataKey="normal" name="Normal Activity" stroke="#71717a" strokeWidth={1.5} fillOpacity={1} fill="url(#colorNormal)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Grid: Category splits and severity charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Category distribution Pie Chart */}
        <div className="glass-panel p-5 rounded-xl border border-zinc-800 flex flex-col">
          <h3 className="font-bold text-sm text-zinc-150 uppercase tracking-wider mb-6 flex items-center space-x-2">
            <PieIcon className="h-4 w-4 text-orange-500" />
            <span>Crisis Categories Breakdown</span>
          </h3>

          <div className="h-64 flex-1 text-xs relative flex items-center justify-center">
            {categories.length === 0 ? (
              <div className="text-zinc-600">No active disaster reports in history.</div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categories}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {categories.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: "rgba(9, 9, 11, 0.95)", 
                        border: "1px solid #27272a", 
                        borderRadius: "8px",
                        color: "#fafafa" 
                      }} 
                    />
                  </PieChart>
                </ResponsiveContainer>
                {/* Custom Legend layout inside cards */}
                <div className="absolute right-4 bottom-4 space-y-1.5 flex flex-col text-left">
                  {categories.map((cat, index) => (
                    <div key={cat.name} className="flex items-center space-x-2 text-[10px]">
                      <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                      <span className="text-zinc-400 font-semibold uppercase">{cat.name}:</span>
                      <span className="font-mono text-zinc-200 font-bold">{cat.value}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Severity levels bar chart */}
        <div className="glass-panel p-5 rounded-xl border border-zinc-800">
          <h3 className="font-bold text-sm text-zinc-150 uppercase tracking-wider mb-6 flex items-center space-x-2">
            <Layers className="h-4 w-4 text-blue-500" />
            <span>Crisis Severity Distribution</span>
          </h3>

          <div className="h-64 text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severities} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" opacity={0.3} />
                <XAxis dataKey="name" stroke="#71717a" tickLine={false} />
                <YAxis stroke="#71717a" tickLine={false} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: "rgba(9, 9, 11, 0.95)", 
                    border: "1px solid #27272a", 
                    borderRadius: "8px",
                    color: "#fafafa" 
                  }} 
                />
                <Bar dataKey="value" name="Reports count">
                  {severities.map((entry, index) => {
                    const color = SEVERITY_COLORS[entry.name as keyof typeof SEVERITY_COLORS] || "#3b82f6";
                    return <Cell key={`cell-${index}`} fill={color} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
