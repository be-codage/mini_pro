import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  useRunDetection,
  useListDetections,
  getListDetectionsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Upload, Crosshair, ScanLine, Image as ImageIcon, AlertTriangle,
  ShieldCheck, ShieldAlert, Camera, CameraOff, Video, RefreshCw, Pause, Play
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

type ThreatLevel = "none" | "low" | "medium" | "high" | "critical";
type ScanMode = "image" | "camera";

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
  const [mode, setMode] = useState<ScanMode>("image");
  const [imageUrl, setImageUrl] = useState("");
  const [preview, setPreview] = useState<string | null>(null);

  // Camera state
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const autoScanIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [camActive, setCamActive] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [autoScan, setAutoScan] = useState(false);
  const [capturedFrame, setCapturedFrame] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: detections, isLoading: loadingHistory } = useListDetections({ limit: 5 });
  const detectMutation = useRunDetection();

  const runScan = useCallback((payload: string) => {
    detectMutation.mutate({ data: { imageData: payload, threshold: 0.25 } }, {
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
  }, [detectMutation, queryClient, toast]);

  const handleRunDetection = () => {
    const payload = preview || imageUrl.trim();
    if (!payload) {
      toast({ variant: "destructive", title: "Error", description: "Provide an image source for scanning." });
      return;
    }
    runScan(payload);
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

  // Camera functions
  const startCamera = async () => {
    setCamError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "environment" }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCamActive(true);
    } catch (err: any) {
      const msg = err.name === "NotAllowedError"
        ? "Camera access denied. Allow camera permission in your browser."
        : err.name === "NotFoundError"
        ? "No camera found on this device."
        : `Camera error: ${err.message}`;
      setCamError(msg);
      setCamActive(false);
    }
  };

  const stopCamera = useCallback(() => {
    if (autoScanIntervalRef.current) {
      clearInterval(autoScanIntervalRef.current);
      autoScanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamActive(false);
    setAutoScan(false);
    setCapturedFrame(null);
  }, []);

  const captureFrame = useCallback((): string | null => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !camActive) return null;
    const MAX_W = 960;
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 480;
    const scale = vw > MAX_W ? MAX_W / vw : 1;
    canvas.width = Math.round(vw * scale);
    canvas.height = Math.round(vh * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.65);
  }, [camActive]);

  const handleCaptureAndScan = useCallback(() => {
    const frame = captureFrame();
    if (!frame) {
      toast({ variant: "destructive", title: "Error", description: "Could not capture frame from camera." });
      return;
    }
    setCapturedFrame(frame);
    runScan(frame);
  }, [captureFrame, runScan, toast]);

  const toggleAutoScan = useCallback(() => {
    if (autoScan) {
      if (autoScanIntervalRef.current) {
        clearInterval(autoScanIntervalRef.current);
        autoScanIntervalRef.current = null;
      }
      setAutoScan(false);
    } else {
      setAutoScan(true);
      handleCaptureAndScan();
      autoScanIntervalRef.current = setInterval(() => {
        handleCaptureAndScan();
      }, 8000);
    }
  }, [autoScan, handleCaptureAndScan]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // Stop camera when switching to image mode
  useEffect(() => {
    if (mode === "image") stopCamera();
  }, [mode, stopCamera]);

  const latestResult = detectMutation.data as any;
  const overallThreatLevel: ThreatLevel = latestResult?.overallThreatLevel || "none";

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-wider text-foreground uppercase">Surveillance & Detection</h1>
          <p className="text-sm text-muted-foreground font-mono mt-1">AI vision threat analysis — Groq llama-4-scout</p>
        </div>
        {/* Mode toggle */}
        <div className="flex gap-1 bg-muted/30 border border-border rounded-lg p-1">
          <button
            onClick={() => setMode("image")}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs font-mono uppercase tracking-wider transition-colors ${
              mode === "image" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" /> Image Scan
          </button>
          <button
            onClick={() => setMode("camera")}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs font-mono uppercase tracking-wider transition-colors ${
              mode === "camera" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Video className="w-3.5 h-3.5" /> Live Cam
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Panel */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-mono uppercase tracking-wider flex items-center gap-2">
              {mode === "image"
                ? <><ScanLine className="w-4 h-4 text-primary" /> Visual Input</>
                : <><Camera className="w-4 h-4 text-primary" /> Live Camera Feed</>
              }
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {mode === "image" ? (
              <>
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
                  {detectMutation.isPending
                    ? <><ScanLine className="w-4 h-4 mr-2 animate-pulse" /> Analyzing with AI Vision...</>
                    : <><Crosshair className="w-4 h-4 mr-2" /> Initiate AI Scan</>
                  }
                </Button>
              </>
            ) : (
              <>
                {/* Live camera view */}
                <div className="aspect-video bg-black border-2 border-border rounded-lg overflow-hidden relative flex items-center justify-center">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${camActive ? "" : "hidden"}`}
                  />
                  <canvas ref={canvasRef} className="hidden" />

                  {!camActive && !camError && (
                    <div className="flex flex-col items-center text-muted-foreground">
                      <Camera className="w-12 h-12 mb-3 opacity-40" />
                      <span className="font-mono text-xs uppercase tracking-wider">Camera Offline</span>
                      <span className="font-mono text-[0.65rem] text-muted-foreground/50 mt-1">Activate to begin feed</span>
                    </div>
                  )}
                  {camError && (
                    <div className="flex flex-col items-center text-red-400 text-center px-6">
                      <CameraOff className="w-10 h-10 mb-3 opacity-70" />
                      <span className="font-mono text-xs">{camError}</span>
                    </div>
                  )}

                  {/* Live indicator */}
                  {camActive && (
                    <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-black/70 px-2 py-1 rounded font-mono text-[0.6rem] uppercase text-red-400 border border-red-500/40">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                      LIVE
                    </div>
                  )}
                  {autoScan && camActive && (
                    <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-black/70 px-2 py-1 rounded font-mono text-[0.6rem] uppercase text-yellow-400 border border-yellow-500/40">
                      <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                      AUTO-SCAN 8s
                    </div>
                  )}
                  {/* Captured frame overlay when scanning */}
                  {detectMutation.isPending && capturedFrame && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                      <div className="flex flex-col items-center gap-2">
                        <ScanLine className="w-10 h-10 text-primary animate-pulse" />
                        <span className="font-mono text-xs text-primary uppercase tracking-widest">AI Analyzing Frame...</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Camera controls */}
                <div className="flex gap-2">
                  {!camActive ? (
                    <Button className="flex-1 font-mono uppercase text-xs tracking-widest" onClick={startCamera}>
                      <Camera className="w-4 h-4 mr-2" /> Activate Camera
                    </Button>
                  ) : (
                    <Button variant="outline" className="flex-1 font-mono uppercase text-xs tracking-widest border-red-500/40 text-red-400 hover:bg-red-500/10" onClick={stopCamera}>
                      <CameraOff className="w-4 h-4 mr-2" /> Stop Camera
                    </Button>
                  )}
                </div>

                {camActive && (
                  <div className="flex gap-2">
                    <Button
                      className="flex-1 font-mono uppercase text-xs tracking-widest"
                      onClick={handleCaptureAndScan}
                      disabled={detectMutation.isPending}
                    >
                      {detectMutation.isPending
                        ? <><ScanLine className="w-4 h-4 mr-2 animate-pulse" /> Scanning...</>
                        : <><Crosshair className="w-4 h-4 mr-2" /> Capture & Scan</>
                      }
                    </Button>
                    <Button
                      variant={autoScan ? "destructive" : "outline"}
                      className="font-mono uppercase text-xs tracking-widest"
                      onClick={toggleAutoScan}
                      disabled={detectMutation.isPending && !autoScan}
                    >
                      {autoScan
                        ? <><Pause className="w-4 h-4 mr-2" /> Stop Auto</>
                        : <><Play className="w-4 h-4 mr-2" /> Auto Scan</>
                      }
                    </Button>
                  </div>
                )}

                {capturedFrame && !camActive && (
                  <div className="rounded-md overflow-hidden border border-border">
                    <img src={capturedFrame} alt="Last captured frame" className="w-full object-cover max-h-32" />
                    <div className="text-center font-mono text-[0.6rem] text-muted-foreground py-1 bg-muted/20 uppercase">Last Scanned Frame</div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Results Panel */}
        <Card className={latestResult && overallThreatLevel !== "none" ? "border-orange-500/30" : ""}>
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
                <span className="font-mono text-[0.65rem] text-muted-foreground/50 mt-2">
                  {mode === "image" ? "Paste a URL or upload an image to scan" : "Activate camera and capture a frame to scan"}
                </span>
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
