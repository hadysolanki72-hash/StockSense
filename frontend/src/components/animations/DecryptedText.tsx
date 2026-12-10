"use client";

import React, {
  useEffect,
  useState,
  useRef,
  useCallback,
  useMemo,
} from "react";

export interface DecryptedTextProps {
  text: string;
  speed?: number;
  maxIterations?: number;
  sequential?: boolean;
  revealDirection?: "start" | "end" | "center" | "random";
  useOriginalCharsOnly?: boolean;
  characters?: string;
  className?: string;
  parentClassName?: string;
  encryptedClassName?: string;
  animateOn?: "view" | "hover" | "inViewHover" | "click" | "all";
  effect?: "scramble" | string;
  hoverRadius?: number;
  scrambleColor?: string;
  loop?: boolean;
  loopDelay?: number;
  clickMode?: "once" | "toggle" | "none";
  style?: React.CSSProperties;
}

export default function DecryptedText({
  text,
  speed = 50,
  maxIterations = 10,
  sequential = true,
  revealDirection = "start",
  useOriginalCharsOnly = false,
  characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!@#$%^&*()_+",
  className = "",
  parentClassName = "",
  encryptedClassName = "font-mono opacity-80",
  animateOn = "view",
  hoverRadius = 0,
  scrambleColor = "",
  loop = false,
  loopDelay = 2000,
  clickMode = "once",
  style,
}: DecryptedTextProps) {
  const [displayText, setDisplayText] = useState<string>(text);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [revealedIndices, setRevealedIndices] = useState<Set<number>>(new Set());
  const [hoverScrambledIndices, setHoverScrambledIndices] = useState<
    Map<number, string>
  >(new Map());
  const [hasAnimatedView, setHasAnimatedView] = useState<boolean>(false);

  const containerRef = useRef<HTMLSpanElement>(null);
  const charRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const hoverTimeouts = useRef<Map<number, NodeJS.Timeout>>(new Map());
  const loopTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Available characters pool
  const availableChars = useMemo(() => {
    if (useOriginalCharsOnly) {
      const unique = Array.from(new Set(text.replace(/\s+/g, "")));
      return unique.length > 0 ? unique : ["#", "*", "%"];
    }
    return characters.split("");
  }, [useOriginalCharsOnly, text, characters]);

  const getRandomChar = useCallback(() => {
    return availableChars[Math.floor(Math.random() * availableChars.length)];
  }, [availableChars]);

  // Order of revelation indices based on revealDirection
  const orderedIndices = useMemo(() => {
    const indices: number[] = [];
    for (let i = 0; i < text.length; i++) {
      indices.push(i);
    }

    if (revealDirection === "end") {
      return indices.reverse();
    } else if (revealDirection === "center") {
      const mid = Math.floor(text.length / 2);
      const result: number[] = [];
      for (let i = 0; i <= mid; i++) {
        if (mid + i < text.length) result.push(mid + i);
        if (i !== 0 && mid - i >= 0) result.push(mid - i);
      }
      return result;
    } else if (revealDirection === "random") {
      const shuffled = [...indices];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      return shuffled;
    }
    return indices; // "start"
  }, [text, revealDirection]);

  // Trigger Decryption Sequence
  const triggerAnimation = useCallback(() => {
    if (loopTimeoutRef.current) {
      clearTimeout(loopTimeoutRef.current);
      loopTimeoutRef.current = null;
    }
    setRevealedIndices(new Set());
    setIsAnimating(true);
  }, []);

  // Main animation interval
  useEffect(() => {
    if (!isAnimating) return;

    let iteration = 0;
    // For longer paragraphs, advance multiple characters per frame so the decrypt is rhythmic
    const revealStep = sequential
      ? Math.max(1, Math.ceil(text.length / 75))
      : Math.max(1, Math.ceil(text.length / (maxIterations * 2)));

    const interval = setInterval(() => {
      setRevealedIndices((prev) => {
        const next = new Set(prev);

        if (sequential) {
          let added = 0;
          for (let i = 0; i < orderedIndices.length; i++) {
            const idx = orderedIndices[i];
            if (!next.has(idx)) {
              next.add(idx);
              added++;
              if (added >= revealStep) break;
            }
          }
        } else {
          for (let i = 0; i < text.length; i++) {
            if (Math.random() < 0.25 || iteration >= maxIterations) {
              next.add(i);
            }
          }
        }

        const newStr = text
          .split("")
          .map((ch, idx) => {
            if (ch === " ") return " ";
            if (next.has(idx)) return text[idx];
            return getRandomChar();
          })
          .join("");

        setDisplayText(newStr);

        if (next.size >= text.length) {
          clearInterval(interval);
          setIsAnimating(false);
          setDisplayText(text);

          if (loop) {
            loopTimeoutRef.current = setTimeout(() => {
              triggerAnimation();
            }, loopDelay);
          }
        }

        return next;
      });

      iteration++;
      if (iteration > maxIterations + text.length) {
        clearInterval(interval);
        setIsAnimating(false);
        setDisplayText(text);
      }
    }, speed);

    return () => {
      clearInterval(interval);
    };
  }, [
    isAnimating,
    text,
    speed,
    maxIterations,
    sequential,
    orderedIndices,
    getRandomChar,
    loop,
    loopDelay,
    triggerAnimation,
  ]);

  // Viewport Intersection Observer
  useEffect(() => {
    const shouldObserveView =
      animateOn === "view" ||
      animateOn === "inViewHover" ||
      animateOn === "all";

    if (!shouldObserveView || hasAnimatedView) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          triggerAnimation();
          setHasAnimatedView(true);
        }
      },
      { threshold: 0.15 }
    );

    const el = containerRef.current;
    if (el) observer.observe(el);

    return () => {
      if (el) observer.unobserve(el);
    };
  }, [animateOn, hasAnimatedView, triggerAnimation]);

  // Hover & Proximity Handler
  const handleMouseMove = (e: React.MouseEvent<HTMLSpanElement>) => {
    const allowsHover =
      animateOn === "hover" ||
      animateOn === "inViewHover" ||
      animateOn === "all";

    if (!allowsHover) return;

    // If hoverRadius is 0, a simple mouse hover triggers full re-decryption
    if (hoverRadius <= 0) {
      if (!isAnimating) triggerAnimation();
      return;
    }

    // Proximity scrambling based on hoverRadius
    const mouseX = e.clientX;
    const mouseY = e.clientY;

    const newlyScrambled = new Map(hoverScrambledIndices);

    for (let i = 0; i < text.length; i++) {
      if (text[i] === " ") continue;
      const charEl = charRefs.current[i];
      if (!charEl) continue;

      const rect = charEl.getBoundingClientRect();
      const charX = rect.left + rect.width / 2;
      const charY = rect.top + rect.height / 2;
      const dist = Math.hypot(mouseX - charX, mouseY - charY);

      if (dist <= hoverRadius) {
        newlyScrambled.set(i, getRandomChar());

        // Clear existing reset timer for this character
        if (hoverTimeouts.current.has(i)) {
          clearTimeout(hoverTimeouts.current.get(i)!);
        }

        // Schedule recovery back to actual character
        const timeout = setTimeout(() => {
          setHoverScrambledIndices((prev) => {
            const updated = new Map(prev);
            updated.delete(i);
            return updated;
          });
          hoverTimeouts.current.delete(i);
        }, 400);

        hoverTimeouts.current.set(i, timeout);
      }
    }

    setHoverScrambledIndices(newlyScrambled);
  };

  const handleMouseEnter = () => {
    const allowsHover =
      animateOn === "hover" ||
      animateOn === "inViewHover" ||
      animateOn === "all";

    if (allowsHover && hoverRadius <= 0 && !isAnimating) {
      triggerAnimation();
    }
  };

  // Click Trigger
  const handleClick = () => {
    if (clickMode === "none") return;
    if (clickMode === "once" && !isAnimating) {
      triggerAnimation();
    } else if (clickMode === "toggle") {
      if (isAnimating) {
        setIsAnimating(false);
        setDisplayText(text);
        setRevealedIndices(new Set(Array.from({ length: text.length }, (_, i) => i)));
      } else {
        triggerAnimation();
      }
    }
  };

  // Cleanup timeouts on unmount
  useEffect(() => {
    const timeouts = hoverTimeouts.current;
    return () => {
      timeouts.forEach((t) => clearTimeout(t));
      if (loopTimeoutRef.current) clearTimeout(loopTimeoutRef.current);
    };
  }, []);

  // Tokenize text into words preserving whitespace for clean line-wrapping
  const tokens = useMemo(() => {
    const parts = text.split(/(\s+)/);
    let charOffset = 0;

    return parts.map((part) => {
      const startIndex = charOffset;
      const isSpace = /^\s+$/.test(part);
      charOffset += part.length;
      return { part, startIndex, isSpace };
    });
  }, [text]);

  return (
    <span
      ref={containerRef}
      className={`inline-block select-none transition-colors ${parentClassName}`}
      style={style}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onClick={handleClick}
    >
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {tokens.map((token, tIdx) => {
          if (token.isSpace) {
            return <React.Fragment key={tIdx}>{token.part}</React.Fragment>;
          }

          return (
            <span key={tIdx} className="inline-block whitespace-nowrap">
              {token.part.split("").map((_, relIdx) => {
                const charIdx = token.startIndex + relIdx;
                const isHoverScrambled = hoverScrambledIndices.has(charIdx);
                const isDecrypted =
                  (revealedIndices.has(charIdx) || !isAnimating) &&
                  !isHoverScrambled;

                const displayChar = isHoverScrambled
                  ? hoverScrambledIndices.get(charIdx)!
                  : displayText[charIdx] || text[charIdx];

                const activeColor =
                  !isDecrypted && scrambleColor ? scrambleColor : undefined;

                return (
                  <span
                    key={charIdx}
                    ref={(el) => {
                      charRefs.current[charIdx] = el;
                    }}
                    style={{
                      color: activeColor,
                      transition: "color 0.15s ease",
                    }}
                    className={
                      isDecrypted
                        ? className
                        : `${encryptedClassName} ${className}`
                    }
                  >
                    {displayChar}
                  </span>
                );
              })}
            </span>
          );
        })}
      </span>
    </span>
  );
}
