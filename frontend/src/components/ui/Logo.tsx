"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useTheme } from "@/lib/theme-context";

interface LogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  href?: string | null;
  priority?: boolean;
}

const sizeMap = {
  sm: { height: 20, width: 126, class: "h-5 w-auto" },
  md: { height: 26, width: 164, class: "h-6.5 w-auto" },
  lg: { height: 34, width: 214, class: "h-8.5 w-auto" },
  xl: { height: 44, width: 278, class: "h-11 w-auto" },
};

export function Logo({
  size = "md",
  className = "",
  href = "/dashboard",
  priority = false,
}: LogoProps) {
  const currentSize = sizeMap[size];
  const { theme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted ? theme === "dark" : false;

  const content = (
    <div className={`inline-flex items-center shrink-0 ${className}`}>
      {/* Light theme logo */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/stocksense-logo-light.png"
        alt="StockSense"
        width={currentSize.width}
        height={currentSize.height}
        className={`${currentSize.class} object-contain ${
          mounted
            ? isDark
              ? "hidden"
              : "inline-block"
            : "inline-block dark:hidden"
        } select-none`}
        loading={priority ? "eager" : "lazy"}
      />
      {/* Dark theme logo */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/stocksense-logo-dark.png"
        alt="StockSense"
        width={currentSize.width}
        height={currentSize.height}
        className={`${currentSize.class} object-contain ${
          mounted
            ? isDark
              ? "inline-block"
              : "hidden"
            : "hidden dark:inline-block"
        } select-none`}
        loading={priority ? "eager" : "lazy"}
      />
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="inline-flex items-center focus:outline-hidden">
        {content}
      </Link>
    );
  }

  return content;
}

export default Logo;
