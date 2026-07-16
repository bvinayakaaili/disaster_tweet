"use client";

import { useEffect, useState } from "react";

type EnergyPayload = {
  ts: string;
  consumption_kw: number;
  meter_id: string;
  seq: number;
};

export default function LiveEnergyWidget() {
  const [value, setValue] = useState<number | null>(null);
  const [ts, setTs] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("connecting");

  useEffect(() => {
    const es = new EventSource('/api/energy/stream');

    es.onopen = () => setStatus('connected');
    es.onerror = () => setStatus('disconnected');
    es.onmessage = (e) => {
      try {
        const d: EnergyPayload = JSON.parse(e.data);
        setValue(d.consumption_kw);
        setTs(d.ts);
        setStatus('connected');
      } catch (err) {
        // ignore
      }
    };

    return () => es.close();
  }, []);

  return (
    <div className="p-3 rounded-lg border border-zinc-800 bg-zinc-900/60 mt-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-zinc-400 uppercase font-semibold">Live Energy</p>
          <h4 className="text-lg font-bold text-white">
            {value !== null ? `${value.toFixed(2)} kW` : '—'}
          </h4>
          <p className="text-[10px] text-zinc-500 mt-1">{ts ? new Date(ts).toLocaleTimeString() : 'No data'}</p>
        </div>
        <div className={`h-8 w-8 rounded-full flex items-center justify-center ${status==='connected' ? 'bg-green-600' : status==='connecting' ? 'bg-yellow-600' : 'bg-red-600'}`}>
          <svg className="h-4 w-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 12h3l3-8 4 16 3-8h4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </div>
      </div>
    </div>
  );
}
