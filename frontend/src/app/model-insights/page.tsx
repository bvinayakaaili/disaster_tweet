"use client";

import { Cpu, Brain, Layers, Database, Sparkles } from "lucide-react";

export default function ModelInsights() {
  return (
    <div className="space-y-6">
      {/* Overview */}
      <div className="glass-panel p-6 rounded-xl border border-zinc-800">
        <h2 className="text-base font-extrabold text-white uppercase tracking-wider mb-2 flex items-center space-x-2">
          <Sparkles className="h-5 w-5 text-red-500" />
          <span>AI Stack & Modality Integration Specs</span>
        </h2>
        <p className="text-xs text-zinc-400 leading-relaxed max-w-3xl">
          The Real-Time Multi-Modal Crisis Intelligence Engine utilizes a distributed dual-pipeline deep learning architecture. It extracts semantic features from text inputs and visual hazards from image inputs, fusing them into unified crisis outputs which are clustered in real-time.
        </p>
      </div>

      {/* Model Spec Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* NLP pipeline specs */}
        <div className="glass-panel p-5 rounded-xl border border-zinc-800 space-y-4">
          <h3 className="font-bold text-sm text-zinc-150 uppercase tracking-wider flex items-center space-x-2 border-b border-zinc-850 pb-2.5">
            <Brain className="h-4.5 w-4.5 text-blue-400" />
            <span>NLP Encoder: DistilBERT</span>
          </h3>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Synthesizes semantic embeddings and token probabilities from post texts. The default model uses a fine-tuned zero-shot DistilBERT model.
          </p>
          <div className="text-xs space-y-2 font-mono bg-zinc-950/50 p-3 rounded-lg border border-zinc-900">
            <div className="flex justify-between">
              <span className="text-zinc-500">Base Architecture:</span>
              <span className="text-zinc-300">distilbert-base-uncased</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Transformer Layers:</span>
              <span className="text-zinc-300">6 Layers, 12 attention heads</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Embeddings Output:</span>
              <span className="text-zinc-300">128-dimensional dense vector</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Tasks Evaluated:</span>
              <span className="text-zinc-300">Category probability, NER Location</span>
            </div>
          </div>
        </div>

        {/* CV pipeline specs */}
        <div className="glass-panel p-5 rounded-xl border border-zinc-800 space-y-4">
          <h3 className="font-bold text-sm text-zinc-150 uppercase tracking-wider flex items-center space-x-2 border-b border-zinc-850 pb-2.5">
            <Cpu className="h-4.5 w-4.5 text-orange-400" />
            <span>CV Classifier: MobileNetV3</span>
          </h3>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Processes visual hazard tags from images. Uses a torchvision-compiled pre-trained model for quick forward passes.
          </p>
          <div className="text-xs space-y-2 font-mono bg-zinc-950/50 p-3 rounded-lg border border-zinc-900">
            <div className="flex justify-between">
              <span className="text-zinc-500">Base Backbone:</span>
              <span className="text-zinc-300">MobileNetV3 Large</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Params/Model Weight:</span>
              <span className="text-zinc-300">~5.4M Parameters</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Image Resolution:</span>
              <span className="text-zinc-300">224 x 224 RGB tensors</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Hazard Focus:</span>
              <span className="text-zinc-300">Fires, Floods, Cracks, Rubble</span>
            </div>
          </div>
        </div>
      </div>

      {/* Fusion & Clustering Equations info */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-panel p-5 rounded-xl border border-zinc-800 space-y-3">
          <Layers className="h-6 w-6 text-red-500" />
          <h4 className="font-bold text-xs uppercase tracking-wider text-zinc-200">Joint Modality Fusion</h4>
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            Combines text confidence ($C_T$) and image confidence ($C_I$) using a weighted agreement algorithm. If predictions match, confidence is boosted:
          </p>
          <div className="bg-zinc-950 p-2.5 rounded font-mono text-[10px] text-zinc-300 border border-zinc-900 text-center">
            C_fused = 0.6 * C_T + 0.4 * C_I + 0.05
          </div>
        </div>

        <div className="glass-panel p-5 rounded-xl border border-zinc-800 space-y-3">
          <Database className="h-6 w-6 text-orange-500" />
          <h4 className="font-bold text-xs uppercase tracking-wider text-zinc-200">DBSCAN Clustering Space</h4>
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            Embeds posts to normalized L2 spaces. Clusters them using DBSCAN, defining cosine distance metrics to prevent cluster drift across unrelated areas:
          </p>
          <div className="bg-zinc-950 p-2.5 rounded font-mono text-[10px] text-zinc-300 border border-zinc-900 text-center">
            Cosine Distance = 1.0 - (A · B)
          </div>
        </div>

        <div className="glass-panel p-5 rounded-xl border border-zinc-800 space-y-3">
          <Layers className="h-6 w-6 text-blue-500" />
          <h4 className="font-bold text-xs uppercase tracking-wider text-zinc-200">Centroid Auto-Updating</h4>
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            When new posts match active event bounding weights, the coordinates centroid dynamically re-calculates to track spatial evolutions in real time.
          </p>
          <div className="bg-zinc-950 p-2.5 rounded font-mono text-[10px] text-zinc-300 border border-zinc-900 text-center">
            Lat_new = Mean(Latitude_members)
          </div>
        </div>
      </div>
    </div>
  );
}
