"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Store, Building2, ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";
import { api, setLocalToken, setSelectedTenantId } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Logo } from "@/components/ui/Logo";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshPrincipal } = useAuth();

  const [step, setStep] = useState<1 | 2>(1);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Step 1: User Account
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Step 2: Business Onboarding
  const [businessName, setBusinessName] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [taxLabel, setTaxLabel] = useState("GST");
  const [taxRate, setTaxRate] = useState<number>(5.0);
  const [taxInclusive, setTaxInclusive] = useState(false);

  const handleStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !email || !password) {
      setError("All fields are required");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await api.auth.register({
        email,
        password,
        full_name: fullName,
      });
      setLocalToken(res.access_token);
      setStep(2);
    } catch (err: any) {
      setError(err?.message || "Registration failed. Email may already be registered.");
    } finally {
      setLoading(false);
    }
  };

  const handleStep2 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName) {
      setError("Business Name is required");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const tenant = await api.auth.onboard({
        business_name: businessName,
        currency,
        tax_rate: taxRate,
        tax_inclusive: taxInclusive,
      });
      setSelectedTenantId(tenant.tenant_id);
      await refreshPrincipal();
      router.push("/dashboard");
    } catch (err: any) {
      setError(err?.message || "Business onboarding failed.");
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
          {step === 1 ? "Create your owner account" : "Onboard your business"}
        </h2>
        <p className="mt-1.5 text-xs text-text-muted">
          {step === 1 ? "Step 1 of 2 • Identity setup" : "Step 2 of 2 • Multi-tenant ledger setup"}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-sm border border-[#E2DFD7] sm:rounded-2xl sm:px-10">
          {error && (
            <div className="mb-5 p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={handleStep1} className="space-y-4">
              <Input
                id="fullName"
                name="fullName"
                label="Full Name"
                placeholder="e.g. Ramesh Patel"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />

              <Input
                id="email"
                name="email"
                type="email"
                label="Work Email"
                placeholder="e.g. ramesh@supermart.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <Input
                id="password"
                name="password"
                type="password"
                label="Password (min 8 characters)"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
              />

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  className="w-full"
                  size="lg"
                  isLoading={loading}
                  icon={<ArrowRight className="w-4 h-4" />}
                >
                  Continue to Business Details
                </Button>
              </div>

              <div className="mt-4 text-center text-xs text-[#5F6C68]">
                Already have an account?{" "}
                <Link href="/login" className="font-semibold text-[#0F5C4D] hover:underline">
                  Sign in
                </Link>
              </div>
            </form>
          ) : (
            <form onSubmit={handleStep2} className="space-y-4">
              <div className="p-3 rounded-lg bg-[#EAF4F1] border border-[#B7DCD4] flex items-center gap-2.5 text-xs text-[#0F5C4D] mb-4">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0F5C4D]" />
                <span>Account created! Now name your retail business tenant.</span>
              </div>

              <Input
                id="businessName"
                name="businessName"
                label="Business / Store Name"
                placeholder="e.g. Patel Supermarket &amp; Retail"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                icon={<Building2 className="w-4 h-4" />}
                required
              />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1C2321] uppercase tracking-wider mb-1.5">
                    Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="block w-full rounded-lg border border-[#D3CEC4] bg-white px-3 py-2 text-sm text-[#1C2321] focus:ring-2 focus:ring-[#0F5C4D]"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1C2321] uppercase tracking-wider mb-1.5">
                    Tax Label
                  </label>
                  <input
                    type="text"
                    value={taxLabel}
                    onChange={(e) => setTaxLabel(e.target.value)}
                    className="block w-full rounded-lg border border-[#D3CEC4] bg-white px-3 py-2 text-sm text-[#1C2321] focus:ring-2 focus:ring-[#0F5C4D]"
                    placeholder="GST / VAT"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-xs font-semibold text-[#1C2321] uppercase tracking-wider mb-1.5">
                    Tax Rate (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={taxRate}
                    onChange={(e) => setTaxRate(parseFloat(e.target.value) || 0)}
                    className="block w-full rounded-lg border border-[#D3CEC4] bg-white px-3 py-2 text-sm text-[#1C2321] focus:ring-2 focus:ring-[#0F5C4D]"
                  />
                </div>

                <div className="pt-5 flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="taxInclusive"
                    checked={taxInclusive}
                    onChange={(e) => setTaxInclusive(e.target.checked)}
                    className="w-4 h-4 text-[#0F5C4D] rounded-sm border-[#D3CEC4] focus:ring-[#0F5C4D]"
                  />
                  <label htmlFor="taxInclusive" className="text-xs text-[#1C2321] font-medium cursor-pointer">
                    Tax Inclusive
                  </label>
                </div>
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  className="w-full"
                  size="lg"
                  isLoading={loading}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  Launch StockSense Workspace
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
