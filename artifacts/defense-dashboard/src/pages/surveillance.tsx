import React, { useState } from "react";
import {
  useRunDetection,
  useListDetections,
  getListDetectionsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Upload, Crosshair, ScanLine, Image as ImageIcon, AlertTriangle, ShieldCheck, ShieldAlert
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

type ThreatLevel = "none" | "low" | "medium" | "high" | "critical";

const THREAT_COLORS: Record<ThreatLevel, string> = {
  none: "bg-green-500/10 text-green-400 border-green-500/30",
  low: "bg-blue-500/10 text-blue-400 border-blue-500/30",
  medium: "bg-yellow-500/10 text-yellow-400 border-yellow-500/30",
  high: "bg-orange-500/10 text-orange-400 border-orange-500/30",
  critical: "bg-red-500/10 text-red-400 border-red-500/30",
};

const THREAT_BAR_COLORS: Record<ThreatLevel, string> = {
  none: "#22c55e",
  low: "#3b82f6",
  medium: "#eab308",
  high: "#f97316",
  critical: "#ef4444",
};

const THREAT_ICONS: Record<ThreatLevel, React.ReactNode> = {
  none: <ShieldCheck className="w-5 h-5 text-green-400" />,
  low: <ShieldCheck className="w-5 h-5 text-blue-400" />,
  medium: <AlertTriangle className="w-5 h-5 text-yellow-400" />,
  high: <ShieldAlert className="w-5 h-5 text-orange-400" />,
  critical: <ShieldAlert className="w-5 h-5 text-red-400 animate-pulse" />,
};

export default function Surveillance() {
  const [imageUrl, setImageUrl] = useState("");
  const [preview, setPreview] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: detections, isLoading: loadingHistory } = useListDetections({ limit: 5 });
  const detectMutation = useRunDetection();

  const handleRunDetection = () => {
    const payload = preview || imageUrl.trim();
    if (!payload) {
      toast({ variant: "destructive", title: "Error", description: "Provide an image source for scanning." });
      return;
    }

    detectMutation.mutate({ data: { imageData: payload, threshold: 0.3 } }, {
      onSuccess: (result: any) => {
        queryClient.invalidateQueries({ queryKey: getListDetectionsQueryKey() });
        const level: ThreatLevel = result.overallThreatLevel || "none";
        if (level === "critical" || level === "high") {
          toast({
            variant: "destructive",
            title: `⚠ ${level.toUpperCase()} THREAT DETECTED`,
            description: result.sceneSummary || "Threat identified. Incident auto-logged.",
          });
        } else {
          toast({ title: "Scan Complete", description: result.sceneSummary || "Analysis finished." });
        }
      },
      onError: (err: any) => {
        toast({ variant: "destructive", title: "Scan Failed", description: err.message });
      }
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result as string);
        setImageUrl("");
      };
      reader.readAsDataURL(file);
    }
  };

  const latestResult = detectMutation.data as any;
  const overallThreatLevel: ThreatLevel = latestResult?.overallThreatLevel || "none";

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-wider text-foreground uppercase">Surveillance & Detection</h1>
        <p className="text-sm text-muted-foreground font-mono mt-1">AI vision threat analysis — powered by Groq</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Panel */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-mono uppercase tracking-wider flex items-center gap-2">
              <ScanLine className="w-4 h-4 text-primary" /> Visual Input
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="aspect-video bg-muted/20 border-2 border-dashed border-border rounded-lg overflow-hidden relative flex items-center justify-center">
              {preview || imageUrl ? (
                <img src={preview || imageUrl} alt="Surveillance Target" className="w-full h-full object-cover" />
              ) : (
                <div className="flex flex-col items-center text-muted-foreground">
                  <ImageIcon className="w-12 h-12 mb-2 opacity-50" />
                  <span className="font-mono text-xs uppercase tracking-wider">Awaiting Signal</span>
                </div>
              )}
            </div>

            <div className="flex gap-3 items-center">
              <Input
                placeholder="Paste image URL..."
                value={imageUrl}
                onChange={(e) => { setImageUrl(e.target.value); setPreview(null); }}
                className="font-mono text-xs flex-1"
              />
              <span className="font-mono text-xs text-muted-foreground">OR</span>
              <div className="relative shrink-0">
                <Input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                />
                <Button variant="outline" className="font-mono text-xs uppercase pointer-events-none">
                  <Upload className="w-4 h-4 mr-2" /> Upload
                </Button>
              </div>
            </div>

            <Button
              className="w-full font-mono uppercase tracking-widest"
              onClick={handleRunDetection}
              disabled={detectMutation.isPending || (!preview && !imageUrl.trim())}
            >
              {detectMutation.isPending ? (
                <><ScanLine className="w-4 h-4 mr-2 animate-pulse" /> Analyzing with AI Vision...</>
              ) : (
                <><Crosshair className="w-4 h-4 mr-2" /> Initiate AI Scan</>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Results Panel */}
        <Card className={latestResult && overallThreatLevel !== "none" ? `border-${overallThreatLevel === "critical" ? "red" : "orange"}-500/40` : ""}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-mono uppercase tracking-wider flex items-center gap-2">
                <Crosshair className="w-4 h-4 text-primary" /> Analysis Results
              </CardTitle>
              {latestResult && (
                <Badge variant="outline" className={`font-mono uppercase text-xs ${THREAT_COLORS[overallThreatLevel]}`}>
                  {THREAT_ICONS[overallThreatLevel]}
                  <span className="ml-1.5">{overallThreatLevel} threat</span>
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {detectMutation.isPending ? (
              <div className="space-y-4 flex flex-col items-center justify-center py-12">
                <div className="relative">
                  <ScanLine className="w-14 h-14 text-primary animate-pulse" />
                  <div className="absolute inset-0 border-2 border-primary/40 rounded-full animate-ping" />
                </div>
                <div className="text-center space-y-1">
                  <span className="block font-mono text-sm uppercase tracking-widest text-primary">AI Vision Processing...</span>
                  <span className="block font-mono text-xs text-muted-foreground">Analyzing threats with Groq llama-4-scout</span>
                </div>
              </div>
            ) : latestResult ? (
              <div className="space-y-5">
                {/* Scene Summary */}
                <div className={`p-3 rounded-md border text-sm ${THREAT_COLORS[overallThreatLevel]}`}>
                  <div className="flex items-start gap-2">
                    {THREAT_ICONS[overallThreatLevel]}
                    <p className="leading-relaxed">{latestResult.sceneSummary}</p>
                  </div>
                </div>

                {/* Stats row */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-muted/50 p-3 rounded-md border border-border">
                    <div className="text-xs font-mono uppercase text-muted-foreground mb-1">Objects Detected</div>
                    <div className="text-2xl font-mono font-bold">{latestResult.detections?.length ?? 0}</div>
                  </div>
                  <div className={`p-3 rounded-md border ${latestResult.alertsGenerated > 0 ? "bg-destructive/10 border-destructive/30" : "bg-muted/50 border-border"}`}>
                    <div className={`text-xs font-mono uppercase mb-1 ${latestResult.alertsGenerated > 0 ? "text-destructive" : "text-muted-foreground"}`}>
                      Alerts Generated
                    </div>
                    <div className={`text-2xl font-mono font-bold ${latestResult.alertsGenerated > 0 ? "text-destructive" : ""}`}>
                      {latestResult.alertsGenerated}
                    </div>
                  </div>
                </div>

                {/* Detections list */}
                <div className="space-y-3">
                  <h3 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Detected Objects</h3>
                  {latestResult.detections?.length === 0 ? (
                    <div className="text-center py-6 text-muted-foreground font-mono text-xs uppercase flex flex-col items-center gap-2">
                      <ShieldCheck className="w-8 h-8 text-green-400" />
                      No threats identified in frame.
                    </div>
                  ) : (
                    latestResult.detections?.map((det: any, i: number) => {
                      const tl: ThreatLevel = det.threatLevel || "low";
                      return (
                        <div key={i} className={`p-3 rounded-md border space-y-2 ${THREAT_COLORS[tl]}`}>
                          <div className="flex justify-between items-center">
                            <span className="font-mono text-sm font-bold uppercase">{det.label}</span>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className={`font-mono text-[0.6rem] uppercase ${THREAT_COLORS[tl]}`}>
                                {tl}
                              </Badge>
                              <span className="font-mono text-xs font-bold">{Math.round(det.confidence * 100)}%</span>
                            </div>
                          </div>
                          {det.description && (
                            <p className="text-xs opacity-80 leading-relaxed">{det.description}</p>
                          )}
                          <div className="relative h-1.5 rounded-full bg-black/20 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-700"
                              style={{ width: `${det.confidence * 100}%`, backgroundColor: THREAT_BAR_COLORS[tl] }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-[300px] text-muted-foreground">
                <Crosshair className="w-8 h-8 mb-2 opacity-50" />
                <span className="font-mono text-xs uppercase tracking-wider">Awaiting Analysis Request</span>
                <span className="font-mono text-[0.65rem] text-muted-foreground/50 mt-2">Paste a URL or upload an image to scan</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Detection History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-mono uppercase tracking-wider">Detection Logs</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {loadingHistory ? (
              [1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full" />)
            ) : !detections?.length ? (
              <div className="text-center py-8 text-muted-foreground font-mono text-xs uppercase">No scans yet</div>
            ) : (
              detections.map((record) => {
                const dets = record.detections as any[];
                const maxThreat: ThreatLevel = dets.reduce((max, d) => {
                  const order: ThreatLevel[] = ["none", "low", "medium", "high", "critical"];
                  const dl: ThreatLevel = d.threatLevel || "low";
                  return order.indexOf(dl) > order.indexOf(max) ? dl : max;
                }, "none" as ThreatLevel);

                return (
                  <div key={record.id} className="p-4 border border-border bg-card rounded-md flex flex-col sm:flex-row justify-between gap-3 sm:items-center">
                    <div className="flex-1">
                      <div className="font-mono text-xs text-muted-foreground mb-2">
                        Scan #{record.id.toString().padStart(4, "0")} — {format(new Date(record.createdAt), "MMM dd, yyyy HH:mm:ss")}
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        {dets.length === 0 ? (
                          <span className="text-[0.65rem] text-muted-foreground font-mono uppercase">Clean Scan</span>
                        ) : (
                          dets.slice(0, 6).map((det, i) => {
                            const tl: ThreatLevel = det.threatLevel || "low";
                            return (
                              <span key={i} className={`text-[0.65rem] px-2 py-0.5 rounded border uppercase font-mono tracking-wider ${THREAT_COLORS[tl]}`}>
                                {det.label} {Math.round(det.confidence * 100)}%
                              </span>
                            );
                          })
                        )}
                        {dets.length > 6 && (
                          <span className="text-[0.65rem] text-muted-foreground font-mono">+{dets.length - 6} more</span>
                        )}
                      </div>
                    </div>
                    <Badge variant="outline" className={`font-mono uppercase text-xs shrink-0 ${THREAT_COLORS[maxThreat]}`}>
                      {maxThreat}
                    </Badge>
                  </div>
                );
              })
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
