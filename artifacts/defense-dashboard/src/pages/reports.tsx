import React, { useState } from "react";
import { 
  useListReports, 
  useGenerateReport, 
  useListIncidents,
  getListReportsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { 
  FileText, BrainCircuit, Shield, AlertCircle, FileBarChart2
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";

export default function Reports() {
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>("");
  
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: incidents, isLoading: loadingIncidents } = useListIncidents();
  const { data: reports, isLoading: loadingReports } = useListReports();
  const generateMutation = useGenerateReport();

  const handleGenerate = () => {
    if (!selectedIncidentId) return;

    generateMutation.mutate({ data: { incidentId: parseInt(selectedIncidentId) } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListReportsQueryKey() });
        toast({ title: "Intelligence Compiled", description: "AI analysis report has been generated." });
        setSelectedIncidentId("");
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Generation Failed", description: err.message });
      }
    });
  };

  return (
    <div className="p-6 space-y-6 h-full flex flex-col">
      <div>
        <h1 className="text-2xl font-bold tracking-wider text-foreground uppercase">Intelligence Reports</h1>
        <p className="text-sm text-muted-foreground font-mono mt-1">AI-synthesized situation analysis</p>
      </div>

      <Card className="bg-muted/10 border-primary/20">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4 items-end">
            <div className="flex-1 w-full space-y-2">
              <label className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Select Target Incident</label>
              <Select value={selectedIncidentId} onValueChange={setSelectedIncidentId} disabled={loadingIncidents}>
                <SelectTrigger className="font-mono text-sm bg-background">
                  <SelectValue placeholder="Select incident for analysis..." />
                </SelectTrigger>
                <SelectContent>
                  {incidents?.map(inc => (
                    <SelectItem key={inc.id} value={inc.id.toString()} className="font-mono text-sm">
                      #{inc.id.toString().padStart(4, '0')} - {inc.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button 
              onClick={handleGenerate} 
              disabled={!selectedIncidentId || generateMutation.isPending}
              className="w-full md:w-auto font-mono uppercase tracking-widest flex items-center gap-2"
            >
              {generateMutation.isPending ? (
                <><BrainCircuit className="w-4 h-4 animate-pulse" /> Processing...</>
              ) : (
                <><FileText className="w-4 h-4" /> Generate Intel</>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex-1 flex gap-6 overflow-hidden">
        <div className="w-full space-y-6 overflow-y-auto pb-6">
          {loadingReports ? (
            Array.from({length: 2}).map((_,i) => <Skeleton key={i} className="h-64 w-full" />)
          ) : reports?.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground bg-card rounded-xl border border-border">
              <FileBarChart2 className="w-12 h-12 mb-4 opacity-30" />
              <span className="font-mono text-sm uppercase tracking-wider">No intel reports available</span>
            </div>
          ) : (
            reports?.map((report) => (
              <Card key={report.id} className="overflow-hidden border-border/50 shadow-md">
                <CardHeader className="bg-muted/20 border-b border-border/50 py-3">
                  <div className="flex justify-between items-center">
                    <CardTitle className="text-sm font-mono uppercase tracking-wider flex items-center gap-2">
                      <BrainCircuit className="w-4 h-4 text-primary" /> 
                      Intel Summary #{report.id.toString().padStart(4, '0')}
                    </CardTitle>
                    <span className="text-[0.65rem] font-mono text-muted-foreground uppercase tracking-widest">
                      Ref: Incident #{report.incidentId.toString().padStart(4, '0')} • {format(new Date(report.createdAt), "MMM dd, yyyy")}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border/50">
                    <div className="p-5 space-y-3">
                      <div className="flex items-center gap-2 text-primary font-mono text-xs uppercase tracking-wider mb-2">
                        <FileText className="w-3.5 h-3.5" /> Summary
                      </div>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {report.summary || report.reportText}
                      </p>
                    </div>
                    
                    <div className="p-5 space-y-3">
                      <div className="flex items-center gap-2 text-destructive font-mono text-xs uppercase tracking-wider mb-2">
                        <AlertCircle className="w-3.5 h-3.5" /> Threat Assessment
                      </div>
                      <p className="text-sm text-foreground leading-relaxed">
                        {report.threatAssessment || "Pending deeper analysis."}
                      </p>
                    </div>

                    <div className="p-5 space-y-3">
                      <div className="flex items-center gap-2 text-blue-400 font-mono text-xs uppercase tracking-wider mb-2">
                        <Shield className="w-3.5 h-3.5" /> Recommended Action
                      </div>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {report.recommendedActions || "Standby for command directives."}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}