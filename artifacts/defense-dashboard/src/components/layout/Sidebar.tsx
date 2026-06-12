import React from "react";
import { Link, useLocation } from "wouter";
import { 
  ShieldAlert, 
  LayoutDashboard, 
  Map as MapIcon, 
  Crosshair, 
  FileText, 
  MessageSquare,
  LogOut,
  Shield
} from "lucide-react";
import { useAuthStore } from "@/hooks/use-auth";
import { useGetCurrentUser } from "@workspace/api-client-react";

export function Sidebar() {
  const [location] = useLocation();
  const setToken = useAuthStore((state) => state.setToken);
  const { data: user } = useGetCurrentUser();

  const handleLogout = () => {
    setToken(null);
  };

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/incidents", label: "Incidents", icon: ShieldAlert },
    { href: "/surveillance", label: "Surveillance", icon: Crosshair },
    { href: "/reports", label: "Intelligence Reports", icon: FileText },
    { href: "/communication", label: "Secure Comms", icon: MessageSquare },
    { href: "/map", label: "Tactical Map", icon: MapIcon },
  ];

  return (
    <aside className="w-64 bg-sidebar border-r border-sidebar-border flex flex-col h-screen text-sidebar-foreground">
      <div className="h-16 flex items-center px-6 border-b border-sidebar-border gap-3">
        <Shield className="w-6 h-6 text-primary" />
        <div>
          <h1 className="font-bold text-lg tracking-wider">SENTINEL</h1>
          <p className="text-[0.65rem] text-muted-foreground uppercase tracking-widest leading-none">Command Platform</p>
        </div>
      </div>

      <nav className="flex-1 py-4 flex flex-col gap-1 px-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
          return (
            <Link key={item.href} href={item.href}>
              <div className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors cursor-pointer ${
                isActive 
                  ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium" 
                  : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              }`}>
                <Icon className="w-5 h-5" />
                <span className="text-sm">{item.label}</span>
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-sidebar-border">
        <div className="flex items-center justify-between mb-4">
          <div className="flex flex-col">
            <span className="text-sm font-medium">{user?.name}</span>
            <span className="text-xs text-muted-foreground uppercase tracking-wider">{user?.role}</span>
          </div>
        </div>
        <button 
          onClick={handleLogout}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground text-sm transition-colors w-full px-2 py-2 rounded-md hover:bg-sidebar-accent/50"
        >
          <LogOut className="w-4 h-4" />
          <span>Disconnect</span>
        </button>
      </div>
    </aside>
  );
}