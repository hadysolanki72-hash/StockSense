"use client";

import React from "react";
import { Loader2 } from "lucide-react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "danger" | "danger-high" | "success" | "admin" | "ghost";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
  icon?: React.ReactNode;
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  isLoading = false,
  icon,
  className = "",
  disabled,
  ...props
}: ButtonProps) {
  const baseStyles =
    "inline-flex items-center justify-center font-medium transition-all duration-150 rounded-lg focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer select-none";

  const sizeStyles = {
    sm: "px-3 py-1.5 text-xs gap-1.5",
    md: "px-4 py-2 text-sm gap-2",
    lg: "px-5 py-2.5 text-base gap-2.5",
  };

  const variantStyles = {
    primary:
      "bg-accent text-white hover:bg-accent-hover focus:ring-accent shadow-xs active:scale-[0.99]",
    secondary:
      "bg-surface-subtle text-text hover:bg-border border border-border focus:ring-accent active:scale-[0.99]",
    outline:
      "bg-transparent text-text hover:bg-surface-subtle border border-border-strong focus:ring-accent active:scale-[0.99]",
    danger:
      "bg-danger text-white hover:bg-[#B91C1C] focus:ring-danger shadow-xs active:scale-[0.99]",
    "danger-high":
      "bg-[#B91C1C] text-white hover:bg-[#991B1B] focus:ring-[#B91C1C] shadow-xs active:scale-[0.99]",
    success:
      "bg-success text-white hover:bg-[#15803D] focus:ring-success shadow-xs active:scale-[0.99]",
    admin:
      "bg-admin text-white hover:bg-admin-hover focus:ring-admin shadow-xs active:scale-[0.99]",
    ghost:
      "bg-transparent text-text-secondary hover:text-text hover:bg-surface-subtle focus:ring-accent",
  };

  return (
    <button
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin text-current" />
      ) : icon ? (
        <span className="shrink-0">{icon}</span>
      ) : null}
      <span>{children}</span>
    </button>
  );
}
