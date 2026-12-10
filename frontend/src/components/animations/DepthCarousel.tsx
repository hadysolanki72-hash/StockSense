"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import gsap from "gsap";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface DepthCarouselItem {
  image: string;
  alt?: string;
  title?: string;
  subtitle?: string;
  description?: string;
  tag?: string;
}

export interface DepthCarouselProps {
  items: DepthCarouselItem[];
  depth?: number;
  spread?: number;
  tilt?: number;
  tiltDirection?: "left" | "right";
  perspective?: number;
  visibleCards?: number;
  falloff?: number;
  blur?: number;
  autoplay?: boolean;
  loop?: boolean;
  cardWidth?: number;
  cardHeight?: number;
  radius?: number;
  tint?: string;
  duration?: number;
  ease?: string;
  autoplayDelay?: number;
  showControls?: boolean;
  showIndicators?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onChange?: (index: number) => void;
}

export default function DepthCarousel({
  items = [],
  depth = 220,
  spread = 90,
  tilt = 22,
  tiltDirection = "right",
  perspective = 1400,
  visibleCards = 4,
  falloff = 0.2,
  blur = 6,
  autoplay = false,
  loop = true,
  cardWidth = 300,
  cardHeight = 380,
  radius = 18,
  tint = "#05060a",
  duration = 700,
  ease = "power3.out",
  autoplayDelay = 3200,
  showControls = true,
  showIndicators = true,
  className = "",
  style = {},
  onChange,
}: DepthCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<(HTMLDivElement | null)[]>([]);
  const isDragging = useRef(false);
  const startX = useRef(0);
  const currentDragX = useRef(0);
  const autoplayTimer = useRef<NodeJS.Timeout | null>(null);
  const isHovered = useRef(false);

  const total = items.length;

  const getDistance = useCallback(
    (index: number) => {
      if (!loop) return index - activeIndex;
      let diff = index - activeIndex;
      if (diff > total / 2) diff -= total;
      if (diff < -total / 2) diff += total;
      return diff;
    },
    [activeIndex, loop, total]
  );

  const goTo = useCallback(
    (targetIndex: number) => {
      let next = targetIndex;
      if (loop) {
        next = (targetIndex % total + total) % total;
      } else {
        next = Math.max(0, Math.min(targetIndex, total - 1));
      }
      setActiveIndex(next);
      if (onChange) onChange(next);
    },
    [loop, onChange, total]
  );

  const next = useCallback(() => {
    goTo(activeIndex + 1);
  }, [activeIndex, goTo]);

  const prev = useCallback(() => {
    goTo(activeIndex - 1);
  }, [activeIndex, goTo]);

  // Autoplay
  useEffect(() => {
    if (!autoplay || total <= 1) return;
    const tick = () => {
      if (!isHovered.current && !isDragging.current) {
        goTo(activeIndex + 1);
      }
    };
    autoplayTimer.current = setInterval(tick, autoplayDelay);
    return () => {
      if (autoplayTimer.current) clearInterval(autoplayTimer.current);
    };
  }, [autoplay, activeIndex, autoplayDelay, goTo, total]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const inView = rect.top < window.innerHeight && rect.bottom > 0;
      if (!inView) return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        prev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [next, prev]);

  // GSAP 3D card layout animation
  useEffect(() => {
    const sign = tiltDirection === "right" ? 1 : -1;
    const durSec = duration / 1000;

    cardsRef.current.forEach((cardEl, i) => {
      if (!cardEl) return;
      const d = getDistance(i);
      const isVisible = d >= 0 && d <= visibleCards;
      const isPast = d < 0;

      if (d === 0) {
        // Active Center Card
        gsap.to(cardEl, {
          x: 0,
          y: 0,
          z: 0,
          rotateY: 0,
          scale: 1,
          opacity: 1,
          filter: "blur(0px)",
          zIndex: visibleCards + 10,
          duration: durSec,
          ease: ease,
          pointerEvents: "auto",
        });
      } else if (isVisible) {
        // Receding stack cards
        const xPos = sign * d * spread;
        const zPos = -d * depth;
        const rotY = sign * -tilt;
        const cardOpacity = Math.max(0, 1 - d * falloff);
        const cardBlur = (d / visibleCards) * blur;

        gsap.to(cardEl, {
          x: xPos,
          y: 0,
          z: zPos,
          rotateY: rotY,
          scale: 1,
          opacity: cardOpacity,
          filter: `blur(${cardBlur}px)`,
          zIndex: visibleCards - d + 5,
          duration: durSec,
          ease: ease,
          pointerEvents: "auto",
        });
      } else if (isPast) {
        // Card that just slid out to the opposite side
        const xPos = -sign * spread * 1.2;
        const zPos = -depth * 0.8;
        const rotY = -sign * tilt * 0.8;

        gsap.to(cardEl, {
          x: xPos,
          y: 0,
          z: zPos,
          rotateY: rotY,
          scale: 0.95,
          opacity: 0,
          filter: `blur(${blur}px)`,
          zIndex: 0,
          duration: durSec * 0.8,
          ease: ease,
          pointerEvents: "none",
        });
      } else {
        // Hidden deep in the stack
        const xPos = sign * (visibleCards + 1) * spread;
        const zPos = -(visibleCards + 1) * depth;

        gsap.to(cardEl, {
          x: xPos,
          y: 0,
          z: zPos,
          rotateY: sign * -tilt,
          scale: 0.85,
          opacity: 0,
          filter: `blur(${blur * 1.5}px)`,
          zIndex: 0,
          duration: durSec * 0.6,
          ease: ease,
          pointerEvents: "none",
        });
      }
    });
  }, [activeIndex, blur, depth, duration, ease, falloff, getDistance, spread, tilt, tiltDirection, visibleCards]);

  // Drag and Swipe Handlers
  const handlePointerDown = (e: React.PointerEvent) => {
    isDragging.current = true;
    startX.current = e.clientX;
    currentDragX.current = e.clientX;
    if (containerRef.current) {
      containerRef.current.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging.current) return;
    currentDragX.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDragging.current) return;
    isDragging.current = false;
    if (containerRef.current && containerRef.current.hasPointerCapture(e.pointerId)) {
      containerRef.current.releasePointerCapture(e.pointerId);
    }

    const deltaX = currentDragX.current - startX.current;
    const threshold = 40;
    if (deltaX < -threshold) {
      next();
    } else if (deltaX > threshold) {
      prev();
    }
  };

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => {
        isHovered.current = true;
      }}
      onMouseLeave={() => {
        isHovered.current = false;
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative w-full h-full flex flex-col items-center justify-center select-none overflow-hidden touch-none ${className}`}
      style={{
        perspective: `${perspective}px`,
        ...style,
      }}
    >
      {/* 3D Rail Stage */}
      <div
        className="relative flex items-center justify-center w-full"
        style={{
          height: `${cardHeight + 40}px`,
          transformStyle: "preserve-3d",
        }}
      >
        {items.map((item, index) => {
          const isActive = index === activeIndex;

          return (
            <div
              key={index}
              ref={(el) => {
                cardsRef.current[index] = el;
              }}
              onClick={() => {
                if (!isActive) goTo(index);
              }}
              style={{
                width: `${cardWidth}px`,
                height: `${cardHeight}px`,
                borderRadius: `${radius}px`,
                position: "absolute",
                transformStyle: "preserve-3d",
                cursor: isActive ? "default" : "pointer",
              }}
              className="overflow-hidden shadow-2xl border border-white/10 group transition-shadow duration-300 hover:border-accent/40"
            >
              {/* Background Image */}
              <img
                src={item.image}
                alt={item.alt || `Slide ${index + 1}`}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                draggable={false}
              />

              {/* Tint / Ambient Vignette Gradient */}
              <div
                className="absolute inset-0 transition-opacity duration-300"
                style={{
                  background: `linear-gradient(to top, ${tint} 0%, ${tint}e6 40%, ${tint}99 70%, transparent 100%)`,
                }}
              />

              {/* Card Metadata / Content */}
              {(item.title || item.description || item.tag) && (
                <div className="absolute inset-0 p-6 flex flex-col justify-between text-left z-10 pointer-events-none">
                  <div className="flex items-center justify-between">
                    {item.tag ? (
                      <span className="font-mono text-[10px] font-bold text-accent-text px-2 py-0.5 rounded bg-surface/90 border border-border backdrop-blur-md">
                        {item.tag}
                      </span>
                    ) : (
                      <span className="font-mono text-xs font-bold text-accent-text px-2.5 py-1 rounded-md bg-surface/90 border border-border backdrop-blur-md">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                    )}
                  </div>

                  <div>
                    {item.title && (
                      <h4 className="text-lg font-bold text-white tracking-tight mb-1.5 drop-shadow-md">
                        {item.title}
                      </h4>
                    )}
                    {item.description && (
                      <p className="text-xs sm:text-sm text-text-secondary leading-relaxed line-clamp-3 drop-shadow-sm">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Controls & Indicators */}
      {(showControls || showIndicators) && (
        <div className="relative z-30 flex items-center justify-center gap-6 mt-6">
          {showControls && (
            <button
              type="button"
              onClick={prev}
              aria-label="Previous card"
              className="w-10 h-10 rounded-full border border-border bg-surface/80 backdrop-blur-md text-text flex items-center justify-center hover:bg-surface hover:border-accent hover:text-accent transition-all duration-200 shadow-md active:scale-95"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          {showIndicators && (
            <div className="flex items-center gap-2">
              {items.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => goTo(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                  className={`transition-all duration-300 rounded-full ${
                    idx === activeIndex
                      ? "w-7 h-2 bg-accent shadow-sm shadow-accent/40"
                      : "w-2 h-2 bg-border-strong hover:bg-text-secondary"
                  }`}
                />
              ))}
            </div>
          )}

          {showControls && (
            <button
              type="button"
              onClick={next}
              aria-label="Next card"
              className="w-10 h-10 rounded-full border border-border bg-surface/80 backdrop-blur-md text-text flex items-center justify-center hover:bg-surface hover:border-accent hover:text-accent transition-all duration-200 shadow-md active:scale-95"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
