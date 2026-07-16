"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix leaflet icon binding paths in Next.js bundler
const fixLeafletIcon = () => {
  delete (L.Icon.Default.prototype as any)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
    iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
    shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
  });
};

// Custom colored circles for markers based on severity to create premium looks
const getMarkerIcon = (severity: string, category: string) => {
  const color = 
    severity === "Critical" ? "#dc2626" : 
    severity === "High" ? "#ea580c" : 
    severity === "Medium" ? "#eab308" : 
    "#3b82f6";
    
  return L.divIcon({
    className: "custom-leaflet-marker",
    html: `<div style="background-color: ${color}; width: 14px; height: 14px; border-radius: 50%; border: 2px solid #ffffff; box-shadow: 0 0 10px ${color};"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7]
  });
};

interface MapMarker {
  id: number;
  lat: number;
  lng: number;
  title: string;
  category: string;
  severity: string;
  location_name?: string;
}

interface MapProps {
  markers: MapMarker[];
  center?: [number, number];
  zoom?: number;
}

// Controller to dynamically pan map when center changes
function ChangeView({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

export default function Map({ markers, center = [39.8283, -98.5795], zoom = 4 }: MapProps) {
  useEffect(() => {
    fixLeafletIcon();
  }, []);

  return (
    <div className="h-full w-full relative rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900">
      <MapContainer 
        center={center} 
        zoom={zoom} 
        scrollWheelZoom={true} 
        className="h-full w-full z-10"
      >
        <ChangeView center={center} zoom={zoom} />
        {/* Dark-themed Map Tiles */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />
        {markers.map((marker) => {
          if (marker.lat === undefined || marker.lng === undefined || marker.lat === null || marker.lng === null) {
            return null;
          }
          return (
            <Marker 
              key={`${marker.id}-${marker.lat}-${marker.lng}`}
              position={[marker.lat, marker.lng]}
              icon={getMarkerIcon(marker.severity, marker.category)}
            >
              <Popup>
                <div className="text-xs p-1">
                  <div className="font-bold text-zinc-100 flex items-center space-x-1.5">
                    <span className={`w-2.5 h-2.5 rounded-full inline-block ${
                      marker.severity === "Critical" ? "bg-red-500" :
                      marker.severity === "High" ? "bg-orange-500" :
                      marker.severity === "Medium" ? "bg-yellow-500" :
                      "bg-blue-500"
                    }`}></span>
                    <span>{marker.category} event</span>
                  </div>
                  <p className="text-zinc-300 mt-1 font-medium">{marker.title}</p>
                  <div className="text-[10px] text-zinc-500 mt-2 font-mono">
                    Coords: {marker.lat.toFixed(4)}, {marker.lng.toFixed(4)}
                    {marker.location_name && ` | Region: ${marker.location_name}`}
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
