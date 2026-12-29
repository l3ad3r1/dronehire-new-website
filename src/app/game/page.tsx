"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { WhatsAppButton } from "@/components/WhatsAppButton";

const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "BOOK A DRONE NOW", href: "/book" },
  { label: "Airspace Map", href: "/map" },
  { label: "Fly with us", href: "/pilots" },
];

const MODULES = [
  {
    step: "01",
    title: "Controlled takeoff",
    description: "Start the motors and rise gently to two metres with automatic stabilisation.",
  },
  {
    step: "02",
    title: "Stable hover",
    description: "Hold altitude between three and five metres while GPS braking keeps the aircraft steady.",
  },
  {
    step: "03",
    title: "Yaw and orientation",
    description: "Complete a full turn and learn how the aircraft nose changes your forward direction.",
  },
  {
    step: "04",
    title: "Beacon route",
    description: "Combine pitch, roll, yaw and altitude to fly a short three-point training route.",
  },
  {
    step: "05",
    title: "Safe landing",
    description: "Return to the home pad, brake the aircraft and finish with a slow, controlled descent.",
  },
  {
    step: "∞",
    title: "Free flight",
    description: "Change camera views, add light wind and explore the field after completing the basics.",
  },
];

export default function TrainingPage() {
  const simulatorRef = useRef<HTMLDivElement>(null);
  const simulatorIframeRef = useRef<HTMLIFrameElement>(null);
  const [simulatorVisible, setSimulatorVisible] = useState(false);
  const [simulatorHeight, setSimulatorHeight] = useState(1100);

  useEffect(() => {
    const simulator = simulatorRef.current;
    const observer = new IntersectionObserver(([entry]) => setSimulatorVisible(entry.isIntersecting));
    if (simulator) observer.observe(simulator);

    const handleSimulatorHeight = (event: MessageEvent) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== simulatorIframeRef.current?.contentWindow ||
        event.data?.type !== "flight-lab:height"
      ) {
        return;
      }

      const nextHeight = Number(event.data.height);
      if (Number.isFinite(nextHeight) && nextHeight >= 600 && nextHeight <= 3000) {
        setSimulatorHeight(Math.ceil(nextHeight));
      }
    };

    window.addEventListener("message", handleSimulatorHeight);
    const requestHeight = () =>
      simulatorIframeRef.current?.contentWindow?.postMessage(
        { type: "flight-lab:request-height" },
        window.location.origin,
      );
    const requestFrame = window.requestAnimationFrame(requestHeight);
    const retryRequest = window.setTimeout(requestHeight, 500);

    return () => {
      observer.disconnect();
      window.removeEventListener("message", handleSimulatorHeight);
      window.cancelAnimationFrame(requestFrame);
      window.clearTimeout(retryRequest);
    };
  }, []);

  function scrollToSim() {
    simulatorRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-background">
      <Navbar links={NAV_LINKS} hideCta={true} />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <Image src="/images/hero-cityscape.webp" alt="" fill priority unoptimized className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-background/95 via-background/90 to-background/60 lg:via-background/70 lg:to-background/20" />
        <div className="relative max-w-7xl mx-auto px-6 lg:px-8 pt-28 lg:pt-36 pb-14 lg:pb-20">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-px w-8 shrink-0 bg-primary" />
            <span className="font-mono text-[10px] sm:text-xs tracking-[0.15em] sm:tracking-[0.2em] text-primary uppercase">Free · Browser-based · No download</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-foreground leading-[1.1] mb-6">
            DRONE<br /><span className="text-primary">TRAINING</span>
          </h1>
          <p className="text-base sm:text-lg text-foreground/80 max-w-lg leading-relaxed mb-3">
            Explore a stylized Hyderabad flight range and learn Mode 2 controls before touching a real aircraft.
          </p>
          <p className="text-sm text-foreground/75 max-w-lg leading-relaxed mb-8">
            Practice five guided skills or fly scored HITEC City surveys and Durgam Cheruvu bridge inspections in daylight, sunset or monsoon rain.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={scrollToSim}
              className="inline-flex items-center justify-center gap-2 h-12 px-6 bg-primary text-primary-foreground font-mono text-xs tracking-[0.15em] uppercase hover:bg-primary/90 transition-colors"
            >
              START TRAINING →
            </button>
            <a className="inline-flex items-center justify-center h-12 px-6 border border-border bg-background/60 font-mono text-xs tracking-[0.15em] text-foreground hover:border-primary hover:text-primary transition-colors" href="/training">FLY HYDERABAD →</a>
          </div>
        </div>
      </section>

      {/* Training modules */}
      <section className="py-12 lg:py-16 bg-[#121212]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-px w-8 bg-primary" />
            <span className="font-mono text-[10px] tracking-[0.3em] text-primary uppercase">Training modules</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white mb-10">
            WHAT YOU'LL LEARN
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {MODULES.map((m) => (
              <div key={m.title} className="border border-white/15 p-6 lg:p-8 hover:border-primary transition-colors">
                <div className="font-mono text-xs tracking-[0.2em] text-primary mb-4">MODULE / {m.step}</div>
                <h3 className="font-display text-sm font-bold tracking-[0.1em] uppercase text-white mb-2">
                  {m.title}
                </h3>
                <p className="text-sm text-white/70 leading-relaxed">{m.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Controls reference */}
      <section className="py-12 bg-background">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-px w-8 bg-primary" />
            <span className="font-mono text-[10px] tracking-[0.3em] text-primary uppercase">Controls</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {[
              { key: "W / S", action: "Altitude up / down" },
              { key: "A / D", action: "Turn left / right" },
              { key: "ARROWS", action: "Move in any direction" },
              { key: "SPACE", action: "Take off / land" },
              { key: "P", action: "Pause / resume" },
              { key: "C", action: "Change camera" },
              { key: "R", action: "Reset flight" },
              { key: "TOUCH", action: "Drag both sticks" },
            ].map(({ key, action }) => (
              <div key={key} className="border border-border bg-card p-4 sm:p-5">
                <p className="font-mono text-sm font-bold text-foreground mb-1">{key}</p>
                <p className="text-xs text-foreground/70 leading-snug">{action}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Simulator */}
      <div ref={simulatorRef} className="bg-[#fafafa] scroll-mt-16">
        <iframe
          ref={simulatorIframeRef}
          src="/flight-lab/index.html"
          className="block w-full border-0"
          style={{ height: `${simulatorHeight}px` }}
          title="DroneHire Flight Lab — Mavic-style pilot trainer"
          allow="fullscreen"
          allowFullScreen
          onLoad={() =>
            simulatorIframeRef.current?.contentWindow?.postMessage(
              { type: "flight-lab:request-height" },
              window.location.origin,
            )
          }
        />
      </div>

      <Footer />
      {!simulatorVisible && <WhatsAppButton />}
    </div>
  );
}
