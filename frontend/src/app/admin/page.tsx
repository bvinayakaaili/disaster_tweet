"use client";

import { useEffect, useState } from "react";
import { api, getUserRole } from "@/lib/api";
import { Lock, Settings, Cpu, Send, ShieldAlert, Sparkles } from "lucide-react";

export default function AdminPanel() {
  const [role, setRole] = useState("Viewer");
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  // Custom post injector states
  const [text, setText] = useState("");
  const [username, setUsername] = useState("manual_responder");
  const [locationName, setLocationName] = useState("New York");
  const [latitude, setLatitude] = useState(40.7128);
  const [longitude, setLongitude] = useState(-74.0060);
  
  // Image selection/upload states
  const [imageSource, setImageSource] = useState<"sample" | "upload">("sample");
  const [imageFile, setImageFile] = useState("");
  const [uploadedFilename, setUploadedFilename] = useState("");
  const [uploading, setUploading] = useState(false);

  const [injectError, setInjectError] = useState("");
  const [injectSuccess, setInjectSuccess] = useState(false);
  const [injectLoading, setInjectLoading] = useState(false);

  useEffect(() => {
    const userRole = getUserRole();
    setRole(userRole);
    if (userRole === "Admin") {
      setIsAdmin(true);
    }
    setLoading(false);
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setInjectError("");
    setInjectSuccess(false);
    try {
      const res = await api.posts.uploadImage(file);
      setUploadedFilename(res.filename);
    } catch (err: any) {
      setInjectError(err.message || "Failed to upload image.");
      setUploadedFilename("");
    } finally {
      setUploading(false);
    }
  };

  const handleManualInject = async (e: React.FormEvent) => {
    e.preventDefault();
    setInjectError("");
    setInjectSuccess(false);

    if (uploading) {
      setInjectError("Please wait for the image upload to complete.");
      return;
    }

    setInjectLoading(true);

    try {
      const payload: any = {
        text,
        username,
        source: "Manual Ingestion",
        latitude: parseFloat(latitude.toString()),
        longitude: parseFloat(longitude.toString()),
        location_name: locationName,
      };

      const finalImageFile = imageSource === "upload" ? uploadedFilename : imageFile;
      if (finalImageFile) {
        payload.images = [{ file_path: `/static/uploads/${finalImageFile}` }];
      }

      await api.posts.ingest(payload);
      setInjectSuccess(true);
      setText("");
      setImageFile("");
      setUploadedFilename("");
      
      const fileInput = document.getElementById("custom-image-file") as HTMLInputElement;
      if (fileInput) fileInput.value = "";
    } catch (err: any) {
      setInjectError(err.message || "Failed to inject post.");
    } finally {
      setInjectLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="h-[600px] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-red-500"></div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="h-[500px] flex flex-col items-center justify-center text-center p-8 space-y-4">
        <div className="bg-red-550/10 p-4 rounded-full border border-red-900/30 text-red-500">
          <ShieldAlert className="h-10 w-10 animate-pulse" />
        </div>
        <h3 className="text-lg font-bold text-white uppercase tracking-wider">Access Denied</h3>
        <p className="text-xs text-zinc-500 max-w-sm leading-relaxed">
          Your current security role ({role}) does not have administrative permissions to modify system states. Please log in as Admin.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-left">
      {/* Simulation variables */}
      <div className="lg:col-span-4 space-y-6">
        <div className="glass-panel p-5 rounded-xl border border-zinc-800 space-y-4">
          <h3 className="font-bold text-sm text-zinc-150 uppercase tracking-wider flex items-center space-x-2 border-b border-zinc-850 pb-2.5">
            <Settings className="h-4.5 w-4.5 text-zinc-400" />
            <span>Simulation Parameters</span>
          </h3>

          <div className="space-y-4 text-xs">
            <div>
              <span className="text-zinc-500 block mb-1">Live Feed Generation Interval</span>
              <strong className="text-zinc-200 block text-sm">4.0 seconds</strong>
            </div>

            <div>
              <span className="text-zinc-500 block mb-1">Active Regions Targeted</span>
              <strong className="text-zinc-200 block">NYC, SF, LA, Seattle, Tokyo, London, Miami</strong>
            </div>

            <div className="pt-2 border-t border-zinc-900 flex flex-col space-y-2">
              <span className="text-[10px] text-zinc-500 font-mono">DBSCAN Settings</span>
              <div className="flex justify-between">
                <span className="text-zinc-400">Epsilon Threshold:</span>
                <span className="font-bold text-zinc-300">0.35</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Min Cluster Samples:</span>
                <span className="font-bold text-zinc-300">2 posts</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Manual crisis post injector form */}
      <div className="lg:col-span-8 glass-panel p-6 rounded-xl border border-zinc-800 space-y-6">
        <h3 className="font-bold text-sm text-zinc-150 uppercase tracking-wider flex items-center space-x-2 border-b border-zinc-850 pb-2.5">
          <Send className="h-4.5 w-4.5 text-red-500 animate-pulse" />
          <span>Manual Disaster Post Injector</span>
        </h3>

        <form onSubmit={handleManualInject} className="space-y-4 text-xs">
          {injectSuccess && (
            <div className="p-3 bg-green-950/40 border border-green-900/50 rounded-lg text-green-400 font-semibold flex items-center space-x-2">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>Post injected successfully! Check Live Dashboard to see active updates.</span>
            </div>
          )}

          {injectError && (
            <div className="p-3 bg-red-950/60 border border-red-900/50 rounded-lg text-red-400 flex items-start space-x-2">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>{injectError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-zinc-500 uppercase tracking-wider mb-1.5 font-semibold">Author Tag</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-lg px-3 py-2 focus:outline-none focus:border-red-500"
              />
            </div>

            <div>
              <label className="block text-zinc-500 uppercase tracking-wider mb-1.5 font-semibold">Region Name</label>
              <input
                type="text"
                required
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-lg px-3 py-2 focus:outline-none focus:border-red-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-zinc-500 uppercase tracking-wider mb-1.5 font-semibold">Latitude Coordinate</label>
              <input
                type="number"
                step="any"
                required
                value={latitude}
                onChange={(e) => setLatitude(parseFloat(e.target.value))}
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-lg px-3 py-2 focus:outline-none focus:border-red-500"
              />
            </div>

            <div>
              <label className="block text-zinc-500 uppercase tracking-wider mb-1.5 font-semibold">Longitude Coordinate</label>
              <input
                type="number"
                step="any"
                required
                value={longitude}
                onChange={(e) => setLongitude(parseFloat(e.target.value))}
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-lg px-3 py-2 focus:outline-none focus:border-red-500"
              />
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-zinc-500 uppercase tracking-wider font-semibold">Image Modality</label>
            <div className="flex space-x-2 border-b border-zinc-850 pb-2">
              <button
                type="button"
                onClick={() => {
                  setImageSource("sample");
                  setInjectError("");
                }}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  imageSource === "sample"
                    ? "bg-zinc-850 text-white border border-zinc-750"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Choose Mock Sample
              </button>
              <button
                type="button"
                onClick={() => {
                  setImageSource("upload");
                  setInjectError("");
                }}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  imageSource === "upload"
                    ? "bg-zinc-850 text-white border border-zinc-750"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Upload Custom Image
              </button>
            </div>

            {imageSource === "sample" ? (
              <div className="w-full max-w-md">
                <select
                  value={imageFile}
                  onChange={(e) => setImageFile(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-lg px-3 py-2 focus:outline-none focus:border-red-500"
                >
                  <option value="">No Image Modality</option>
                  <option value="flood_brooklyn.jpg">Simulated Flood Image (flood_brooklyn.jpg)</option>
                  <option value="fire_la_hills.jpg">Simulated Fire Image (fire_la_hills.jpg)</option>
                  <option value="earthquake_tokyo.jpg">Simulated Earthquake Image (earthquake_tokyo.jpg)</option>
                </select>
              </div>
            ) : (
              <div className="w-full max-w-md space-y-2">
                <div className="flex items-center space-x-3">
                  <input
                    type="file"
                    id="custom-image-file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="block w-full text-xs text-zinc-400
                      file:mr-4 file:py-1.5 file:px-3.5
                      file:rounded-lg file:border file:border-zinc-805
                      file:text-xs file:font-semibold
                      file:bg-zinc-900 file:text-zinc-300
                      file:cursor-pointer hover:file:bg-zinc-800
                      hover:file:text-white"
                  />
                  {uploading && (
                    <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-red-500 shrink-0"></div>
                  )}
                </div>
                {uploadedFilename && (
                  <div className="text-[11px] text-green-400 font-mono">
                    ✓ Uploaded: {uploadedFilename}
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-zinc-500 uppercase tracking-wider mb-1.5 font-semibold">Crisis Post Text Description</label>
            <textarea
              required
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="e.g. Help! Flash flooding has blocked the subway exits in Brooklyn! Water rising fast."
              className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-lg p-3 focus:outline-none focus:border-red-500 leading-relaxed"
            />
          </div>

          <div className="pt-4 flex justify-end">
            <button
              type="submit"
              disabled={injectLoading}
              className="bg-red-650 hover:bg-red-700 disabled:bg-zinc-800 disabled:text-zinc-500 text-white px-6 py-2.5 rounded-lg text-xs font-bold transition flex items-center space-x-2 cursor-pointer shadow"
            >
              {injectLoading ? (
                <div className="animate-spin rounded-full h-3.5 w-3.5 border-t-2 border-white"></div>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  <span>Inject Alert Stream</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
