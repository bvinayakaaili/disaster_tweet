"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { 
  Shield, 
  Activity, 
  Rss, 
  GitMerge, 
  Map, 
  BarChart3, 
  Bell, 
  Cpu, 
  Lock, 
  Settings, 
  LogOut, 
  Globe,
  TrendingUp,
} from "lucide-react";
import { getUsername, getUserRole, removeAuthToken } from "@/lib/api";

const NAV_ITEMS = [
  { label: "Live Dashboard", href: "/dashboard", icon: Activity },
  { label: "Incident Explorer", href: "/explorer", icon: Rss },
  { label: "Event Intelligence", href: "/events", icon: GitMerge },
  { label: "Geographic Analytics", href: "/geography", icon: Map },
  { label: "Energy Consumption Analytics", href: "/energy-analytics", icon: TrendingUp },
  { label: "Historical Trends", href: "/trends", icon: BarChart3 },
  { label: "Alert Center", href: "/alerts", icon: Bell },
  { label: "AI Model Insights", href: "/model-insights", icon: Cpu },
  { label: "Admin Panel", href: "/admin", icon: Lock, requiredRoles: ["Admin"] },
  { label: "Settings", href: "/settings", icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [username, setUsername] = useState("Guest");
  const [role, setRole] = useState("Viewer");

  useEffect(() => {
    // Refresh user state
    setUsername(getUsername());
    setRole(getUserRole());
  }, [pathname]);

  const handleLogout = () => {
    removeAuthToken();
    router.push("/");
  };

  // Filter items by user role
  const visibleItems = NAV_ITEMS.filter(item => {
    if (!item.requiredRoles) return true;
    return item.requiredRoles.includes(role);
  });

  return (
    <aside className="w-64 border-r border-zinc-800 bg-zinc-950 flex flex-col h-screen fixed left-0 top-0 z-30">
      {/* Brand Header */}
      <div className="p-6 border-b border-zinc-800 flex items-center space-x-3">
        <div className="bg-red-500/10 p-2 rounded-lg border border-red-500/30">
          <Globe className="h-6 w-6 text-red-500 animate-pulse" />
        </div>
        <div>
          <h1 className="font-bold text-sm leading-tight text-white">CRISIS INTELLIGENCE</h1>
          <span className="text-[10px] text-zinc-500 tracking-wider uppercase font-semibold">Real-Time Fusion Engine</span>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200 group ${
                isActive 
                  ? "bg-zinc-850 text-white font-medium border border-zinc-700/50" 
                  : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/50"
              }`}
            >
              <Icon className={`h-4 w-4 transition-colors ${
                isActive ? "text-red-500" : "text-zinc-500 group-hover:text-zinc-400"
              }`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* User profile details footer */}
      <div className="p-4 border-t border-zinc-800 bg-zinc-950/80">
        <div className="flex items-center justify-between p-2 rounded-lg bg-zinc-900/40 border border-zinc-850">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="h-8 w-8 rounded-full bg-zinc-800 flex items-center justify-center shrink-0 border border-zinc-700">
              <Shield className="h-4 w-4 text-zinc-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-250 truncate">{username}</p>
              <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider ${
                role === "Admin" ? "bg-red-950 text-red-400 border border-red-900/50" :
                role === "Responder" ? "bg-blue-950 text-blue-400 border border-blue-900/50" :
                "bg-zinc-800 text-zinc-400"
              }`}>
                {role}
              </span>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Log Out"
            className="text-zinc-500 hover:text-red-400 p-1.5 rounded transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
