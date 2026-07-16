"use client";

import Link from "next/link";
import { Globe, Shield, Cpu, Activity, ArrowRight, Server, Database, MessageSquare } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col relative overflow-hidden">
      {/* Structural Grids */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f2937_1px,transparent_1px),linear-gradient(to_bottom,#1f2937_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-35"></div>
      
      {/* Decorative Glows */}
      <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-red-500/5 rounded-full blur-[140px] pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-blue-500/5 rounded-full blur-[140px] pointer-events-none"></div>

      {/* Top Navbar */}
      <header className="border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-md relative z-10">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-red-500/10 p-2 rounded-lg border border-red-500/30">
              <Globe className="h-6 w-6 text-red-500 animate-pulse" />
            </div>
            <div>
              <h1 className="font-bold text-sm leading-tight text-white">CRISIS INTELLIGENCE</h1>
              <span className="text-[9px] text-zinc-500 tracking-wider uppercase font-semibold">Real-Time Multi-Modal Engine</span>
            </div>
          </div>
          <div>
            <Link 
              href="/dashboard" 
              className="bg-red-650 hover:bg-red-700 text-white px-5 py-2 rounded-lg text-sm font-semibold transition-all duration-250 flex items-center space-x-2 border border-red-600/30 cursor-pointer shadow-lg shadow-red-500/10"
            >
              <span>Enter Control Room</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="flex-1 flex flex-col items-center justify-center text-center px-6 max-w-5xl mx-auto py-20 relative z-10">
        <div className="inline-flex items-center space-x-2 bg-red-500/5 border border-red-500/20 px-3.5 py-1.5 rounded-full text-xs font-semibold text-red-400 mb-6 uppercase tracking-widest animate-pulse">
          <Activity className="h-3.5 w-3.5" />
          <span>Ingesting Live Social Media Post Stream</span>
        </div>
        
        <h2 className="text-4xl md:text-6xl font-black text-white tracking-tight leading-[1.1] mb-6">
          Real-Time Multi-Modal <br />
          <span className="bg-gradient-to-r from-red-500 via-orange-500 to-amber-500 bg-clip-text text-transparent">
            Crisis Intelligence Engine
          </span>
        </h2>
        
        <p className="text-zinc-400 text-lg md:text-xl max-w-3xl mb-10 leading-relaxed">
          An enterprise disaster monitoring system that continuously digests global post streams, performs joint text & image classification, resolves location entities, and groups incidents into events using DBSCAN clustering.
        </p>

        <div className="flex flex-col sm:flex-row space-y-4 sm:space-y-0 sm:space-x-4 mb-16">
          <Link
            href="/dashboard"
            className="bg-white hover:bg-zinc-100 text-zinc-950 font-bold px-8 py-3 rounded-lg text-base shadow-lg transition-all duration-200 cursor-pointer"
          >
            Launch Command Center
          </Link>
          <a
            href="#architecture"
            className="bg-zinc-900/80 hover:bg-zinc-850 text-zinc-300 font-semibold px-8 py-3 rounded-lg text-base border border-zinc-800 transition-all duration-200"
          >
            Explore AI Architecture
          </a>
        </div>

        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full text-left mt-10">
          <div className="glass-panel p-6 rounded-xl border border-zinc-800/80 hover:border-red-500/30 transition-colors duration-300">
            <Cpu className="h-8 w-8 text-red-500 mb-4" />
            <h3 className="text-lg font-bold text-white mb-2">Multi-Modal AI Fusion</h3>
            <p className="text-zinc-400 text-sm leading-relaxed">
              Synthesizes text contextual insights from BERT classifiers and visual indicators from ResNet/MobileNet hazard image models for precise crisis assessment.
            </p>
          </div>

          <div className="glass-panel p-6 rounded-xl border border-zinc-800/80 hover:border-orange-500/30 transition-colors duration-300">
            <Activity className="h-8 w-8 text-orange-500 mb-4" />
            <h3 className="text-lg font-bold text-white mb-2">DBSCAN Event Clustering</h3>
            <p className="text-zinc-400 text-sm leading-relaxed">
              Applies unsupervised density clustering on semantic post embeddings and coordinates to group individual reports into unified, trackable events.
            </p>
          </div>

          <div className="glass-panel p-6 rounded-xl border border-zinc-800/80 hover:border-blue-500/30 transition-colors duration-300">
            <Shield className="h-8 w-8 text-blue-500 mb-4" />
            <h3 className="text-lg font-bold text-white mb-2">Alert Escalation & Triage</h3>
            <p className="text-zinc-400 text-sm leading-relaxed">
              Triggers instant incident warnings on high-severity detections, dispatching alarms over WebSockets to emergency response operators.
            </p>
          </div>
        </div>
      </section>

      {/* Architecture Section */}
      <section id="architecture" className="border-t border-zinc-900 bg-zinc-950/60 py-20 relative z-10">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-extrabold text-white">System Architecture & Pipeline</h2>
            <p className="text-zinc-400 text-sm mt-2 max-w-xl mx-auto">
              Production-grade data flow from simulated stream ingestion to multi-modal classification and event aggregation.
            </p>
          </div>

          {/* Diagram flow */}
          <div className="glass-panel rounded-xl border border-zinc-850 p-8 grid grid-cols-1 md:grid-cols-4 gap-6 text-center">
            <div className="flex flex-col items-center p-4 bg-zinc-900/50 rounded-lg border border-zinc-850">
              <Server className="h-8 w-8 text-red-400 mb-3" />
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">1. Ingestion Layer</span>
              <p className="text-[11px] text-zinc-500 mt-2">
                Simulated Twitter/X client ingestion streaming posts with text and hazard image assets.
              </p>
            </div>

            <div className="flex flex-col items-center p-4 bg-zinc-900/50 rounded-lg border border-zinc-850">
              <Cpu className="h-8 w-8 text-orange-400 mb-3" />
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">2. Joint ML Pipelines</span>
              <p className="text-[11px] text-zinc-500 mt-2">
                DistilBERT text classification & location NER joined with ResNet/MobileNet visual hazard processing.
              </p>
            </div>

            <div className="flex flex-col items-center p-4 bg-zinc-900/50 rounded-lg border border-zinc-850">
              <Database className="h-8 w-8 text-blue-400 mb-3" />
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">3. Fusion & Clustering</span>
              <p className="text-[11px] text-zinc-500 mt-2">
                Weighted confidence averaging paired with DBSCAN density event aggregation on L2 semantic vectors.
              </p>
            </div>

            <div className="flex flex-col items-center p-4 bg-zinc-900/50 rounded-lg border border-zinc-850">
              <MessageSquare className="h-8 w-8 text-green-400 mb-3" />
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">4. Real-time Dispatch</span>
              <p className="text-[11px] text-zinc-500 mt-2">
                WebSocket notifications broadcasted to Leaflet geospatial maps, alert center, and analytical trends.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-900 py-8 bg-zinc-950 text-center text-xs text-zinc-650 mt-auto">
        <p>© 2026 Crisis Intelligence Systems. Authorized Emergency Management Platform.</p>
      </footer>
    </div>
  );
}
