"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "@/lib/constants";
import { useUIStore } from "@/stores/ui-store";
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  Calendar,
  Settings,
  PanelLeftClose,
  PanelLeft,
  BookOpen,
  Sparkles,
} from "lucide-react";
const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard, FolderKanban, CheckSquare, Calendar, BookOpen, Sparkles, Settings,
};

export function Sidebar() {
  const pathname = usePathname();
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const toggle = useUIStore((s) => s.toggleSidebar);

  return (
    <>
    <aside
      className={cn(
        "fixed left-0 top-0 z-40 hidden h-full flex-col border-r border-border bg-sidebar transition-all duration-200 md:flex",
        collapsed ? "w-[60px]" : "w-[220px]"
      )}
    >
      {/* Logo */}
      <div className="flex h-14 items-center justify-center border-b border-border px-3">
        {collapsed ? (
          <span className="text-lg font-bold text-primary">D</span>
        ) : (
          <span className="text-sm font-semibold tracking-tight">DevCockpit</span>
        )}
      </div>

      {/* Nav Items */}
      <nav className="flex-1 flex flex-col gap-1 p-2">
        {NAV_ITEMS.map((item) => {
          const Icon = ICON_MAP[item.icon];
          const isActive = pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors w-full",
                "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                isActive
                  ? "bg-sidebar-primary text-sidebar-primary-foreground"
                  : "text-sidebar-foreground"
              )}
            >
              <Icon className="h-5 w-5 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Toggle button */}
      <div className="border-t border-border p-2">
        <button
          onClick={toggle}
          aria-label={collapsed ? "展开侧边栏" : "收起侧边栏"}
          className="flex w-full items-center justify-center rounded-lg p-2 text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
        >
          {collapsed ? (
            <PanelLeft className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
      </div>
    </aside>
    <nav className="fixed inset-x-0 bottom-0 z-50 flex h-14 items-center justify-around border-t border-border bg-background/95 px-1 backdrop-blur md:hidden" aria-label="移动端主导航">
      {NAV_ITEMS.slice(0, 6).map((item) => { const Icon = ICON_MAP[item.icon]; const isActive = pathname.startsWith(item.href); return <Link key={item.href} href={item.href} aria-label={item.label} className={cn("flex min-w-0 flex-1 flex-col items-center gap-0.5 py-1 text-[9px]", isActive ? "text-primary" : "text-muted-foreground")}><Icon className="h-4 w-4" /></Link>; })}
    </nav>
    </>
  );
}
