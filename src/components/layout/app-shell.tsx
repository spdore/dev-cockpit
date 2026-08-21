"use client";

import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { CommandPalette } from "./command-palette";
import { useUIStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";
import { QuickCapture } from "@/components/dashboard/quick-capture";

export function AppShell({ children }: { children: React.ReactNode }) {
  const sidebarCollapsed = useUIStore((s) => s.sidebarCollapsed);

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div
        className={cn(
          "flex flex-1 flex-col overflow-hidden transition-all duration-200",
          "md:ml-0",
          sidebarCollapsed ? "md:pl-[60px]" : "md:pl-[220px]"
        )}
      >
        <Topbar />
        <main className="flex-1 overflow-y-auto bg-muted/30 pb-14 md:pb-0">{children}</main>
      </div>
      <CommandPalette />
      <QuickCapture />
    </div>
  );
}
