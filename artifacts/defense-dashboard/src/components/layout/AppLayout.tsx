import React from "react";
import { Sidebar } from "./Sidebar";
import { useAlertPoller } from "@/hooks/use-alert-poller";

function AlertPoller() {
  useAlertPoller();
  return null;
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      <AlertPoller />
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
