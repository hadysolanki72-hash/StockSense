"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  api,
  CurrentPrincipal,
  getLocalToken,
  getSelectedTenantId,
  removeLocalToken,
  setLocalToken,
  setSelectedTenantId,
  TenantContext,
  UserProfile,
} from "./api";

interface AuthContextType {
  user: UserProfile | null;
  activeTenant: TenantContext | null;
  availableTenants: TenantContext[];
  isLoading: boolean;
  login: (email: string, password?: string) => Promise<void>;
  logout: () => void;
  switchTenant: (tenantId: string) => void;
  refreshPrincipal: () => Promise<void>;
  isPlatformAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeTenant, setActiveTenant] = useState<TenantContext | null>(null);
  const [availableTenants, setAvailableTenants] = useState<TenantContext[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState<boolean>(false);

  const refreshPrincipal = async () => {
    try {
      const token = getLocalToken();
      if (!token) {
        setUser(null);
        setActiveTenant(null);
        setAvailableTenants([]);
        setIsPlatformAdmin(false);
        setIsLoading(false);
        return;
      }

      const principal: CurrentPrincipal = await api.auth.getMe();
      setUser(principal.user);
      setAvailableTenants(principal.available_tenants || []);
      setIsPlatformAdmin(Boolean(principal.is_platform_admin || principal.user.email === "admin@stocksense.local" || principal.user.email?.includes("admin")));

      const savedTenantId = getSelectedTenantId();
      if (savedTenantId && principal.available_tenants?.some((t) => t.tenant_id === savedTenantId)) {
        const found = principal.available_tenants.find((t) => t.tenant_id === savedTenantId)!;
        setActiveTenant(found);
      } else if (principal.active_tenant) {
        setActiveTenant(principal.active_tenant);
        setSelectedTenantId(principal.active_tenant.tenant_id);
      } else if (principal.available_tenants?.length > 0) {
        setActiveTenant(principal.available_tenants[0]);
        setSelectedTenantId(principal.available_tenants[0].tenant_id);
      } else if ((principal as any).tenant) {
        const t = (principal as any).tenant;
        const fallback: TenantContext = {
          tenant_id: String(t.id),
          tenant_name: t.business_name,
          plan_tier: t.plan_tier,
          role: ((principal as any).role as "OWNER" | "CASHIER") || "OWNER",
        };
        setActiveTenant(fallback);
        setSelectedTenantId(fallback.tenant_id);
      } else {
        setActiveTenant(null);
      }
    } catch (err) {
      console.error("Auth fetch failed:", err);
      removeLocalToken();
      setUser(null);
      setActiveTenant(null);
      setIsPlatformAdmin(false);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshPrincipal();
  }, []);

  const login = async (email: string, password?: string) => {
    setIsLoading(true);
    try {
      if (typeof window !== "undefined") {
        localStorage.removeItem("stocksense_active_tenant");
      }
      const res = await api.auth.login({ email, password });
      setLocalToken(res.access_token);
      await refreshPrincipal();
      if (email.includes("admin")) {
        router.push("/admin");
      } else {
        router.push("/dashboard");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    removeLocalToken();
    setUser(null);
    setActiveTenant(null);
    setAvailableTenants([]);
    setIsPlatformAdmin(false);
    router.push("/login");
  };

  const switchTenant = (tenantId: string) => {
    const found = availableTenants.find((t) => t.tenant_id === tenantId);
    if (found) {
      setActiveTenant(found);
      setSelectedTenantId(tenantId);
      window.location.reload();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        activeTenant,
        availableTenants,
        isLoading,
        login,
        logout,
        switchTenant,
        refreshPrincipal,
        isPlatformAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
