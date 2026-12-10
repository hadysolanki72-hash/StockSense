"use client";

import React from "react";

interface ShinyTextProps {
  text: string;
  disabled?: boolean;
  speed?: number; // Duration in seconds
  className?: string;
  gradient?: string;
}

export default function ShinyText({
  text,
  disabled = false,
  speed = 4,
  className = "",
  gradient,
}: ShinyTextProps) {
  const defaultGradient =
    "linear-gradient(110deg, rgba(255,255,255,0.4) 35%, rgba(255,255,255,1) 50%, rgba(255,255,255,0.4) 65%)";

  return (
    <span
      className={`inline-block bg-clip-text select-none ${
        disabled ? "" : "animate-shine"
      } ${className}`}
      style={{
        backgroundImage: gradient || defaultGradient,
        backgroundSize: "220% 100%",
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        WebkitTextFillColor: "transparent",
        color: "transparent",
        animationDuration: `${speed}s`,
      }}
    >
      {text}
    </span>
  );
}
