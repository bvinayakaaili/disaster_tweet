"use client";

import LiveEnergyAnalytics from "@/components/LiveEnergyAnalytics";
import { TrendingUp, Cpu, BarChart3, Layers } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

const projectAnalytics = [
  { name: "DistilBERT NLP", value: 92 },
  { name: "MobileNetV3 CV", value: 88 },
  { name: "NER Extraction", value: 78 },
  { name: "Rule-based Alerts", value: 64 },
];

export default function EnergyAnalyticsPage() {
  return (
    <div className="space-y-6">
      <div className="glass-panel p-6 rounded-xl border border-zinc-800 bg-zinc-950/70">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs text-zinc-500 uppercase tracking-wider font-semibold">
              Energy Consumption Analytics
            </p>
            <h1 className="text-3xl font-bold text-white mt-2">
              Live Energy AI Comparison Dashboard
            </h1>
            <p className="text-sm text-zinc-400 mt-2 max-w-2xl">
              Compare DistilBERT Zero-Shot, DistilBERT NER, MobileNetV3 Large, and Rule-Based Classifier across performance, compute, energy, carbon, and Green AI sustainability.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/60 px-4 py-2 text-xs text-zinc-300">
            <TrendingUp className="h-4 w-4 text-red-400" />
            Four-model comparison
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-xl border border-zinc-800 bg-zinc-950/60 p-6">
        <LiveEnergyAnalytics />
      </div>
    </div>
  );
}
