"use client";

import { Suspense, useState, type ReactNode } from "react";
import { Header } from "./header";
import { Sidebar } from "./sidebar";

export function DashboardShell({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="flex-1 bg-muted/40">
      <Suspense>
        <Sidebar open={sidebarOpen} onNavigate={closeSidebar} />
      </Suspense>
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}
      <div className="flex min-h-full flex-col md:pl-60">
        <Suspense>
          <Header onMenuClick={() => setSidebarOpen(true)} />
        </Suspense>
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
