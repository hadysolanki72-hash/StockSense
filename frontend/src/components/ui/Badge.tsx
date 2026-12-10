"use client";

import React from "react";

export type BadgeVariant =
  | "in_stock"
  | "low_stock"
  | "out_of_stock"
  | "archived"
  | "owner"
  | "cashier"
  | "admin"
  | "sale"
  | "refund"
  | "partial"
  | "active"
  | "suspended"
  | "pending"
  | "accepted"
  | "expired"
  | "info"
  | "neutral";

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
  size?: "sm" | "md";
}

export function Badge({
  children,
  variant = "neutral",
  className = "",
  size = "md",
}: BadgeProps) {
  const baseStyles = "inline-flex items-center font-medium rounded-full border whitespace-nowrap shrink-0";

  const sizeStyles = {
    sm: "px-2 py-0.5 text-[11px]",
    md: "px-2.5 py-0.5 text-xs",
  };

  const variantStyles: Record<BadgeVariant, string> = {
    in_stock: "bg-success-bg text-success-text border-success-border",
    low_stock: "bg-warning-bg text-warning-text border-warning-border",
    out_of_stock: "bg-danger-bg text-danger-text border-danger-border",
    archived: "bg-surface-subtle text-text-muted border-border",
    owner: "bg-accent-subtle text-accent-text border-accent/20 font-semibold",
    cashier: "bg-surface-subtle text-text-secondary border-border font-medium",
    admin: "bg-admin-subtle text-admin-text border-admin/20 font-semibold",
    sale: "bg-success-bg text-success-text border-success-border",
    refund: "bg-danger-bg text-danger-text border-danger-border",
    partial: "bg-warning-bg text-warning-text border-warning-border",
    active: "bg-success-bg text-success-text border-success-border",
    suspended: "bg-danger-bg text-danger-text border-danger-border",
    pending: "bg-info-bg text-info-text border-info-border",
    accepted: "bg-success-bg text-success-text border-success-border",
    expired: "bg-surface-subtle text-text-muted border-border",
    info: "bg-info-bg text-info-text border-info-border",
    neutral: "bg-surface-subtle text-text-secondary border-border",
  };

  return (
    <span
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
