import React, { useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, CircleMarker, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useListIncidents } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badges";
import { Crosshair, Navigation, AlertTriangle, Flame, MapPin, Eye, EyeOff } from "lucide-react";
import { format } from "date-fns";

// Fix default icons
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

const createIcon = (color: string) => new L.Icon({
  iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const icons = {
  new: createIcon("blue"),
  investigating: createIcon("orange"),
  resolved: createIcon("green"),
};

// Threat heat config based on severity
type HeatLevel = "critical" | "high" | "medium" | "low" | "default";

const HEAT_CONFIG: Record<HeatLevel, { color: string; outerRadius: number; innerRadius: number; opacity: number }> = {
  critical: { color: "#ef4444", outerRadius: 60, innerRadius: 25, opacity: 0.35 },
  high:     { color: "#f97316", outerRadius: 45, innerRadius: 18, opacity: 0.30 },
  medium:   { color: "#eab308", outerRadius: 32, innerRadius: 12, opacity: 0.25 },
  low:      { color: "#3b82f6", outerRadius: 20, innerRadius: 8,  opacity: 0.20 },
  default:  { color: "#6b7280", outerRadius: 18, innerRadius: 7,  opacity: 0.18 },
};

function getSeverityKey(incident: any): HeatLevel {
  const conf: number = incident.confidence ?? 0;
  if (conf >= 0.85 || incident.status === "new") return "critical";
  if (conf >= 0.65 || incident.status === "investigating") return "high";
  if (conf >= 0.45) return "medium";
  if (conf > 0) return "low";
  if (incident.status === "resolved") return "low";
  return "default";
}

interface HeatLayerProps {
  markers: any[];
}

function HeatLayer({ markers }: HeatLayerProps) {
  return (
    <>
      {markers.map((incident) => {
        const cfg = HEAT_CONFIG[getSeverityKey(incident)];
        const pos: [number, number] = [incident.latitude!, incident.longitude!];
        return (
          <React.Fragment key={`heat-${incident.id}`}>
            {/* Outer glow ring */}
            <CircleMarker
              center={pos}
              radius={cfg.outerRadius}
              pathOptions={{
                color: cfg.color,
                fillColor: cfg.color,
                fillOpacity: cfg.opacity * 0.4,
                opacity: 0,
                weight: 0,
              }}
            />
            {/* Mid ring */}
            <CircleMarker
              center={pos}
              radius={cfg.innerRadius * 1.6}
              pathOptions={{
                color: cfg.color,
                fillColor: cfg.color,
                fillOpacity: cfg.opacity * 0.65,
                opacity: 0,
                weight: 0,
              }}
            />
            {/* Core hot spot */}
            <CircleMarker
              center={pos}
              radius={cfg.innerRadius}
              pathOptions={{
                color: cfg.color,
                fillColor: cfg.color,
                fillOpacity: cfg.opacity + 0.3,
                opacity: 0.6,
                weight: 1.5,
              }}
            />
          </React.Fragment>
        );
      })}
    </>
  );
}

// Cluster summary card
function ThreatSummary({ markers }: { markers: any[] }) {
  const counts: Record<HeatLevel, number> = { critical: 0, high: 0, medium: 0, low: 0, default: 0 };
  markers.forEach(m => { counts[getSeverityKey(m)]++; });
  const total = markers.length;
  const hotspots = counts.critical + counts.high;

  return (
    <Card className="bg-card/90 backdrop-blur pointer-events-auto border-primary/20">
      <CardHeader className="py-3 px-4 border-b border-border/50">
        <CardTitle className="text-xs font-mono uppercase tracking-wider flex items-center gap-2">
          <Flame className="w-3.5 h-3.5 text-red-400" /> Threat Heatmap
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-muted/40 rounded p-2 text-center">
            <div className="text-lg font-mono font-bold text-red-400">{hotspots}</div>
            <div className="text-[0.6rem] font-mono uppercase text-muted-foreground">Hotspots</div>
          </div>
          <div className="bg-muted/40 rounded p-2 text-center">
            <div className="text-lg font-mono font-bold">{total}</div>
            <div className="text-[0.6rem] font-mono uppercase text-muted-foreground">Total Zones</div>
          </div>
        </div>
        <div className="space-y-1.5 pt-1">
          {(["critical", "high", "medium", "low"] as HeatLevel[]).map(level => {
            const cfg = HEAT_CONFIG[level];
            return (
              <div key={level} className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: cfg.color }} />
                <span className="text-[0.65rem] font-mono uppercase flex-1">{level}</span>
                <span className="text-[0.65rem] font-mono font-bold" style={{ color: cfg.color }}>
                  {counts[level]}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

export default function MapPage() {
  const { data: incidents } = useListIncidents();
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);

  const markers = incidents?.filter(i => i.latitude != null && i.longitude != null) || [];

  return (
    <div className="p-6 h-[calc(100vh-2rem)] flex flex-col space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-wider text-foreground uppercase">Tactical Map</h1>
          <p className="text-sm text-muted-foreground font-mono mt-1">Geospatial incident tracking & threat heatmap</p>
        </div>
        {/* Layer toggles */}
        <div className="flex gap-2">
          <button
            onClick={() => setShowHeatmap(v => !v)}
            className={`flex items-center gap-2 px-3 py-2 rounded-md text-xs font-mono uppercase tracking-wider border transition-colors ${
              showHeatmap
                ? "bg-red-500/10 border-red-500/40 text-red-400"
                : "bg-muted/30 border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            <Flame className="w-3.5 h-3.5" /> Heatmap
          </button>
          <button
            onClick={() => setShowMarkers(v => !v)}
            className={`flex items-center gap-2 px-3 py-2 rounded-md text-xs font-mono uppercase tracking-wider border transition-colors ${
              showMarkers
                ? "bg-primary/10 border-primary/40 text-primary"
                : "bg-muted/30 border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            <MapPin className="w-3.5 h-3.5" /> Markers
          </button>
        </div>
      </div>

      <div className="flex-1 rounded-lg overflow-hidden border border-border relative z-0">
        <MapContainer
          center={[38.9072, -77.0369]}
          zoom={4}
          style={{ height: "100%", width: "100%", background: "#0a0a0a" }}
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          />

          {/* Heatmap layer */}
          {showHeatmap && markers.length > 0 && <HeatLayer markers={markers} />}

          {/* Incident markers */}
          {showMarkers && markers.map(incident => (
            <Marker
              key={incident.id}
              position={[incident.latitude!, incident.longitude!]}
              icon={icons[incident.status as keyof typeof icons] || icons.new}
            >
              <Popup>
                <div className="p-1 min-w-[200px] font-sans">
                  <div className="flex justify-between items-start mb-2">
                    <span className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
                      #{incident.id.toString().padStart(4, "0")}
                    </span>
                    <StatusBadge status={incident.status} />
                  </div>
                  <h3 className="font-bold text-sm mb-1">{incident.title}</h3>
                  <p className="text-xs text-muted-foreground mb-2">{incident.location}</p>
                  {incident.confidence != null && (
                    <div className="text-[0.65rem] font-mono uppercase mb-2">
                      Confidence: <span className="font-bold">{Math.round(incident.confidence * 100)}%</span>
                    </div>
                  )}
                  <div className="text-[0.65rem] font-mono text-muted-foreground/80 uppercase">
                    Logged: {format(new Date(incident.createdAt), "MMM dd, HH:mm")}
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        {/* HUD overlay */}
        <div className="absolute top-4 right-4 z-[400] flex flex-col gap-3 w-52 pointer-events-none">
          {/* Heatmap summary */}
          {showHeatmap && markers.length > 0 && (
            <div className="pointer-events-auto">
              <ThreatSummary markers={markers} />
            </div>
          )}

          {/* Legend */}
          <Card className="bg-card/90 backdrop-blur pointer-events-auto border-primary/20">
            <CardHeader className="py-3 px-4 border-b border-border/50">
              <CardTitle className="text-xs font-mono uppercase tracking-wider flex items-center gap-2">
                <Navigation className="w-3.5 h-3.5 text-primary" /> Map Legend
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-2">
              <div className="text-[0.6rem] font-mono uppercase text-muted-foreground pb-1 border-b border-border/40">Incident Status</div>
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                <span className="text-[0.65rem] font-mono uppercase">New</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                <span className="text-[0.65rem] font-mono uppercase">Investigating</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
                <span className="text-[0.65rem] font-mono uppercase">Resolved</span>
              </div>
              {showHeatmap && (
                <>
                  <div className="text-[0.6rem] font-mono uppercase text-muted-foreground pt-1 pb-1 border-t border-border/40">Heat Intensity</div>
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
                    <span className="text-[0.65rem] font-mono uppercase">Critical zone</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                    <span className="text-[0.65rem] font-mono uppercase">High zone</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
                    <span className="text-[0.65rem] font-mono uppercase">Medium zone</span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {markers.length === 0 && (
            <Card className="bg-destructive/10 backdrop-blur pointer-events-auto border-destructive/20">
              <CardContent className="p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
                <div className="text-xs font-mono uppercase text-destructive">
                  No geospatial data. Log incidents with coordinates to populate the map.
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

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
