"use client";

import React from "react";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  icon?: React.ReactNode;
}

export function Input({
  label,
  error,
  helperText,
  icon,
  className = "",
  id,
  ...props
}: InputProps) {
  const inputId = id || props.name;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold text-text uppercase tracking-wider mb-1.5"
        >
          {label}
        </label>
      )}
      <div className="relative rounded-lg shadow-2xs">
        {icon && (
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-text-muted">
            {icon}
          </div>
        )}
        <input
          id={inputId}
          className={`block w-full rounded-lg border bg-surface px-3.5 py-2 text-sm text-text placeholder:text-text-muted transition-colors focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent disabled:bg-surface-subtle disabled:text-text-muted ${
            icon ? "pl-9" : ""
          } ${
            error
              ? "border-danger text-danger-text focus:ring-danger focus:border-danger"
              : "border-border-strong hover:border-text-muted"
          } ${className}`}
          {...props}
        />
      </div>
      {error && <p className="mt-1 text-xs text-danger-text font-medium">{error}</p>}
      {helperText && !error && (
        <p className="mt-1 text-xs text-text-muted">{helperText}</p>
      )}
    </div>
  );
}
