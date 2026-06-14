import React from "react";
import { Redirect } from "wouter";
import { useAuthStore } from "@/hooks/use-auth";
import { useGetCurrentUser } from "@workspace/api-client-react";
import { Loader2 } from "lucide-react";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((state) => state.token);
  
  const { data: user, isLoading, error } = useGetCurrentUser({
    query: {
      enabled: !!token,
      retry: false,
    } as any
  });

  if (!token || error) {
    return <Redirect to="/login" />;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center text-primary">
        <Loader2 className="w-8 h-8 animate-spin mb-4" />
        <p className="font-mono text-sm tracking-widest uppercase">Establishing Secure Connection...</p>
      </div>
    );
  }

  return <>{children}</>;
}