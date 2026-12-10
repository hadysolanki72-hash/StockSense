"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  Boxes,
  Receipt,
  Bell,
  BarChart3,
  FileSpreadsheet,
  Settings,
  ShieldCheck,
  Building2,
  ChevronDown,
  LogOut,
  Menu,
  X,
  Store,
  Sun,
  Moon,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { Badge } from "@/components/ui/Badge";
import { Logo } from "@/components/ui/Logo";
import { Button } from "@/components/ui/Button";

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const { user, activeTenant, availableTenants, switchTenant, logout, isPlatformAdmin } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [tenantDropdownOpen, setTenantDropdownOpen] = useState(false);

  const isOwner = activeTenant?.role === "OWNER";
  const isAdminRoute = pathname?.startsWith("/admin");

  const navigation = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Point of Sale", href: "/pos", icon: ShoppingCart, badge: "POS" },
    { name: "Inventory", href: "/inventory", icon: Boxes },
    { name: "Sales & Invoices", href: "/sales", icon: Receipt },
    { name: "Alert Center", href: "/alerts", icon: Bell },
    { name: "Analytics", href: "/analytics", icon: BarChart3, ownerOnly: true },
    { name: "Reports & Exports", href: "/reports", icon: FileSpreadsheet, ownerOnly: true },
    { name: "Settings", href: "/settings", icon: Settings, ownerOnly: true },
  ];

  if (isPlatformAdmin) {
    navigation.push({ name: "Platform Admin", href: "/admin", icon: ShieldCheck, ownerOnly: false });
  }

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text transition-colors duration-150">
      {/* Platform Admin Top Banner (§7: full-width strip, --admin-accent fill, white text, 32px tall) */}
      {isAdminRoute && (
        <div className="h-8 bg-admin text-white text-xs font-semibold px-4 flex items-center justify-between shadow-2xs z-50">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-300" />
            <span>PLATFORM ADMIN CONSOLE &bull; Cross-Tenant System Operations &amp; Telemetry</span>
          </div>
          <Link
            href="/dashboard"
            className="text-[11px] underline opacity-90 hover:opacity-100 transition-opacity"
          >
            Return to Store App &rarr;
          </Link>
        </div>
      )}

      {/* Top Header */}
      <header className="sticky top-0 z-40 bg-surface border-b border-border h-16 flex items-center justify-between px-4 sm:px-6 shadow-2xs">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-1.5 rounded-lg text-text-secondary hover:bg-surface-subtle"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div className="flex items-center">
            <Logo size="md" href="/dashboard" />
          </div>

          {/* Business / Tenant Selector */}
          {activeTenant && (
            <div className="relative ml-2 sm:ml-4">
              <button
                onClick={() => setTenantDropdownOpen(!tenantDropdownOpen)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-surface-subtle hover:bg-border/40 text-xs font-medium text-text transition-colors cursor-pointer"
              >
                <Building2 className="w-3.5 h-3.5 text-accent" />
                <span className="font-semibold max-w-[140px] truncate">{activeTenant.tenant_name}</span>
                <Badge variant={activeTenant.role === "OWNER" ? "owner" : "cashier"} size="sm">
                  {activeTenant.role}
                </Badge>
                <ChevronDown className="w-3.5 h-3.5 text-text-muted" />
              </button>

              {tenantDropdownOpen && (
                <div className="absolute left-0 mt-1 w-64 rounded-xl bg-surface-raised border border-border shadow-lg py-1 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted border-b border-border">
                    Select Active Tenant
                  </div>
                  {availableTenants.map((t) => (
                    <button
                      key={t.tenant_id}
                      onClick={() => {
                        switchTenant(t.tenant_id);
                        setTenantDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-surface-subtle transition-colors cursor-pointer ${
                        t.tenant_id === activeTenant.tenant_id ? "bg-accent-subtle font-semibold text-accent-text" : "text-text"
                      }`}
                    >
                      <span className="truncate">{t.tenant_name}</span>
                      <Badge variant={t.role === "OWNER" ? "owner" : "cashier"} size="sm">
                        {t.role}
                      </Badge>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Light / Dark Mode Toggle */}
          <button
            onClick={toggleTheme}
            aria-label="Toggle Theme"
            className="p-2 rounded-lg text-text-secondary hover:text-text hover:bg-surface-subtle border border-transparent hover:border-border transition-colors cursor-pointer"
            title={`Switch to ${theme === "light" ? "Dark" : "Light"} Mode`}
          >
            {theme === "light" ? (
              <Moon className="w-4 h-4 text-text-secondary" />
            ) : (
              <Sun className="w-4 h-4 text-warning" />
            )}
          </button>

          <Link href="/pos">
            <Button size="sm" variant="primary" icon={<ShoppingCart className="w-3.5 h-3.5" />}>
              Open POS
            </Button>
          </Link>

          {/* User Profile & Logout */}
          <div className="flex items-center gap-2 pl-2 border-l border-border">
            <div className="hidden sm:block text-right">
              <div className="text-xs font-semibold text-text">{user?.full_name || user?.email}</div>
              <div className="text-[11px] text-text-muted">{user?.email}</div>
            </div>
            <button
              onClick={logout}
              title="Sign Out"
              className="p-2 rounded-lg text-text-muted hover:text-danger hover:bg-danger-bg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex flex-col w-60 bg-surface border-r border-border py-4 px-3 shrink-0">
          <div className="space-y-1">
            {navigation.map((item) => {
              if (item.ownerOnly && !isOwner) return null;
              const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname?.startsWith(`${item.href}`));
              const isItemAdmin = item.href === "/admin";
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? isItemAdmin
                        ? "bg-admin-subtle text-admin-text font-semibold"
                        : "bg-accent-subtle text-accent-text font-semibold"
                      : "text-text-secondary hover:bg-surface-subtle hover:text-text"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 ${isActive ? (isItemAdmin ? "text-admin-text" : "text-accent-text") : "text-text-muted"}`} />
                    <span>{item.name}</span>
                  </div>
                  {item.badge && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-accent text-white">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>

          {/* Ledger & Version Stamp */}
          <div className="mt-auto pt-4 border-t border-border text-[11px] text-text-muted px-3">
            <div className="font-medium text-text-secondary">StockSense SaaS Platform</div>
            <div>Enterprise Retail v1.0</div>
          </div>
        </aside>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative w-64 max-w-xs bg-surface h-full shadow-xl flex flex-col py-4 px-3 z-10 animate-in slide-in-from-left duration-150">
              <div className="flex items-center justify-between pb-3 border-b border-border px-2 mb-2">
                <Logo size="sm" href="/dashboard" />
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 rounded-md text-text-secondary hover:bg-surface-subtle"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-1">
                {navigation.map((item) => {
                  if (item.ownerOnly && !isOwner) return null;
                  const isActive = pathname === item.href;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium ${
                        isActive
                          ? "bg-accent-subtle text-accent-text font-semibold"
                          : "text-text-secondary hover:bg-surface-subtle hover:text-text"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className="w-4 h-4" />
                        <span>{item.name}</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Main Workspace Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
