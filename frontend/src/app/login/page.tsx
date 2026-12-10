"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Store, Lock, Mail, ArrowRight, ShieldCheck, UserCheck, AlertCircle, RefreshCw } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { API_BASE_URL } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Logo } from "@/components/ui/Logo";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [backendStatus, setBackendStatus] = useState<"checking" | "online" | "offline">("checking");

  const checkBackendHealth = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/health`, { method: "GET", cache: "no-store" });
      if (res.ok) {
        setBackendStatus("online");
        return;
      }
      setBackendStatus("offline");
    } catch {
      setBackendStatus("offline");
    }
  };

  useEffect(() => {
    checkBackendHealth();
    const interval = setInterval(checkBackendHealth, 3500);
    return () => clearInterval(interval);
  }, []);

  const getFriendlyErrorMessage = (err: any) => {
    const raw = err?.message || String(err || "");
    if (
      raw.toLowerCase().includes("failed to fetch") ||
      raw.toLowerCase().includes("networkerror") ||
      raw.toLowerCase().includes("connection refused")
    ) {
      return "Cannot connect to StockSense backend API at http://localhost:8000. Please ensure the backend server is running.";
    }
    return raw || "Failed to log in. Please check your credentials.";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError("Email address is required");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await login(email, password || "password123");
    } catch (err: any) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = async (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError(null);
    setLoading(true);
    try {
      await login(demoEmail, demoPass);
    } catch (err: any) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg flex flex-col justify-center py-12 sm:px-6 lg:px-8 transition-colors">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex justify-center mb-1">
          <Logo size="lg" href="/" priority />
        </div>
        <h2 className="mt-4 text-2xl font-bold tracking-tight text-text">
          Sign in to your account
        </h2>
        <p className="mt-1.5 text-xs text-text-muted">
          Dual-mode authentication &bull; Local Development &amp; Multi-Tenant SaaS
        </p>

        {/* Backend Connectivity Status Pill */}
        <div className="mt-3 flex items-center justify-center gap-2">
          {backendStatus === "online" ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live API Connected &bull; Port 8000
            </span>
          ) : backendStatus === "offline" ? (
            <div className="inline-flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-accent-subtle text-accent border border-accent/30">
                <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                Cloud Demo Mode Active &bull; Instant 1-Click Access
              </span>
              <button
                type="button"
                onClick={checkBackendHealth}
                className="text-[10px] text-text-muted hover:text-text underline cursor-pointer"
                title="Check if local backend at http://localhost:8000 is active"
              >
                Sync Local API
              </button>
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-surface-subtle text-text-muted border border-border">
              <RefreshCw className="w-2.5 h-2.5 animate-spin" />
              Checking API status...
            </span>
          )}
        </div>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-surface py-8 px-6 shadow-sm border border-border sm:rounded-2xl sm:px-10">
          {error && (
            <div className="mb-5 p-3 rounded-lg bg-danger-bg border border-danger-border flex items-start gap-2.5 text-xs text-danger-text">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-danger" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              id="email"
              name="email"
              type="email"
              label="Email Address"
              placeholder="e.g. rakeshpatel@walkmart.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              icon={<Mail className="w-4 h-4" />}
              required
            />

            <Input
              id="password"
              name="password"
              type="password"
              label="Password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              icon={<Lock className="w-4 h-4" />}
            />

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                className="w-full font-bold"
                size="lg"
                isLoading={loading}
                icon={<ArrowRight className="w-4 h-4" />}
              >
                Sign In to Workspace
              </Button>
            </div>
          </form>

          {/* Walkmart Supermarket Team Logins */}
          <div className="mt-8 pt-6 border-t border-border">
            <div className="text-[11px] font-semibold text-text-muted uppercase tracking-wider text-center mb-3">
              1-Click Walkmart Supermarket Team Logins
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleQuickLogin("rakeshpatel@walkmart.com", "OWNERPASSWORD123#")}
                className="col-span-2 p-2.5 rounded-lg border border-accent/40 bg-accent-subtle hover:bg-accent-subtle/80 text-left transition-colors cursor-pointer"
              >
                <div className="font-semibold text-accent flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4" /> Rakesh Patel
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-accent/10 text-accent">Store Owner</span>
                </div>
                <div className="text-[11px] text-text-muted mt-0.5">rakeshpatel@walkmart.com &bull; Full Access &bull; All 587 Products</div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickLogin("mananpatel@walkmart.com", "CASHIERPASSWORD26")}
                className="p-2.5 rounded-lg border border-border bg-surface-subtle hover:bg-accent-subtle hover:border-accent/30 text-left transition-colors cursor-pointer"
              >
                <div className="font-semibold text-accent flex items-center gap-1">
                  <Store className="w-3.5 h-3.5" /> Manan Patel
                </div>
                <div className="text-[10px] text-text-muted truncate">Cashier 1 &bull; POS Terminal</div>
                <div className="text-[9px] text-text-subtle font-mono truncate">mananpatel@walkmart.com</div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickLogin("devpatel@walkmart.com", "CASHIERPASSWORD26")}
                className="p-2.5 rounded-lg border border-border bg-surface-subtle hover:bg-accent-subtle hover:border-accent/30 text-left transition-colors cursor-pointer"
              >
                <div className="font-semibold text-accent flex items-center gap-1">
                  <Store className="w-3.5 h-3.5" /> Dev Patel
                </div>
                <div className="text-[10px] text-text-muted truncate">Cashier 2 &bull; POS Terminal</div>
                <div className="text-[9px] text-text-subtle font-mono truncate">devpatel@walkmart.com</div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickLogin("jugalpatel@walkmart.com", "CASHIERPASSWORD26")}
                className="col-span-2 p-2.5 rounded-lg border border-border bg-surface-subtle hover:bg-accent-subtle hover:border-accent/30 text-left transition-colors cursor-pointer"
              >
                <div className="font-semibold text-accent flex items-center gap-1">
                  <Store className="w-3.5 h-3.5" /> Jugal Patel
                </div>
                <div className="text-[10px] text-text-muted truncate">Cashier 3 &bull; POS Terminal &bull; Simultaneous Operations</div>
                <div className="text-[9px] text-text-subtle font-mono truncate">jugalpatel@walkmart.com</div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickLogin("admin@stocksense.local", "adminpassword")}
                className="col-span-2 p-2.5 rounded-lg border border-admin/30 bg-admin-subtle hover:bg-admin-subtle/80 text-left transition-colors cursor-pointer"
              >
                <div className="font-semibold text-admin-text flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> Platform Administrator
                </div>
                <div className="text-[11px] text-text-muted truncate">admin@stocksense.local &bull; Global Telemetry &bull; Single-Tenant Monitoring</div>
              </button>
            </div>
          </div>

          <div className="mt-6 text-center text-xs text-text-muted">
            Need a new business?{" "}
            <Link href="/register" className="font-semibold text-accent hover:underline">
              Create a tenant account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
