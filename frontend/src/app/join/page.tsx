"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Store, UserCheck, AlertCircle, CheckCircle2, ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";

function JoinContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const { user, refreshPrincipal } = useAuth();

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAccept = async () => {
    if (!token) {
      setError("No invitation token found in URL");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await api.auth.acceptInvitation(token);
      setSuccess(true);
      await refreshPrincipal();
      setTimeout(() => {
        router.push("/pos");
      }, 1500);
    } catch (err: any) {
      setError(err?.message || "Failed to accept invitation. The link may be expired.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white py-8 px-6 shadow-sm border border-[#E2DFD7] sm:rounded-2xl sm:px-10">
      {success ? (
        <div className="text-center py-6">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-[#1C2321]">Invitation Accepted!</h3>
          <p className="text-xs text-[#5F6C68] mt-2">
            You are now a CASHIER for this business. Redirecting to Point of Sale terminal...
          </p>
        </div>
      ) : (
        <div>
          {error && (
            <div className="mb-5 p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {!user ? (
            <div className="text-center space-y-4">
              <p className="text-xs text-[#5F6C68]">
                You have been invited to join a business tenant on StockSense as a Cashier.
                Please sign in with your account first.
              </p>
              <Link href={`/login?redirect=/join?token=${token}`}>
                <Button variant="primary" className="w-full">
                  Sign In to Accept
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4 text-center">
              <div className="w-12 h-12 rounded-full bg-[#EAF4F1] text-[#0F5C4D] flex items-center justify-center mx-auto">
                <UserCheck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#1C2321]">Accept Cashier Invitation</h3>
                <p className="text-xs text-[#5F6C68] mt-1">
                  Logged in as <span className="font-semibold">{user.email}</span>
                </p>
              </div>

              <div className="pt-2">
                <Button
                  onClick={handleAccept}
                  variant="primary"
                  className="w-full"
                  size="lg"
                  isLoading={loading}
                  icon={<ArrowRight className="w-4 h-4" />}
                >
                  Accept &amp; Open POS Counter
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function JoinPage() {
  return (
    <div className="min-h-screen bg-bg flex flex-col justify-center py-12 sm:px-6 lg:px-8 transition-colors">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center mb-6">
        <div className="inline-flex justify-center">
          <Logo size="lg" href="/" priority />
        </div>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Suspense fallback={<div className="p-8 text-center text-xs text-text-muted">Loading invitation...</div>}>
          <JoinContent />
        </Suspense>
      </div>
    </div>
  );
}
