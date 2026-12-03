"use client";

import { usePathname } from "next/navigation";
import { LogOut, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { navItems } from "@/lib/navigation";
import { logout } from "@/app/login/actions";

type HeaderProps = {
  onMenuClick: () => void;
};

export function Header({ onMenuClick }: HeaderProps) {
  const pathname = usePathname();
  const title =
    navItems.find((item) => pathname.startsWith(item.href))?.label ?? "ClinicFlow";

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background px-4 md:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="md:hidden"
        onClick={onMenuClick}
        aria-label="Open navigation"
      >
        <Menu />
      </Button>
      <h1 className="flex-1 text-lg font-semibold">{title}</h1>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="hidden sm:inline">Dr. Demo</span>
        <span className="flex size-8 items-center justify-center rounded-full bg-muted font-medium text-foreground">
          D
        </span>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => logout()}
          aria-label="Sign out"
        >
          <LogOut />
        </Button>
      </div>
    </header>
  );
}
