import React, { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useListIncidents } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badges";
import { Crosshair, Navigation, AlertTriangle } from "lucide-react";
import { format } from "date-fns";

// Fix default icons in leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

// Custom markers based on status
const createIcon = (color: string) => new L.Icon({
  iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const icons = {
  new: createIcon("blue"),
  investigating: createIcon("orange"),
  resolved: createIcon("green"),
};

export default function MapPage() {
  const { data: incidents } = useListIncidents();
  
  // Filter incidents with coordinates
  const markers = incidents?.filter(i => i.latitude != null && i.longitude != null) || [];

  return (
    <div className="p-6 h-[calc(100vh-2rem)] flex flex-col space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-wider text-foreground uppercase">Tactical Map</h1>
        <p className="text-sm text-muted-foreground font-mono mt-1">Geospatial incident tracking</p>
      </div>

      <div className="flex-1 rounded-lg overflow-hidden border border-border relative z-0">
        <MapContainer 
          center={[38.9072, -77.0369]} // Default DC roughly
          zoom={4} 
          style={{ height: "100%", width: "100%", background: "#0a0a0a" }}
        >
          {/* Dark map tiles */}
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          />

          {markers.map(incident => (
            <Marker 
              key={incident.id} 
              position={[incident.latitude!, incident.longitude!]}
              icon={icons[incident.status as keyof typeof icons] || icons.new}
            >
              <Popup className="tactical-popup">
                <div className="p-1 min-w-[200px] font-sans">
                  <div className="flex justify-between items-start mb-2">
                    <span className="font-mono text-xs text-muted-foreground uppercase tracking-wider">#{incident.id.toString().padStart(4, '0')}</span>
                    <StatusBadge status={incident.status} />
                  </div>
                  <h3 className="font-bold text-sm mb-1">{incident.title}</h3>
                  <p className="text-xs text-muted-foreground mb-3">{incident.location}</p>
                  
                  <div className="text-[0.65rem] font-mono text-muted-foreground/80 uppercase">
                    Logged: {format(new Date(incident.createdAt), "MMM dd, HH:mm")}
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        {/* Overlay HUD */}
        <div className="absolute top-4 right-4 z-[400] flex flex-col gap-4 w-64 pointer-events-none">
          <Card className="bg-card/90 backdrop-blur pointer-events-auto border-primary/20">
            <CardHeader className="py-3 px-4 border-b border-border/50">
              <CardTitle className="text-xs font-mono uppercase tracking-wider flex items-center gap-2">
                <Navigation className="w-3.5 h-3.5 text-primary" /> Map Legend
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                <span className="text-xs font-mono uppercase">New Incident</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-orange-500"></div>
                <span className="text-xs font-mono uppercase">Investigating</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-green-500"></div>
                <span className="text-xs font-mono uppercase">Resolved</span>
              </div>
            </CardContent>
          </Card>

          {markers.length === 0 && (
             <Card className="bg-destructive/10 backdrop-blur pointer-events-auto border-destructive/20">
             <CardContent className="p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
                <div className="text-xs font-mono uppercase text-destructive">
                  No geospatial data available for active incidents.
                </div>
             </CardContent>
           </Card>
          )}
        </div>
      </div>
      
      {/* Add custom CSS to global scope or here for popup overrides since leaflet creates dom nodes outside react tree */}
      <style>{`
        .leaflet-popup-content-wrapper {
          background-color: hsl(var(--card));
          color: hsl(var(--foreground));
          border: 1px solid hsl(var(--border));
          border-radius: var(--radius);
        }
        .leaflet-popup-tip {
          background-color: hsl(var(--card));
          border: 1px solid hsl(var(--border));
        }
        .leaflet-container a.leaflet-popup-close-button {
          color: hsl(var(--muted-foreground));
        }
      `}</style>
    </div>
  );
}