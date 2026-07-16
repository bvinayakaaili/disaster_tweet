"use client";

import { useEffect, useRef, useState } from "react";
import { Cpu, Layers } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";

type Point = {
  ts: string;
  timeLabel: string;
  consumption_kw: number;
  cpu_power_w: number;
  cumulative_kwh: number;
};

const modelMetrics = [
  {
    name: "DistilBERT Zero-Shot",
    accuracy: 85,
    compute: 78,
    efficiency: 62,
    carbon: 48,
    green: 56,
  },
  {
    name: "DistilBERT NER",
    accuracy: 78,
    compute: 68,
    efficiency: 70,
    carbon: 42,
    green: 63,
  },
  {
    name: "MobileNetV3 Large",
    accuracy: 73,
    compute: 55,
    efficiency: 75,
    carbon: 36,
    green: 71,
  },
  {
    name: "Rule-Based Classifier",
    accuracy: 64,
    compute: 18,
    efficiency: 94,
    carbon: 18,
    green: 88,
  },
];

const energyComparison = [
  { name: "DistilBERT Zero-Shot", efficiency: 62, carbon: 48 },
  { name: "DistilBERT NER", efficiency: 70, carbon: 42 },
  { name: "MobileNetV3 Large", efficiency: 75, carbon: 36 },
  { name: "Rule-Based Classifier", efficiency: 94, carbon: 18 },
];

const modelDetails = [
  {
    title: "DistilBERT Zero-Shot",
    description: "Zero-shot text classification from energy incident text. Strong performance with moderate energy and carbon tradeoffs.",
  },
  {
    title: "DistilBERT NER",
    description: "Named entity extraction for location and entity context. Balanced accuracy with moderate resource consumption.",
  },
  {
    title: "MobileNetV3 Large",
    description: "Vision-based hazard classification. Efficient image inference with lower energy cost than heavier vision models.",
  },
  {
    title: "Rule-Based Classifier",
    description: "Deterministic signal rules for idle/active state detection. Highest sustainability but lower classification coverage.",
  },
];

export default function LiveEnergyAnalytics() {
  const [data, setData] = useState<Point[]>([]);
  const cumulativeRef = useRef<number>(0);

  useEffect(() => {
    const es = new EventSource("/api/energy/stream");

    es.onmessage = (e) => {
      try {
        const d = JSON.parse(e.data);
        const now = new Date(d.ts);
        const timeLabel = now.toLocaleTimeString();
        // approximate energy delivered since last tick: dt = 2s
        const dtHours = 2 / 3600; // 2 seconds in hours
        cumulativeRef.current += d.consumption_kw * dtHours;

        const pt: Point = {
          ts: d.ts,
          timeLabel,
          consumption_kw: d.consumption_kw,
          cpu_power_w: d.cpu_power_w ?? 0,
          cumulative_kwh: +(cumulativeRef.current.toFixed(4)),
        };

        setData((prev) => {
          const next = [...prev, pt].slice(-60);
          return next;
        });
      } catch (err) {
        // ignore
      }
    };

    es.onerror = () => {
      // do nothing
    };

    return () => es.close();
  }, []);

  return (
    <div className="p-3 rounded-lg border border-zinc-800 bg-zinc-900/60 mt-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h4 className="text-xs text-zinc-400 uppercase font-semibold">Energy Analytics</h4>
          <p className="text-[11px] text-zinc-500 mt-1 max-w-xl">
            Live telemetry with AI model metadata for DistilBERT, MobileNetV3, NER, and rule-based signal detection.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-950/70 px-3 py-1 text-[11px] text-zinc-300">
          <Layers className="h-4 w-4 text-blue-400" />
          Model-driven energy insights
        </div>
      </div>

      <div className="mt-4 grid gap-3 xl:grid-cols-2">
        <div className="rounded-lg bg-zinc-950/80 p-3 border border-zinc-800">
          <div className="text-[10px] text-zinc-300 mb-2">Cumulative Energy (kWh)</div>
          <div style={{ width: '100%', height: 180, minWidth: 0, minHeight: 180 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#111827" />
                <XAxis dataKey="timeLabel" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} domain={["dataMin", "dataMax"]} />
                <Tooltip />
                <Line type="monotone" dataKey="cumulative_kwh" stroke="#60a5fa" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg bg-zinc-950/80 p-3 border border-zinc-800">
          <div className="text-[10px] text-zinc-300 mb-2">Live Power Draw (kW)</div>
          <div style={{ width: '100%', height: 180, minWidth: 0, minHeight: 180 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#111827" />
                <XAxis dataKey="timeLabel" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} domain={["dataMin", "dataMax"]} />
                <Tooltip />
                <Line type="monotone" dataKey="consumption_kw" stroke="#34d399" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-lg bg-zinc-950/80 p-3 border border-zinc-800">
        <div className="text-[10px] text-zinc-300 mb-2">AI Model Carbon + Efficiency</div>
        <div style={{ width: '100%', height: 220, minWidth: 0, minHeight: 220 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={energyComparison} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#111827" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={60} />
              <YAxis tick={{ fontSize: 10 }} domain={[0, 100]} />
              <Tooltip wrapperStyle={{ fontSize: 12 }} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
              <Bar dataKey="efficiency" name="Energy Efficiency" fill="#60a5fa" radius={[6, 6, 0, 0]} />
              <Bar dataKey="carbon" name="Carbon Footprint" fill="#f97316" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {modelDetails.map((item) => (
          <div key={item.title} className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-3 text-sm text-zinc-300">
            <h5 className="text-xs uppercase tracking-wider text-zinc-500 mb-2">{item.title}</h5>
            <p className="leading-relaxed text-[11px] text-zinc-400">{item.description}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4">
          <div className="text-xs uppercase tracking-wider text-zinc-500 mb-3">Resource Utilization</div>
          <ul className="space-y-2 text-sm text-zinc-300">
            {modelMetrics.map((model) => (
              <li key={model.name} className="flex items-center justify-between">
                <span>{model.name}</span>
                <span className="font-semibold text-white">{model.compute}%</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4">
          <div className="text-xs uppercase tracking-wider text-zinc-500 mb-3">Green AI Sustainability</div>
          <ul className="space-y-2 text-sm text-zinc-300">
            {modelMetrics.map((model) => (
              <li key={model.name} className="flex items-center justify-between">
                <span>{model.name}</span>
                <span className="font-semibold text-white">{model.green}%</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
