import React, { useState } from "react";
import { 
  useRunDetection, 
  useListDetections,
  getListDetectionsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { 
  Upload, Crosshair, AlertTriangle, ScanLine, Image as ImageIcon
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

export default function Surveillance() {
  const [imageUrl, setImageUrl] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: detections, isLoading: loadingHistory } = useListDetections({ limit: 5 });
  const detectMutation = useRunDetection();

  const handleRunDetection = () => {
    if (!preview && !imageUrl) {
      toast({ variant: "destructive", title: "Error", description: "Provide an image source for scanning." });
      return;
    }

    const payload = preview || imageUrl;

    detectMutation.mutate({ data: { imageData: payload, threshold: 0.5 } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListDetectionsQueryKey() });
        toast({ title: "Scan Complete", description: "Analysis finished and logged." });
      },
      onError: (err) => {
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

  const latestResult = detectMutation.data;

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-wider text-foreground uppercase">Surveillance & Detection</h1>
        <p className="text-sm text-muted-foreground font-mono mt-1">AI-assisted visual threat analysis</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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

            <div className="flex gap-4 items-center">
              <Input 
                placeholder="Enter image URL..." 
                value={imageUrl}
                onChange={(e) => { setImageUrl(e.target.value); setPreview(null); }}
                className="font-mono text-xs"
              />
              <span className="font-mono text-xs text-muted-foreground uppercase">OR</span>
              <div className="relative">
                <Input 
                  type="file" 
                  accept="image/*" 
                  onChange={handleFileChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <Button variant="outline" className="font-mono text-xs uppercase w-full">
                  <Upload className="w-4 h-4 mr-2" /> Upload
                </Button>
              </div>
            </div>

            <Button 
              className="w-full font-mono uppercase tracking-widest" 
              onClick={handleRunDetection}
              disabled={detectMutation.isPending || (!preview && !imageUrl)}
            >
              {detectMutation.isPending ? "Analyzing..." : "Initiate Scan"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-mono uppercase tracking-wider flex items-center gap-2">
              <Crosshair className="w-4 h-4 text-primary" /> Analysis Results
            </CardTitle>
          </CardHeader>
          <CardContent>
            {detectMutation.isPending ? (
              <div className="space-y-4 flex flex-col items-center justify-center py-12">
                <ScanLine className="w-12 h-12 text-primary animate-pulse" />
                <span className="font-mono text-xs uppercase tracking-widest text-primary animate-pulse">Running YOLO Model...</span>
              </div>
            ) : latestResult ? (
              <div className="space-y-6">
                <div className="flex gap-4">
                  <div className="bg-muted/50 p-4 rounded-md border border-border flex-1">
                    <div className="text-xs font-mono uppercase text-muted-foreground mb-1">Objects Detected</div>
                    <div className="text-2xl font-mono font-bold">{latestResult.detections.length}</div>
                  </div>
                  <div className="bg-destructive/10 p-4 rounded-md border border-destructive/20 flex-1">
                    <div className="text-xs font-mono uppercase text-destructive mb-1">Alerts Generated</div>
                    <div className="text-2xl font-mono font-bold text-destructive">{latestResult.alertsGenerated}</div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Confidence Scores</h3>
                  {latestResult.detections.map((det, i) => (
                    <div key={i} className="space-y-1.5">
                      <div className="flex justify-between font-mono text-xs">
                        <span className="uppercase">{det.label}</span>
                        <span>{Math.round(det.confidence * 100)}%</span>
                      </div>
                      <Progress value={det.confidence * 100} className="h-2" />
                    </div>
                  ))}
                  {latestResult.detections.length === 0 && (
                    <div className="text-center py-8 text-muted-foreground font-mono text-xs uppercase">
                      No recognized objects in frame.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-[300px] text-muted-foreground">
                <Crosshair className="w-8 h-8 mb-2 opacity-50" />
                <span className="font-mono text-xs uppercase tracking-wider">Awaiting Analysis Request</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-mono uppercase tracking-wider">Detection Logs</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {loadingHistory ? (
              [1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full" />)
            ) : detections?.map((record) => (
              <div key={record.id} className="p-4 border border-border bg-card rounded-md flex flex-col sm:flex-row justify-between gap-4 sm:items-center">
                <div>
                  <div className="font-mono text-xs text-muted-foreground mb-1">
                    Scan ID: #{record.id.toString().padStart(4, '0')} — {format(new Date(record.createdAt), "MMM dd, yyyy HH:mm:ss")}
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    {record.detections.map((det, i) => (
                      <span key={i} className="bg-primary/10 text-primary border border-primary/20 text-[0.65rem] px-2 py-0.5 rounded uppercase font-mono tracking-wider">
                        {det.label} ({Math.round(det.confidence * 100)}%)
                      </span>
                    ))}
                    {record.detections.length === 0 && (
                      <span className="text-[0.65rem] text-muted-foreground font-mono uppercase">Clean Scan</span>
                    )}
                  </div>
                </div>
                <Button variant="outline" size="sm" className="font-mono text-xs uppercase">View Archive</Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}