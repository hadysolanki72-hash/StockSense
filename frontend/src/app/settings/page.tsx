"use client";

import React, { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Settings,
  Users,
  Building2,
  Mail,
  Copy,
  Check,
  UserPlus,
  ShieldAlert,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { api, TenantSettings, TenantMember } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { activeTenant } = useAuth();
  const isOwner = activeTenant?.role === "OWNER";

  // Form states
  const [currency, setCurrency] = useState("INR");
  const [taxLabel, setTaxLabel] = useState("GST");
  const [taxRate, setTaxRate] = useState<number>(5.0);
  const [taxInclusive, setTaxInclusive] = useState<boolean>(false);
  const [invoicePrefix, setInvoicePrefix] = useState("INV-");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Invite Cashier states
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [generatedInviteLink, setGeneratedInviteLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Queries
  const { data: settings } = useQuery<TenantSettings>({
    queryKey: ["tenant-settings", activeTenant?.tenant_id],
    queryFn: () => api.business.getSettings(),
    enabled: Boolean(activeTenant?.tenant_id),
  });

  const { data: members, isLoading: membersLoading } = useQuery<TenantMember[]>({
    queryKey: ["tenant-members", activeTenant?.tenant_id],
    queryFn: () => api.business.getMembers(),
    enabled: Boolean(activeTenant?.tenant_id),
  });

  useEffect(() => {
    if (settings) {
      setCurrency(settings.currency);
      setTaxLabel(settings.tax_label);
      setTaxRate(settings.tax_rate);
      setTaxInclusive(settings.tax_inclusive);
      setInvoicePrefix(settings.invoice_prefix);
      setTimezone(settings.timezone);
    }
  }, [settings]);

  // Update Settings Mutation
  const updateSettingsMutation = useMutation({
    mutationFn: () =>
      api.business.updateSettings({
        currency,
        tax_label: taxLabel,
        tax_rate: taxRate,
        tax_inclusive: taxInclusive,
        invoice_prefix: invoicePrefix,
        timezone,
      }),
    onSuccess: () => {
      setSaveSuccess(true);
      queryClient.invalidateQueries({ queryKey: ["tenant-settings"] });
      setTimeout(() => setSaveSuccess(false), 3000);
    },
  });

  // Invite Cashier Mutation
  const inviteMutation = useMutation({
    mutationFn: (email: string) => api.business.inviteCashier(email),
    onSuccess: (data) => {
      const baseUrl = window.location.origin;
      setGeneratedInviteLink(`${baseUrl}/join?token=${data.token}`);
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ["tenant-members"] });
    },
    onError: (err: any) => {
      setErrorMsg(err?.message || "Failed to generate invitation.");
    },
  });

  const handleCopyLink = () => {
    if (generatedInviteLink) {
      navigator.clipboard.writeText(generatedInviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-surface p-6 rounded-2xl border border-border shadow-xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-text tracking-tight">
              Business Settings &amp; Team
            </h1>
            <p className="text-xs sm:text-sm text-text-muted mt-1">
              Configure currency, GST/VAT tax rates, invoice numbering, and cashier team access
            </p>
          </div>
        </div>

        {/* Business Settings Card */}
        <div className="bg-surface p-6 rounded-2xl border border-border shadow-xs">
          <div className="flex items-center justify-between pb-4 border-b border-border mb-5">
            <div>
              <h2 className="text-base font-bold text-text">Financial &amp; Invoicing Rules</h2>
              <p className="text-xs text-text-muted">Affects checkout tax calculation and invoice prefixes</p>
            </div>
            {saveSuccess && (
              <span className="flex items-center gap-1 text-xs text-success-text font-bold animate-in fade-in">
                <CheckCircle2 className="w-4 h-4" /> Settings Saved!
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-text uppercase tracking-wider mb-1.5">
                Operating Currency
              </label>
              <select
                value={currency}
                disabled={!isOwner}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3 py-2 bg-surface-subtle border border-border-strong rounded-lg text-xs font-medium text-text focus:ring-2 focus:ring-accent"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text uppercase tracking-wider mb-1.5">
                Tax Scheme Label
              </label>
              <input
                type="text"
                value={taxLabel}
                disabled={!isOwner}
                onChange={(e) => setTaxLabel(e.target.value)}
                className="w-full px-3 py-2 bg-surface-subtle border border-border-strong rounded-lg text-xs text-text focus:ring-2 focus:ring-accent"
                placeholder="GST / VAT"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-text uppercase tracking-wider mb-1.5">
                Tax Rate (%)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={taxRate}
                disabled={!isOwner}
                onChange={(e) => setTaxRate(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 bg-surface-subtle border border-border-strong rounded-lg text-xs font-bold tabular text-text focus:ring-2 focus:ring-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-text uppercase tracking-wider mb-1.5">
                Invoice Prefix
              </label>
              <input
                type="text"
                value={invoicePrefix}
                disabled={!isOwner}
                onChange={(e) => setInvoicePrefix(e.target.value)}
                className="w-full px-3 py-2 bg-surface-subtle border border-border-strong rounded-lg text-xs font-mono font-bold text-text focus:ring-2 focus:ring-accent"
                placeholder="ALPHA-"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-text uppercase tracking-wider mb-1.5">
                Business Timezone
              </label>
              <select
                value={timezone}
                disabled={!isOwner}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full px-3 py-2 bg-surface-subtle border border-border-strong rounded-lg text-xs font-medium text-text focus:ring-2 focus:ring-accent"
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST +5:30)</option>
                <option value="UTC">UTC (GMT +0:00)</option>
                <option value="America/New_York">America/New_York (EST)</option>
              </select>
            </div>

            <div className="pt-6 flex items-center gap-2">
              <input
                type="checkbox"
                id="taxInc"
                checked={taxInclusive}
                disabled={!isOwner}
                onChange={(e) => setTaxInclusive(e.target.checked)}
                className="w-4 h-4 text-accent rounded-sm"
              />
              <label htmlFor="taxInc" className="text-xs font-semibold text-text cursor-pointer">
                Prices in Catalog are Tax Inclusive
              </label>
            </div>
          </div>

          {isOwner && (
            <div className="mt-6 pt-4 border-t border-border flex justify-end">
              <Button
                variant="primary"
                isLoading={updateSettingsMutation.isPending}
                onClick={() => updateSettingsMutation.mutate()}
              >
                Save Settings Changes
              </Button>
            </div>
          )}
        </div>

        {/* Team Members & Cashier Management */}
        <div className="bg-surface p-6 rounded-2xl border border-border shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-border gap-3">
            <div>
              <h2 className="text-base font-bold text-text">Cashier Team Members</h2>
              <p className="text-xs text-text-muted">Manage staff roles and invite retail cashiers</p>
            </div>

            {isOwner && (
              <Button
                variant="primary"
                size="sm"
                icon={<UserPlus className="w-3.5 h-3.5" />}
                onClick={() => {
                  setGeneratedInviteLink(null);
                  setInviteEmail("");
                  setErrorMsg(null);
                  setIsInviteOpen(true);
                }}
              >
                Invite Cashier
              </Button>
            )}
          </div>

          <div className="overflow-x-auto mt-4">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-subtle border-b border-border text-text-muted font-semibold uppercase">
                <tr>
                  <th className="py-2.5 px-3">Team Member</th>
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 px-3 text-center">Role</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-right">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {membersLoading ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-text-muted">
                      Loading team members...
                    </td>
                  </tr>
                ) : !members?.length ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-text-muted">
                      No team members found.
                    </td>
                  </tr>
                ) : (
                  members.map((m) => (
                    <tr key={m.id} className="hover:bg-surface-subtle/50">
                      <td className="py-3 px-3 font-semibold text-text">
                        {m.full_name || "Team Member"}
                      </td>
                      <td className="py-3 px-3 text-text-muted">{m.email}</td>
                      <td className="py-3 px-3 text-center">
                        <Badge variant={m.role === "OWNER" ? "owner" : "cashier"}>
                          {m.role === "OWNER" ? "Owner" : "Cashier"}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <Badge variant={m.is_active ? "active" : "neutral"}>
                          {m.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-right tabular text-text-secondary">
                        {new Date(m.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Invite Cashier Modal */}
      <Modal
        isOpen={isInviteOpen}
        onClose={() => setIsInviteOpen(false)}
        title="Invite Cashier to Store"
        description="Generates an invitation token link granting CASHIER role"
        maxWidth="md"
      >
        <div className="space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-danger-bg border border-danger-border text-xs text-danger-text flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-danger" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!generatedInviteLink ? (
            <div>
              <Input
                label="Cashier Email Address"
                placeholder="e.g. cashier@walkmart.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                icon={<Mail className="w-4 h-4" />}
                required
              />
              <div className="pt-4 flex justify-end gap-3">
                <Button variant="secondary" onClick={() => setIsInviteOpen(false)}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  disabled={!inviteEmail.includes("@")}
                  isLoading={inviteMutation.isPending}
                  onClick={() => inviteMutation.mutate(inviteEmail)}
                >
                  Generate Invitation
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-accent-subtle border border-accent/20 text-xs text-accent-text">
                <div className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-accent" /> Invitation Link Generated!
                </div>
                <p className="mt-1 text-[11px] text-text-secondary">
                  Share this invitation link with your staff member to grant them Cashier POS access.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={generatedInviteLink}
                  className="w-full px-3 py-2 bg-surface-subtle border border-border-strong rounded-lg text-xs font-mono text-text"
                />
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleCopyLink}
                  icon={copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                >
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>

              <div className="pt-2 flex justify-end">
                <Button variant="secondary" onClick={() => setIsInviteOpen(false)}>
                  Done
                </Button>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </AppShell>
  );
}
