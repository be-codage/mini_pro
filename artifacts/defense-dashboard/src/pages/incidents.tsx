import React, { useState } from "react";
import { 
  useListIncidents, 
  useCreateIncident, 
  useUpdateIncident, 
  useDeleteIncident,
  getListIncidentsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { 
  Plus, Search, Edit2, Trash2, ShieldAlert, MoreHorizontal, Filter
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badges";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const incidentSchema = z.object({
  title: z.string().min(3, "Title required"),
  description: z.string().min(10, "Description required"),
  location: z.string().optional(),
});

type IncidentFormValues = z.infer<typeof incidentSchema>;

export default function Incidents() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: incidents, isLoading } = useListIncidents({
    search: search || undefined,
    status: statusFilter as any
  });

  const createMutation = useCreateIncident();
  const updateMutation = useUpdateIncident();
  const deleteMutation = useDeleteIncident();

  const form = useForm<IncidentFormValues>({
    resolver: zodResolver(incidentSchema),
    defaultValues: { title: "", description: "", location: "" }
  });

  const onSubmit = (data: IncidentFormValues) => {
    createMutation.mutate({ data }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListIncidentsQueryKey() });
        setIsCreateOpen(false);
        form.reset();
        toast({ title: "Incident Created", description: "New incident logged successfully." });
      }
    });
  };

  const handleStatusChange = (id: number, status: "new" | "investigating" | "resolved") => {
    updateMutation.mutate({ id, data: { status } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListIncidentsQueryKey() });
        toast({ title: "Status Updated", description: "Incident status has been updated." });
      }
    });
  };

  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to delete this incident?")) {
      deleteMutation.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListIncidentsQueryKey() });
          toast({ title: "Incident Deleted" });
        }
      });
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-wider text-foreground uppercase">Incident Registry</h1>
          <p className="text-sm text-muted-foreground font-mono mt-1">Manage and track operational events</p>
        </div>
        
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="font-mono uppercase tracking-wider">
              <Plus className="w-4 h-4 mr-2" /> Log Incident
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle className="font-mono uppercase tracking-wider">Log New Incident</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-mono text-xs uppercase tracking-wider">Designation / Title</FormLabel>
                      <FormControl>
                        <Input placeholder="Brief description of event" {...field} className="font-mono text-sm" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-mono text-xs uppercase tracking-wider">Details</FormLabel>
                      <FormControl>
                        <Input placeholder="Full event details..." {...field} className="font-mono text-sm" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-mono text-xs uppercase tracking-wider">Location (Optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="Sector / Grid" {...field} className="font-mono text-sm" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full font-mono uppercase tracking-widest mt-4" disabled={createMutation.isPending}>
                  {createMutation.isPending ? "Processing..." : "Submit Log"}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader className="py-4 px-6 border-b border-border">
          <div className="flex flex-col sm:flex-row gap-4 justify-between">
            <div className="relative w-full sm:w-96">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input 
                placeholder="Search database..." 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 font-mono text-sm"
              />
            </div>
            <div className="flex gap-2">
              <Button 
                variant={statusFilter === undefined ? "default" : "outline"} 
                size="sm" 
                onClick={() => setStatusFilter(undefined)}
                className="font-mono text-xs uppercase"
              >
                All
              </Button>
              <Button 
                variant={statusFilter === "new" ? "default" : "outline"} 
                size="sm" 
                onClick={() => setStatusFilter("new")}
                className="font-mono text-xs uppercase"
              >
                New
              </Button>
              <Button 
                variant={statusFilter === "investigating" ? "default" : "outline"} 
                size="sm" 
                onClick={() => setStatusFilter("investigating")}
                className="font-mono text-xs uppercase"
              >
                Active
              </Button>
              <Button 
                variant={statusFilter === "resolved" ? "default" : "outline"} 
                size="sm" 
                onClick={() => setStatusFilter("resolved")}
                className="font-mono text-xs uppercase"
              >
                Resolved
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead className="w-[100px] font-mono text-xs uppercase tracking-wider">ID</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">Designation</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">Location</TableHead>
                <TableHead className="w-[120px] font-mono text-xs uppercase tracking-wider">Status</TableHead>
                <TableHead className="w-[150px] font-mono text-xs uppercase tracking-wider">Logged</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-8 w-8 rounded-md" /></TableCell>
                  </TableRow>
                ))
              ) : incidents?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                    <ShieldAlert className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <span className="font-mono text-xs uppercase">No records found</span>
                  </TableCell>
                </TableRow>
              ) : (
                incidents?.map((incident) => (
                  <TableRow key={incident.id} className="hover:bg-muted/20">
                    <TableCell className="font-mono text-xs text-muted-foreground">#{incident.id.toString().padStart(4, '0')}</TableCell>
                    <TableCell>
                      <div className="font-medium">{incident.title}</div>
                      <div className="text-xs text-muted-foreground line-clamp-1">{incident.description}</div>
                    </TableCell>
                    <TableCell className="text-sm">{incident.location || "-"}</TableCell>
                    <TableCell><StatusBadge status={incident.status} /></TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {format(new Date(incident.createdAt), "MMM dd, HH:mm")}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48 font-mono text-xs">
                          <DropdownMenuItem onClick={() => handleStatusChange(incident.id, "new")}>
                            Mark as New
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleStatusChange(incident.id, "investigating")}>
                            Mark as Investigating
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleStatusChange(incident.id, "resolved")}>
                            Mark as Resolved
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive focus:bg-destructive/20 focus:text-destructive" onClick={() => handleDelete(incident.id)}>
                            <Trash2 className="w-4 h-4 mr-2" /> Delete Record
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}