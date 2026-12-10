"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import {
  Receipt,
  TrendingUp,
  Boxes,
  Lock,
  ArrowRight,
  Database,
  Store,
  Sparkles,
  CheckCircle2,
  Cpu,
  GraduationCap,
  Layers,
  Building2,
  Users,
  X,
  Send,
  Barcode,
  Clock,
  ChevronRight,
  Award,
  Bell,
  ShieldCheck,
  FileText,
} from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import DecryptedText from "@/components/animations/DecryptedText";
import TextType from "@/components/animations/TextType";
import CountUp from "@/components/animations/CountUp";
import MaskedHeading from "@/components/animations/MaskedHeading";
import ScrollExpand from "@/components/animations/ScrollExpand";
import GooeyNav from "@/components/animations/GooeyNav";
import TechText from "@/components/animations/TechText";
import PixelCard from "@/components/animations/PixelCard";
import FlexCarousel, { FlexCarouselItem } from "@/components/animations/FlexCarousel";
import ScrollFloat from "@/components/animations/ScrollFloat";
import DepthCarousel, { DepthCarouselItem } from "@/components/animations/DepthCarousel";
import StrokeText from "@/components/animations/StrokeText";
import VariableProximity from "@/components/animations/VariableProximity";

const architectureItems: FlexCarouselItem[] = [
  {
    src: "/images/carousel/pos-checkout.jpg",
    alt: "Sub-100ms POS Checkout",
    title: "Sub-100ms POS Checkout",
    subtitle: "Scan-first cashier register with real-time stock decrements and 80mm thermal receipt printing.",
    tag: "01 // CHECKOUT & POS"
  },
  {
    src: "/images/carousel/database-rls.jpg",
    alt: "PostgreSQL Row-Level Security",
    title: "PostgreSQL Row-Level Security",
    subtitle: "Shared database infrastructure with hard cryptographic tenant boundaries (cross-tenant 404).",
    tag: "02 // DATA ISOLATION"
  },
  {
    src: "/images/carousel/cost-masking.jpg",
    alt: "Role-Based Cost Masking (D4)",
    title: "Role-Based Cost Masking (D4)",
    subtitle: "Supplier purchase costs and profit margins stripped at the API serialization boundary.",
    tag: "03 // D4 ROLE MASKING"
  },
  {
    src: "/images/carousel/dead-stock.jpg",
    alt: "Tri-State Dead-Stock Engine",
    title: "Tri-State Dead-Stock Engine",
    subtitle: "Unfreezes working capital by classifying inventory into tri-state velocity states.",
    tag: "04 // CAPITAL PRESERVATION"
  },
  {
    src: "/images/carousel/audit-ledger.jpg",
    alt: "GAAP-Compliant Audit Ledger",
    title: "GAAP-Compliant Audit Ledger",
    subtitle: "Write-once immutable sales ledgers with compensatory credit note auditing.",
    tag: "05 // IMMUTABLE LEDGER"
  },
  {
    src: "/images/carousel/multi-vertical.jpg",
    alt: "Multi-Vertical Retail Engine",
    title: "Multi-Vertical Retail Engine",
    subtitle: "Universally pre-configured for Supermarkets, Consumer Electronics, Fashion Boutiques & Pharmacies.",
    tag: "06 // MULTI-VERTICAL"
  }
];

const reasonCarouselItems: DepthCarouselItem[] = [
  {
    image: "/images/reasons/reason-1.jpg",
    alt: "Stock that stays accurate",
    title: "1. Stock that stays accurate",
    description: "Every sale reduces stock automatically, so your records match your shelves. No more tally books or end-of-month spreadsheet fixes.",
    tag: "01 // AUTOMATED DEDUCTION"
  },
  {
    image: "/images/reasons/reason-2.jpg",
    alt: "A fast, simple checkout",
    title: "2. A fast, simple checkout",
    description: "Scan a barcode or search by name, and the bill is ready in seconds. Cashiers can start using it with no training, and every sale produces a proper invoice.",
    tag: "02 // FAST CHECKOUT"
  },
  {
    image: "/images/reasons/reason-3.jpg",
    alt: "Know before you run out",
    title: "3. Know before you run out",
    description: "Set a reorder level for each product. StockSense alerts you when stock runs low, so you restock before shelves go empty.",
    tag: "03 // REORDER ALERTS"
  },
  {
    image: "/images/reasons/reason-4.jpg",
    alt: "See where your money is stuck",
    title: "4. See where your money is stuck",
    description: "Find products that haven’t sold in months and see how much capital they tie up. Track sales trends, compare month against month, and learn which categories earn the most.",
    tag: "04 // CAPITAL & MARGINS"
  },
  {
    image: "/images/reasons/reason-5.jpg",
    alt: "Control who sees what",
    title: "5. Control who sees what",
    description: "Owners see everything: costs, margins, reports and settings. Cashiers see only what they need to sell. Purchase prices stay hidden from the checkout counter.",
    tag: "05 // ROLE PERMISSIONS"
  },
  {
    image: "/images/reasons/reason-6.jpg",
    alt: "Your data stays yours",
    title: "6. Your data stays yours",
    description: "Each business is kept separate from every other business on the platform, enforced at the database level. Sales records can’t be edited or deleted. Returns are recorded as credit notes, so your books stay honest and auditable.",
    tag: "06 // RLS ISOLATION"
  },
  {
    image: "/images/reasons/reason-7.jpg",
    alt: "Reports when you need them",
    title: "7. Reports when you need them",
    description: "Download inventory and sales reports as PDF or CSV for your accountant, your tax filing or your own review.",
    tag: "07 // AUDIT READY"
  }
];

const navItems = [
  { label: "Overview", href: "#what-is-stocksense" },
  { label: "Architecture", href: "#architecture" },
  { label: "Why StockSense", href: "#why-stocksense" },
  { label: "Enterprise", href: "#licensing" }
];

export default function HomePage() {
  const b2bContainerRef = useRef<HTMLDivElement>(null);
  const [reasonsView, setReasonsView] = useState<"carousel" | "grid">("carousel");
  const [isLicenseModalOpen, setIsLicenseModalOpen] = useState(false);
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [storeType, setStoreType] = useState("Retail Store / Commercial Enterprise");

  const handleLicenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormSubmitted(true);
    setTimeout(() => {
      setIsLicenseModalOpen(false);
      setFormSubmitted(false);
      setBusinessName("");
      setContactPhone("");
    }, 2200);
  };

  return (
    <div className="min-h-screen bg-bg text-text selection:bg-accent selection:text-white relative overflow-x-clip font-sans">
      {/* Background Ambient Glows & Dot Grid */}
      <div className="absolute inset-0 bg-dot-pattern pointer-events-none opacity-60 z-0" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[450px] bg-accent/10 blur-[130px] rounded-full pointer-events-none -z-10 animate-pulse-slow" />
      <div className="absolute top-[800px] right-0 w-[500px] h-[400px] bg-admin/10 blur-[120px] rounded-full pointer-events-none -z-10" />

      {/* ========================================================= */}
      {/* 1. TOP NAVIGATION BAR */}
      {/* ========================================================= */}
      <header className="sticky top-0 z-50 w-full border-b border-border/70 bg-surface/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto h-20 px-6 sm:px-10 flex items-center justify-between gap-6">
          {/* Brand Logo */}
          <div className="flex items-center shrink-0">
            <Logo size="md" href="/" priority />
          </div>

          {/* Center Quick Jump Links - Animated GooeyNav Island Pill */}
          <div className="hidden md:flex items-center justify-center">
            <GooeyNav
              items={navItems}
              initialActiveIndex={0}
              theme="dark"
              size="sm"
              color="#4F46E5"
              activeTextColor="#FFFFFF"
              colors={["#4F46E5", "#6366F1", "#818CF8", "#10B981"]}
              frame
              particleCount={15}
              spread={56}
              animationTime={600}
              timeVariance={300}
              gooeyness={0.5}
              wobble={0.5}
              hoverEffect
            />
          </div>

          {/* Right Action Elements */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setIsLicenseModalOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border/80 bg-surface hover:bg-surface-subtle text-xs font-semibold text-text transition-all hover:border-accent/40 shadow-2xs whitespace-nowrap"
            >
              <Building2 className="w-3.5 h-3.5 text-accent" />
              <span>Request Access</span>
            </button>

            {/* SIGN IN OPTION FOR AUTHORIZED USERS */}
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-white text-xs font-bold transition-all shadow-md shadow-accent/20 hover:shadow-accent/30 hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 text-white/90" />
              <span>Sign In</span>
            </Link>
          </div>
        </div>
      </header>

      {/* ========================================================= */}
      {/* 2. HERO SECTION */}
      {/* ========================================================= */}
      <section className="relative pt-20 pb-24 px-6 lg:px-14 max-w-6xl mx-auto text-center z-10">
        {/* Animated Cypher Decrypted Badge */}
        <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full border border-accent/25 bg-accent-subtle/60 text-xs font-mono font-medium text-accent-text mb-8 shadow-2xs backdrop-blur-md">
          <Cpu className="w-3.5 h-3.5 text-accent animate-spin" style={{ animationDuration: "12s" }} />
          <DecryptedText
            text="ENTERPRISE_RETAIL_OS // POSTGRESQL_RLS_v16"
            speed={40}
            maxIterations={15}
            animateOn="view"
            encryptedClassName="text-accent/60 font-mono"
            className="font-mono font-bold tracking-wide"
          />
        </div>

        {/* Primary Stunner Headline with MaskedHeading */}
        <h1 className="sr-only">
          The Universal Operating System for Every Modern Commercial Business
        </h1>
        <div className="w-full max-w-5xl mx-auto flex flex-col items-center justify-center my-4 select-none relative">
          <MaskedHeading
            text="The Universal Operating System for Every Modern Commercial Business"
            mediaType="video"
            src="/reel.mp4"
            poster="/reel-poster.jpg"
            fillScale={1.25}
            parallax={26}
            reveal="scale"
            trigger="view"
            spotlight={false}
            spotlightRadius={180}
            outline={false}
            duration={1.1}
            stagger={0.09}
            drift={18}
            hoverZoom={0}
            align="center"
            brightness={1}
            saturation={1}
            grayscale={false}
            outlineWidth={1}
            weight={700}
            tracking={-0.03}
            lineHeight={1.06}
            textScale={0.052}
          />
        </div>

        {/* Subtitle with TextType Typewriter Animation */}
        <div className="mt-7 max-w-3xl mx-auto min-h-[96px] sm:min-h-[72px] flex items-center justify-center">
          <div className="text-base sm:text-xl text-text-secondary leading-relaxed text-center">
            <TextType
              text={[
                "Engineered to eliminate stock shrinkage, unlocked dead-capital freeze, and fragmented desktop spreadsheets. Built with cryptographic Row-Level Security, sub-100ms barcode checkout, and GAAP-compliant financial ledgers."
              ]}
              typingSpeed={40}
              pauseDuration={3500}
              deletingSpeed={20}
              deleteMode="backspace"
              typeEffect="none"
              mistakes={0}
              cursorStyle="underscore"
              cursorGlide
              showCursor
              cursorColor="currentColor"
              prefixColor="currentColor"
              cursorBlinkDuration={0.5}
              cursorCharacter="_"
              prefix=""
              loop
            />
          </div>
        </div>

        {/* Call to Action Buttons */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/login"
            className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-accent hover:bg-accent-hover text-white text-sm font-bold shadow-lg shadow-accent/25 hover:shadow-accent/40 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <Lock className="w-4 h-4 text-white/90" />
            <span>Launch Authorized Terminal</span>
            <ArrowRight className="w-4 h-4 text-white/80" />
          </Link>

          <button
            onClick={() => setIsLicenseModalOpen(true)}
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-border bg-surface hover:bg-surface-subtle text-sm font-bold text-text transition-all hover:border-accent/40 shadow-2xs"
          >
            <Sparkles className="w-4 h-4 text-accent" />
            <span>Request Business License</span>
          </button>
        </div>

        {/* Live System Invariants (CountUp Animated Ticker) */}
        <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
          <PixelCard
            colors={["#f8fafc", "#f1f5f9", "#cbd5e1"]}
            glowColor="#4ade80"
            shape="square"
            origin="center"
            gap={5}
            pixelSize={2}
            speed={35}
            revealDuration={600}
            spotlight={0.5}
            glow={0.5}
            opacity={0.35}
            fade={0.7}
            trigger="hover"
            radius={18}
            clickPulse
            intro
            theme="dark"
            className="w-full p-4 text-left border border-border/80 bg-surface/85 backdrop-blur-md shadow-2xs"
          >
            <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-text-muted">
              Enterprise Catalog Capacity
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-text mt-1">
              <CountUp to={587} duration={1800} suffix="+ SKUs" />
            </div>
            <div className="text-[11px] text-success-text font-semibold mt-0.5">
              Multi-Department Ready
            </div>
          </PixelCard>

          <PixelCard
            colors={["#f8fafc", "#f1f5f9", "#cbd5e1"]}
            glowColor="#818cf8"
            shape="square"
            origin="center"
            gap={5}
            pixelSize={2}
            speed={35}
            revealDuration={600}
            spotlight={0.5}
            glow={0.5}
            opacity={0.35}
            fade={0.7}
            trigger="hover"
            radius={18}
            clickPulse
            intro
            theme="dark"
            className="w-full p-4 text-left border border-border/80 bg-surface/85 backdrop-blur-md shadow-2xs"
          >
            <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-text-muted">
              Barcode Scan Latency
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-text mt-1">
              &lt; <CountUp to={100} duration={1400} suffix=" ms" />
            </div>
            <div className="text-[11px] text-accent-text font-semibold mt-0.5">
              Zero Bill Lag
            </div>
          </PixelCard>

          <PixelCard
            colors={["#f8fafc", "#f1f5f9", "#cbd5e1"]}
            glowColor="#4ade80"
            shape="square"
            origin="center"
            gap={5}
            pixelSize={2}
            speed={35}
            revealDuration={600}
            spotlight={0.5}
            glow={0.5}
            opacity={0.35}
            fade={0.7}
            trigger="hover"
            radius={18}
            clickPulse
            intro
            theme="dark"
            className="w-full p-4 text-left border border-border/80 bg-surface/85 backdrop-blur-md shadow-2xs"
          >
            <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-text-muted">
              Cost Leakage Invariance
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-text mt-1">
              <CountUp to={0} duration={1000} suffix="%" />
            </div>
            <div className="text-[11px] text-success-text font-semibold mt-0.5">
              Strict D4 Role Masking
            </div>
          </PixelCard>

          <PixelCard
            colors={["#f8fafc", "#f1f5f9", "#cbd5e1"]}
            glowColor="#38bdf8"
            shape="square"
            origin="center"
            gap={5}
            pixelSize={2}
            speed={35}
            revealDuration={600}
            spotlight={0.5}
            glow={0.5}
            opacity={0.35}
            fade={0.7}
            trigger="hover"
            radius={18}
            clickPulse
            intro
            theme="dark"
            className="w-full p-4 text-left border border-border/80 bg-surface/85 backdrop-blur-md shadow-2xs"
          >
            <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-text-muted">
              Ledger Immutability
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-text mt-1">
              <CountUp to={100} duration={1600} suffix="%" />
            </div>
            <div className="text-[11px] text-info-text font-semibold mt-0.5">
              GAAP Audit Trail
            </div>
          </PixelCard>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 2.5 SCROLL EXPAND SHOWCASE (SCROLL-DRIVEN MEDIA EXPANSION) */}
      {/* ========================================================= */}
      <section className="relative w-full z-20">
        <ScrollExpand
          src="/hero.jpg"
          alt="StockSense Enterprise POS & Inventory Platform"
          title={
            <div className="flex flex-col items-center gap-3 select-none">
              <span className="text-xs font-mono font-bold tracking-widest text-accent-text uppercase px-3.5 py-1 rounded-full border border-accent/30 bg-surface/85 backdrop-blur-md shadow-sm">
                ENGINEERED WITH RIGOR
              </span>
              <span className="text-4xl sm:text-6xl lg:text-7xl font-black text-white tracking-tight drop-shadow-[0_4px_30px_rgba(79,70,229,0.5)]">
                Built to scale
              </span>
            </div>
          }
          scrollHint={
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-border/80 bg-surface/90 backdrop-blur-md text-xs font-mono font-medium text-text-secondary shadow-lg select-none">
              <span className="w-1.5 h-1.5 rounded-full bg-accent animate-ping" />
              Scroll down inside the frame to expand terminal ↓
            </span>
          }
          useWindowScroll
          mediaZoom={1.35}
          startWidth={48}
          startHeight={60}
          startRadius={24}
          endRadius={0}
          scrollDistance={1.0}
          holdDistance={0.35}
          smoothing={0.1}
          overlayScrim={0.65}
          enabled
        >
          <div className="max-w-2xl mx-auto flex flex-col items-center text-center p-8 sm:p-10 rounded-3xl border border-border/80 bg-surface/90 backdrop-blur-2xl shadow-2xl shadow-black/90">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-accent/40 bg-accent-subtle text-xs font-mono font-semibold text-accent-text mb-4 shadow-sm">
              <Sparkles className="w-3.5 h-3.5 text-accent" />
              <span>02 // THE NEXT-GEN POS CANVAS</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
              Every pixel, everywhere
            </h2>
            <p className="mt-4 text-sm sm:text-base text-text-secondary leading-relaxed max-w-lg">
              The frame opens up as you scroll and hands the whole stage to your media. Real-time sub-100ms barcode scanning, cryptographic audit security, and universal cloud POS synchronization.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-accent hover:bg-accent-hover text-white text-sm font-bold shadow-lg shadow-accent/25 hover:shadow-accent/40 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <Lock className="w-4 h-4 text-white/90" />
                <span>Launch Live Terminal</span>
                <ChevronRight className="w-4 h-4 text-white/80" />
              </Link>
              <button
                onClick={() => setIsLicenseModalOpen(true)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-border bg-surface-subtle hover:bg-surface text-sm font-bold text-text transition-all shadow-2xs hover:border-accent/40"
              >
                <Building2 className="w-4 h-4 text-accent" />
                <span>Request Enterprise License</span>
              </button>
            </div>
          </div>
        </ScrollExpand>
      </section>

      {/* ========================================================= */}
      {/* 3. WHAT IS STOCKSENSE? (CORE PRODUCT VALUE) */}
      {/* ========================================================= */}
      <section id="what-is-stocksense" className="py-20 px-6 lg:px-14 border-t border-border bg-surface-subtle/50 relative z-10">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-border bg-surface text-xs font-mono font-semibold text-accent-text mb-3">
              <span>01 // THE PRODUCT MATRIX</span>
            </div>
            <h2 className="sr-only">What is StockSense?</h2>
            <div className="w-full max-w-2xl mx-auto h-[120px] sm:h-[150px] relative select-none my-1">
              <TechText
                text="What is StockSense?"
                fontWeight={600}
                fontSize={150}
                reveal="letter"
                dashLength={4}
                dashGap={2}
                specks={15}
                intro="none"
                introDuration={2}
                clickKick
                guides={false}
                fontFamily=""
                letterSpacing={-0.05}
                accentColor="currentColor"
                reach={200}
                softness={0.7}
                lineStyle="dashed"
                strokeWidth={1.5}
                speed={1}
                bounce={0.4}
                selection
                labels
                color="currentColor"
                align="center"
                draggable
                sweep
              />
            </div>
            <div className="mt-3 max-w-3xl mx-auto">
              <DecryptedText
                text="StockSense is a cloud-native retail management and Point of Sale (POS) SaaS platform universally designed to run any commercial store, retail outlet, and multi-location merchant business from a single, unified, cryptographically secure control plane."
                animateOn="inViewHover"
                effect="scramble"
                sequential
                revealDirection="start"
                speed={60}
                maxIterations={10}
                hoverRadius={100}
                scrambleColor="#2bb673"
                loop={false}
                loopDelay={2000}
                useOriginalCharsOnly={false}
                characters="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!@#$%^&*()_+"
                className="revealed text-text-secondary"
                encryptedClassName="encrypted font-mono"
                parentClassName="text-base text-text-secondary leading-relaxed cursor-pointer"
                clickMode="once"
              />
            </div>
          </div>

          <div id="architecture" className="scroll-mt-28 space-y-10">
            {/* Liquid Glass Flex Carousel - Architecture Showcase */}
            <div className="w-full relative rounded-3xl border border-border/80 bg-surface/50 backdrop-blur-xl overflow-hidden shadow-2xl p-2 sm:p-4">
              <div style={{ width: "100%", height: "560px", position: "relative" }}>
                <FlexCarousel
                  items={architectureItems}
                  preset="liquid"
                  intro="rise"
                  cardHeight={0.5}
                  gap={12}
                  squeeze={0.2}
                  focusOnClick
                  captions
                  fit="natural"
                  radius={12}
                  lensWidth={0.74}
                  lensHeight={1.18}
                  tilt={62}
                  roundness={1}
                  bend={0.34}
                  reach={0.38}
                  curl="twist"
                  dispersion={0.45}
                  liquid={0}
                  followCursor={false}
                  autoplay={false}
                  interval={4}
                  captureWheel
                />
              </div>

              {/* Sub-caption interaction hint */}
              <div className="flex items-center justify-between px-4 py-2.5 border-t border-border/60 text-xs font-mono text-text-muted">
                <span className="inline-flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                  Drag or scroll horizontally to flex through the liquid glass cards
                </span>
                <span className="hidden sm:inline-flex items-center gap-1.5 text-text-secondary">
                  Click card to focus &bull; Use ← → keys to navigate
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 4. WHY BUSINESSES CHOOSE STOCKSENSE */}
      {/* ========================================================= */}
      <section id="why-stocksense" className="py-24 px-6 lg:px-14 border-t border-border bg-surface relative z-10 scroll-mt-20">
        <span id="founders" className="sr-only" />
        <div className="max-w-6xl mx-auto">
          {/* Section Header */}
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-border bg-surface-subtle text-xs font-mono font-semibold text-accent-text mb-3">
              <Sparkles className="w-3.5 h-3.5 text-accent" />
              <span>02 // VALUE &amp; CAPABILITIES</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-text tracking-tight">
              Why businesses choose StockSense
            </h2>
            <p className="mt-4 text-base sm:text-lg text-text-secondary leading-relaxed max-w-2xl mx-auto">
              Inventory, billing and business insight in one system, built for independent retailers.
            </p>

            {/* View Mode Switcher */}
            <div className="mt-8 inline-flex items-center p-1 rounded-xl border border-border bg-surface-subtle shadow-xs">
              <button
                type="button"
                onClick={() => setReasonsView("carousel")}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                  reasonsView === "carousel"
                    ? "bg-accent text-white shadow-sm shadow-accent/30"
                    : "text-text-secondary hover:text-text"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>3D Depth Carousel</span>
              </button>
              <button
                type="button"
                onClick={() => setReasonsView("grid")}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                  reasonsView === "grid"
                    ? "bg-accent text-white shadow-sm shadow-accent/30"
                    : "text-text-secondary hover:text-text"
                }`}
              >
                <Boxes className="w-3.5 h-3.5" />
                <span>Complete 7-Card Grid</span>
              </button>
            </div>
          </div>

          {reasonsView === "carousel" ? (
            <div className="w-full relative py-6">
              <div style={{ height: "500px", position: "relative" }}>
                <DepthCarousel
                  items={reasonCarouselItems}
                  depth={220}
                  spread={90}
                  tilt={22}
                  tiltDirection="right"
                  perspective={1400}
                  visibleCards={4}
                  falloff={0.2}
                  blur={6}
                  autoplay={false}
                  loop
                  cardWidth={300}
                  cardHeight={380}
                  radius={18}
                  tint="#05060a"
                  duration={700}
                  ease="power3.out"
                  autoplayDelay={3200}
                  showControls
                  showIndicators
                />
              </div>

              {/* Sub-caption interaction hint */}
              <div className="flex items-center justify-between px-4 py-2.5 mt-4 text-xs font-mono text-text-muted">
                <span className="inline-flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                  Drag cards or use arrow buttons to explore the 7 reasons in 3D
                </span>
                <span className="hidden sm:inline-flex items-center gap-1.5 text-text-secondary">
                  Click any card to bring to front &bull; Use ← → keys to navigate
                </span>
              </div>
            </div>
          ) : (
            /* 7 Reasons Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* 1. Stock that stays accurate */}
            <div className="rounded-2xl border border-border/80 bg-surface/50 p-7 hover:border-accent/50 transition-all duration-300 shadow-2xs group flex flex-col justify-between relative overflow-hidden min-h-[260px]">
              <div className="absolute inset-0 z-0 overflow-hidden">
                <img
                  src="/images/reasons/reason-1.jpg"
                  alt="Stock that stays accurate"
                  className="w-full h-full object-cover opacity-25 group-hover:opacity-40 group-hover:scale-105 transition-all duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/85 to-bg/75" />
              </div>

              <div className="relative z-10 flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-accent-subtle/90 border border-accent/20 text-accent flex items-center justify-center backdrop-blur-md group-hover:scale-105 group-hover:bg-accent group-hover:text-white transition-all">
                      <Boxes className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-xs font-bold text-accent-text px-2.5 py-1 rounded-md bg-surface/90 border border-border backdrop-blur-md">
                      01
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-text tracking-tight mb-2.5">
                    1. Stock that stays accurate
                  </h3>
                  <p className="text-base text-text-secondary leading-relaxed">
                    Every sale reduces stock automatically, so your records match your shelves. No more tally books or end-of-month spreadsheet fixes.
                  </p>
                </div>
              </div>
            </div>

            {/* 2. A fast, simple checkout */}
            <div className="rounded-2xl border border-border/80 bg-surface/50 p-7 hover:border-accent/50 transition-all duration-300 shadow-2xs group flex flex-col justify-between relative overflow-hidden min-h-[260px]">
              <div className="absolute inset-0 z-0 overflow-hidden">
                <img
                  src="/images/reasons/reason-2.jpg"
                  alt="A fast, simple checkout"
                  className="w-full h-full object-cover opacity-25 group-hover:opacity-40 group-hover:scale-105 transition-all duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/85 to-bg/75" />
              </div>

              <div className="relative z-10 flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-accent-subtle/90 border border-accent/20 text-accent flex items-center justify-center backdrop-blur-md group-hover:scale-105 group-hover:bg-accent group-hover:text-white transition-all">
                      <Barcode className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-xs font-bold text-accent-text px-2.5 py-1 rounded-md bg-surface/90 border border-border backdrop-blur-md">
                      02
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-text tracking-tight mb-2.5">
                    2. A fast, simple checkout
                  </h3>
                  <p className="text-base text-text-secondary leading-relaxed">
                    Scan a barcode or search by name, and the bill is ready in seconds. Cashiers can start using it with no training, and every sale produces a proper invoice.
                  </p>
                </div>
              </div>
            </div>

            {/* 3. Know before you run out */}
            <div className="rounded-2xl border border-border/80 bg-surface/50 p-7 hover:border-accent/50 transition-all duration-300 shadow-2xs group flex flex-col justify-between relative overflow-hidden min-h-[260px]">
              <div className="absolute inset-0 z-0 overflow-hidden">
                <img
                  src="/images/reasons/reason-3.jpg"
                  alt="Know before you run out"
                  className="w-full h-full object-cover opacity-25 group-hover:opacity-40 group-hover:scale-105 transition-all duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/85 to-bg/75" />
              </div>

              <div className="relative z-10 flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-accent-subtle/90 border border-accent/20 text-accent flex items-center justify-center backdrop-blur-md group-hover:scale-105 group-hover:bg-accent group-hover:text-white transition-all">
                      <Bell className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-xs font-bold text-accent-text px-2.5 py-1 rounded-md bg-surface/90 border border-border backdrop-blur-md">
                      03
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-text tracking-tight mb-2.5">
                    3. Know before you run out
                  </h3>
                  <p className="text-base text-text-secondary leading-relaxed">
                    Set a reorder level for each product. StockSense alerts you when stock runs low, so you restock before shelves go empty.
                  </p>
                </div>
              </div>
            </div>

            {/* 4. See where your money is stuck */}
            <div className="rounded-2xl border border-border/80 bg-surface/50 p-7 hover:border-accent/50 transition-all duration-300 shadow-2xs group flex flex-col justify-between relative overflow-hidden min-h-[260px]">
              <div className="absolute inset-0 z-0 overflow-hidden">
                <img
                  src="/images/reasons/reason-4.jpg"
                  alt="See where your money is stuck"
                  className="w-full h-full object-cover opacity-25 group-hover:opacity-40 group-hover:scale-105 transition-all duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/85 to-bg/75" />
              </div>

              <div className="relative z-10 flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-accent-subtle/90 border border-accent/20 text-accent flex items-center justify-center backdrop-blur-md group-hover:scale-105 group-hover:bg-accent group-hover:text-white transition-all">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-xs font-bold text-accent-text px-2.5 py-1 rounded-md bg-surface/90 border border-border backdrop-blur-md">
                      04
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-text tracking-tight mb-2.5">
                    4. See where your money is stuck
                  </h3>
                  <p className="text-base text-text-secondary leading-relaxed">
                    Find products that haven’t sold in months and see how much capital they tie up. Track sales trends, compare month against month, and learn which categories earn the most.
                  </p>
                </div>
              </div>
            </div>

            {/* 5. Control who sees what */}
            <div className="rounded-2xl border border-border/80 bg-surface/50 p-7 hover:border-accent/50 transition-all duration-300 shadow-2xs group flex flex-col justify-between relative overflow-hidden min-h-[260px]">
              <div className="absolute inset-0 z-0 overflow-hidden">
                <img
                  src="/images/reasons/reason-5.jpg"
                  alt="Control who sees what"
                  className="w-full h-full object-cover opacity-25 group-hover:opacity-40 group-hover:scale-105 transition-all duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/85 to-bg/75" />
              </div>

              <div className="relative z-10 flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-accent-subtle/90 border border-accent/20 text-accent flex items-center justify-center backdrop-blur-md group-hover:scale-105 group-hover:bg-accent group-hover:text-white transition-all">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-xs font-bold text-accent-text px-2.5 py-1 rounded-md bg-surface/90 border border-border backdrop-blur-md">
                      05
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-text tracking-tight mb-2.5">
                    5. Control who sees what
                  </h3>
                  <p className="text-base text-text-secondary leading-relaxed">
                    Owners see everything: costs, margins, reports and settings. Cashiers see only what they need to sell. Purchase prices stay hidden from the checkout counter.
                  </p>
                </div>
              </div>
            </div>

            {/* 6. Your data stays yours */}
            <div className="rounded-2xl border border-border/80 bg-surface/50 p-7 hover:border-accent/50 transition-all duration-300 shadow-2xs group flex flex-col justify-between relative overflow-hidden min-h-[260px]">
              <div className="absolute inset-0 z-0 overflow-hidden">
                <img
                  src="/images/reasons/reason-6.jpg"
                  alt="Your data stays yours"
                  className="w-full h-full object-cover opacity-25 group-hover:opacity-40 group-hover:scale-105 transition-all duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/85 to-bg/75" />
              </div>

              <div className="relative z-10 flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-accent-subtle/90 border border-accent/20 text-accent flex items-center justify-center backdrop-blur-md group-hover:scale-105 group-hover:bg-accent group-hover:text-white transition-all">
                      <Lock className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-xs font-bold text-accent-text px-2.5 py-1 rounded-md bg-surface/90 border border-border backdrop-blur-md">
                      06
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-text tracking-tight mb-2.5">
                    6. Your data stays yours
                  </h3>
                  <p className="text-base text-text-secondary leading-relaxed">
                    Each business is kept separate from every other business on the platform, enforced at the database level. Sales records can’t be edited or deleted. Returns are recorded as credit notes, so your books stay honest and auditable.
                  </p>
                </div>
              </div>
            </div>

            {/* 7. Reports when you need them - Featured Full-Width Spotlight */}
            <div className="lg:col-span-3 md:col-span-2 rounded-2xl border border-accent/30 bg-surface/50 p-7 sm:p-8 hover:border-accent/50 transition-all duration-300 shadow-md group relative overflow-hidden">
              <div className="absolute inset-0 z-0 overflow-hidden">
                <img
                  src="/images/reasons/reason-7.jpg"
                  alt="Reports when you need them"
                  className="w-full h-full object-cover opacity-25 group-hover:opacity-40 group-hover:scale-105 transition-all duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/85 to-bg/75" />
              </div>
              <div className="absolute top-0 right-0 w-64 h-64 bg-accent/10 blur-[80px] pointer-events-none rounded-full" />
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                <div className="max-w-2xl">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-11 h-11 rounded-xl bg-accent-subtle/90 border border-accent/20 text-accent flex items-center justify-center backdrop-blur-md group-hover:scale-105 group-hover:bg-accent group-hover:text-white transition-all">
                      <FileText className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-xs font-bold text-accent-text px-2.5 py-1 rounded-md bg-surface/90 border border-border backdrop-blur-md">
                      07 // AUDIT READY
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-text tracking-tight mb-2">
                    7. Reports when you need them
                  </h3>
                  <p className="text-base text-text-secondary leading-relaxed">
                    Download inventory and sales reports as PDF or CSV for your accountant, your tax filing or your own review.
                  </p>
                </div>
                <div className="flex sm:flex-row md:flex-col lg:flex-row items-stretch sm:items-center gap-3 shrink-0">
                  <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-surface/90 backdrop-blur-md text-xs font-mono font-semibold text-text shadow-2xs">
                    <span className="w-2 h-2 rounded-full bg-accent" />
                    <span>PDF Statement Export</span>
                  </div>
                  <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-surface/90 backdrop-blur-md text-xs font-mono font-semibold text-text shadow-2xs">
                    <span className="w-2 h-2 rounded-full bg-success" />
                    <span>CSV Accountant Feed</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        </div>
      </section>

      {/* ========================================================= */}
      {/* 5. CLOSED B2B ENTERPRISE LICENSING MODEL */}
      {/* ========================================================= */}
      <section id="licensing" className="py-20 px-6 lg:px-14 border-t border-border bg-surface-subtle/50 relative z-10">
        <div className="max-w-4xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-border bg-surface text-xs font-mono font-semibold text-accent-text">
            <Lock className="w-3.5 h-3.5 text-accent" />
            <span>03 // EXCLUSIVE ENTERPRISE MODEL</span>
          </div>
          <div className="py-2">
            <StrokeText
              text="Direct B2B Provisioning. No Public Self-Signups."
              strokeColor="#A78BFA"
              strokeStyle="solid"
              strokeWidth={1.4}
              dashLength={10}
              drawDuration={1.6}
              fillDelay={0.2}
              stagger={0.05}
              ease="power2.out"
              trigger="mount"
              fillMode="wipe"
              wipeFrom="left"
              fontSize={128}
              fontWeight={800}
              letterSpacing={-4}
              marching={false}
              hoverRedraw
              shadow={false}
              fontFamily="inherit"
              reverse={false}
            />
          </div>

          <div
            ref={b2bContainerRef}
            style={{ position: 'relative' }}
            className="space-y-4 max-w-2xl mx-auto"
          >
            <p className="text-base sm:text-lg text-text-secondary leading-relaxed cursor-default">
              <VariableProximity
                label="StockSense is universally engineered for every commercial retail business—from high-velocity supermarkets and consumer tech chains to apparel boutiques, pharmacies, and specialty merchants."
                className="text-base sm:text-lg text-text-secondary leading-relaxed"
                fromFontVariationSettings="'wght' 400, 'opsz' 9"
                toFontVariationSettings="'wght' 1000, 'opsz' 40"
                containerRef={b2bContainerRef}
                radius={100}
                falloff="linear"
                smoothing={0.2}
                scale={1}
                lift={0}
                idleWave={false}
              />
            </p>
            <p className="text-base sm:text-lg text-text-secondary leading-relaxed cursor-default">
              <VariableProximity
                label="Once a commercial license agreement is finalized, the StockSense engineering team initializes a dedicated cryptographic tenant, imports your custom product catalog, and issues hardened login credentials for your Store Owner and Cashier staff."
                className="text-base sm:text-lg text-text-secondary leading-relaxed"
                fromFontVariationSettings="'wght' 400, 'opsz' 9"
                toFontVariationSettings="'wght' 1000, 'opsz' 40"
                containerRef={b2bContainerRef}
                radius={100}
                falloff="linear"
                smoothing={0.2}
                scale={1}
                lift={0}
                idleWave={false}
              />
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 text-left">
            <div className="p-5 rounded-2xl border border-border bg-surface shadow-2xs">
              <div className="w-7 h-7 rounded-full bg-success-bg text-success-text flex items-center justify-center mb-3 border border-success-border">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <h5 className="text-sm font-bold text-text">Dedicated Database Isolation</h5>
              <p className="text-xs text-text-secondary mt-1">Your enterprise data never mingles with competitors.</p>
            </div>

            <div className="p-5 rounded-2xl border border-border bg-surface shadow-2xs">
              <div className="w-7 h-7 rounded-full bg-success-bg text-success-text flex items-center justify-center mb-3 border border-success-border">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <h5 className="text-sm font-bold text-text">Full Catalog Ingestion Support</h5>
              <p className="text-xs text-text-secondary mt-1">We ingest your entire 500+ SKU inventory with barcodes and pricing.</p>
            </div>

            <div className="p-5 rounded-2xl border border-border bg-surface shadow-2xs">
              <div className="w-7 h-7 rounded-full bg-success-bg text-success-text flex items-center justify-center mb-3 border border-success-border">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <h5 className="text-sm font-bold text-text">Hardware &amp; Scanner Compatibility</h5>
              <p className="text-xs text-text-secondary mt-1">Works out of the box with any USB/Bluetooth barcode scanner and thermal printer.</p>
            </div>
          </div>

          <div className="pt-6">
            <button
              onClick={() => setIsLicenseModalOpen(true)}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-accent hover:bg-accent-hover text-white text-sm font-bold shadow-md shadow-accent/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <Building2 className="w-4 h-4" />
              <span>Request Business License &bull; Contact Founder</span>
            </button>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 6. MODAL: REQUEST ENTERPRISE LICENSE */}
      {/* ========================================================= */}
      {isLicenseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-lg rounded-3xl border border-border bg-surface p-7 shadow-2xl space-y-5">
            <button
              onClick={() => setIsLicenseModalOpen(false)}
              className="absolute top-5 right-5 p-2 rounded-lg text-text-muted hover:text-text hover:bg-surface-subtle transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent-subtle text-accent text-[11px] font-mono font-bold">
                DIRECT FOUNDER PROVISIONING
              </div>
              <h3 className="text-2xl font-extrabold text-text tracking-tight">
                Request StockSense License
              </h3>
              <p className="text-xs text-text-secondary">
                Submit your business information. Teesha Naresh Wala and the StockSense team will contact you to provision your enterprise tenant.
              </p>
            </div>

            {formSubmitted ? (
              <div className="p-8 text-center space-y-3 bg-success-bg/40 rounded-2xl border border-success-border animate-fade-in">
                <CheckCircle2 className="w-12 h-12 text-success mx-auto" />
                <h4 className="text-lg font-bold text-text">Inquiry Received</h4>
                <p className="text-xs text-text-secondary max-w-xs mx-auto">
                  Thank you! Our engineering team will review your business details and reach out within 2 hours.
                </p>
              </div>
            ) : (
              <form onSubmit={handleLicenseSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-text mb-1.5">
                    Business / Store Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Apex Enterprises or Metro Retail"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-surface-subtle text-sm text-text focus:outline-none focus:border-accent"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-text mb-1.5">
                      Contact Phone / WhatsApp
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="+91 98765 43210"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-surface-subtle text-sm text-text focus:outline-none focus:border-accent"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-text mb-1.5">
                      Commercial Vertical
                    </label>
                    <select
                      value={storeType}
                      onChange={(e) => setStoreType(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-surface-subtle text-sm text-text focus:outline-none focus:border-accent"
                    >
                      <option>General Retail / Departmental</option>
                      <option>Supermarket &amp; Groceries</option>
                      <option>Electronics &amp; Appliances</option>
                      <option>Pharmacy &amp; Healthcare</option>
                      <option>Apparel &amp; Fashion</option>
                      <option>Hardware &amp; Building Supplies</option>
                      <option>Stationery &amp; General Merchant</option>
                    </select>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-surface-subtle border border-border text-[11px] text-text-muted leading-relaxed">
                  <span className="font-semibold text-text">Direct License Terms:</span> Authorized businesses receive full database RLS provisioning, hardware scanner support, unlimited cashier registers, and complete 500+ product catalog ingestion.
                </div>

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsLicenseModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-border text-xs font-semibold text-text hover:bg-surface-subtle"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-accent hover:bg-accent-hover text-white text-xs font-bold shadow-md shadow-accent/20"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Submit License Inquiry</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 7. FOOTER */}
      {/* ========================================================= */}
      <footer className="mt-auto py-12 bg-surface border-t border-border text-xs text-text-muted relative z-10">
        <div className="max-w-6xl mx-auto px-6 lg:px-14 space-y-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6 pb-6 border-b border-border">
            <div className="flex items-center gap-3">
              <Logo size="md" href="/" />
              <span className="text-border-strong">&bull;</span>
              <span className="font-medium">
                Enterprise Multi-Tenant Retail Operating System
              </span>
            </div>

            {/* Right hand Sign In option */}
            <div className="flex items-center gap-4">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface hover:bg-surface-subtle text-xs font-bold text-text transition-colors"
              >
                <Lock className="w-3 h-3 text-accent" />
                <span>Sign In (Authorized Access)</span>
              </Link>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px]">
            <div>
              &copy; 2026 StockSense SaaS. The Autonomous Enterprise Retail &amp; Point of Sale Operating System.
            </div>
            <div className="flex items-center gap-3 font-mono">
              <span>FOUNDER: TEESHA NARESH WALA</span>
              <span>&bull;</span>
              <span>SYSTEMS CO-ARCHITECT: HARDIK J. SOLANKI</span>
              <span>&bull;</span>
              <span>ALL RIGHTS RESERVED</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
