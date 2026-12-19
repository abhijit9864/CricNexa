'use client';

import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Radio, Trophy, Tv, Video, Wifi } from 'lucide-react';

const SLIDE_DURATION_MS = 4000;

const slides = [
  { id: 'scoring', label: 'Live Scoring', subtitle: 'Ball-by-ball engine & auto commentary', icon: Radio },
  { id: 'tv', label: 'TV Scoreboard', subtitle: 'Full-screen HDMI & ground displays', icon: Tv },
  { id: 'tables', label: 'Points & NRR', subtitle: 'Auto standings & fixture generator', icon: Trophy },
  { id: 'camera', label: 'Camera Studio', subtitle: 'WebRTC mobile & RTMP multi-cam', icon: Video },
] as const;

const sampleBalls = [
  { label: '4', tone: 'bg-burgundy-light text-white border-rose/50' },
  { label: '1', tone: 'bg-white/10 text-white border-white/25' },
  { label: '6', tone: 'bg-crimson text-white border-rose/60' },
  { label: '0', tone: 'bg-white/10 text-rose border-white/20' },
  { label: 'W', tone: 'bg-rose text-burgundy border-white/60' },
  { label: '2', tone: 'bg-white/10 text-white border-white/25' },
];

const sampleStandings = [
  { name: 'Shivajinagar XI', played: 4, won: 4, pts: 8, pct: '92%', nrr: '+1.420' },
  { name: 'Kothrud Strikers', played: 4, won: 3, pts: 6, pct: '74%', nrr: '+0.850' },
  { name: 'Baner Chargers', played: 4, won: 2, pts: 4, pct: '54%', nrr: '-0.180' },
];

const cameraAngles = [
  { name: 'CAM 01 · Main Pitch', quality: '1080p HD' },
  { name: 'CAM 02 · Bowler End', quality: '720p' },
  { name: 'CAM 03 · Fine Leg', quality: '720p' },
];

export function HeroAnimatedPreview() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [ballHighlight, setBallHighlight] = useState(0);
  const [camIndex, setCamIndex] = useState(0);

  // Auto-advance left-to-right presentation slides
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, SLIDE_DURATION_MS);
    return () => clearInterval(timer);
  }, [paused]);

  // Subtle internal animation strictly for active slide
  const currentId = slides[activeIndex].id;
  useEffect(() => {
    if (currentId !== 'scoring' && currentId !== 'camera') return;
    const tick = setInterval(() => {
      if (currentId === 'scoring') setBallHighlight((p) => (p + 1) % sampleBalls.length);
      else setCamIndex((p) => (p + 1) % cameraAngles.length);
    }, 950);
    return () => clearInterval(tick);
  }, [currentId]);

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % slides.length);

  return (
    <div
      className="w-full max-w-5xl mx-auto select-none"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Top Horizontal Step Indicator Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
        {slides.map((s, idx) => {
          const Icon = s.icon;
          const active = idx === activeIndex;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`relative overflow-hidden rounded-xl border px-3.5 py-2.5 flex items-center gap-2.5 text-left transition-all ${
                active
                  ? 'bg-burgundy text-white border-burgundy shadow-card'
                  : 'bg-white text-charcoal-muted border-cream-border/80 hover:border-rose'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-rose' : 'text-crimson'}`} />
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">{s.label}</p>
                <p className={`text-[10px] truncate hidden md:block ${active ? 'text-white/70' : 'text-charcoal-light'}`}>
                  {s.subtitle}
                </p>
              </div>
              {active && !paused && (
                <span
                  key={`bar-${activeIndex}`}
                  className="absolute bottom-0 left-0 right-0 h-[3px] bg-crimson origin-left animate-progress-fill"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Horizontal Presentation Carousel Track (smooth left-to-right slide!) */}
      <div className="relative rounded-[1.75rem] bg-burgundy text-white shadow-elevated border border-burgundy-light overflow-hidden">
        {/* Presentation Header Bar */}
        <div className="flex items-center justify-between px-5 sm:px-7 py-3 border-b border-white/10 bg-burgundy-deep/50">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-crimson animate-pulse-dot" />
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose">
              Presentation Preview · Slide 0{activeIndex + 1} / 0{slides.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-white/90">
              <Wifi className="h-3 w-3 text-rose" /> Real-Time Sample UI
            </span>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous slide"
              className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next slide"
              className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Sliding Track */}
        <div className="overflow-hidden">
          <div
            className="flex transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `translateX(-${activeIndex * 100}%)` }}
          >
            {/* SLIDE 1: Live Ball-by-Ball Scoring */}
            <div className="w-full shrink-0 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center min-h-[172px]">
              <div className="md:col-span-5 rounded-2xl bg-burgundy-deep/85 border border-white/10 p-4">
                <div className="flex items-center justify-between text-[11px] font-bold text-rose">
                  <span>OVER 14.3 · SAMPLE</span>
                  <span>CRR 8.95</span>
                </div>
                <p className="font-display text-4xl sm:text-5xl font-extrabold text-white mt-1.5 tracking-tight">128/3</p>
                <p className="text-xs text-white/75 mt-1">Deccan XI · 1st Innings (T20)</p>
              </div>
              <div className="md:col-span-7 space-y-3">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-white/10 p-2.5 border border-white/10">
                    <p className="text-[10px] uppercase tracking-wider text-rose font-bold">On Strike</p>
                    <p className="font-bold text-white text-sm mt-0.5">R. Deshmukh 54*</p>
                  </div>
                  <div className="rounded-xl bg-white/10 p-2.5 border border-white/10">
                    <p className="text-[10px] uppercase tracking-wider text-rose font-bold">Non-Striker</p>
                    <p className="font-bold text-white text-sm mt-0.5">O. Shinde 28 (19)</p>
                  </div>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-rose font-bold mb-1.5">
                    This Over · Immutable Ball Ledger
                  </p>
                  <div className="flex items-center gap-2.5">
                    {sampleBalls.map((b, i) => (
                      <span
                        key={i}
                        className={`h-9 w-9 rounded-full border flex items-center justify-center font-display text-xs font-bold transition-all duration-300 ${
                          b.tone
                        } ${i === ballHighlight ? 'scale-110 ring-2 ring-rose -translate-y-0.5 opacity-100' : 'opacity-75'}`}
                      >
                        {b.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* SLIDE 2: Full-Screen TV Scoreboard */}
            <div className="w-full shrink-0 p-4 sm:p-5 flex flex-col justify-center min-h-[172px]">
              <div className="rounded-2xl bg-charcoal border border-rose/30 p-5 flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.22em] text-rose font-bold">
                    HDMI / Projector / Stadium Display Mode
                  </p>
                  <div className="flex items-baseline gap-4 mt-1 flex-wrap">
                    <span className="font-display text-5xl font-extrabold text-white tracking-tighter">
                      156/4
                    </span>
                    <span className="text-base font-bold text-rose">17.2 / 20 OV</span>
                  </div>
                </div>
                <div className="md:w-64 space-y-2">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-white/80">Run Chase Target</span>
                    <span className="text-rose">172 (Need 16)</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      key={activeIndex === 1 ? 'tv-active' : 'tv-idle'}
                      className="h-full w-[88%] rounded-full bg-crimson origin-left animate-bar-grow"
                    />
                  </div>
                  <p className="text-[11px] font-bold text-white/70">
                    Layouts: Classic · Stadium · Cream
                  </p>
                </div>
              </div>
            </div>

            {/* SLIDE 3: Tournament Points Table & NRR */}
            <div className="w-full shrink-0 p-4 sm:p-5 flex flex-col justify-center gap-2 min-h-[172px]">
              <p className="text-[10px] uppercase tracking-[0.2em] text-rose font-bold">
                Automatic Standings, Fixtures &amp; Net Run Rate
              </p>
              {sampleStandings.map((team, idx) => (
                <div key={team.name} className="rounded-xl bg-white/10 border border-white/10 px-4 py-2">
                  <div className="flex items-center justify-between text-xs sm:text-sm font-bold">
                    <span className="text-white">
                      {idx + 1}. {team.name}
                    </span>
                    <span className="text-rose font-mono text-xs">
                      P:{team.played} W:{team.won} · {team.pts} PTS · NRR {team.nrr}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full rounded-full bg-burgundy-deep overflow-hidden">
                    <div
                      key={activeIndex === 2 ? `bar-${team.name}` : 'idle'}
                      style={{ width: team.pct }}
                      className="h-full rounded-full bg-rose origin-left animate-bar-grow"
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* SLIDE 4: Camera Studio & Multi-Cam Switching */}
            <div className="w-full shrink-0 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center min-h-[172px]">
              <div className="md:col-span-7 rounded-2xl bg-burgundy-deep border border-rose/30 p-4 flex items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                    <span className="h-2.5 w-2.5 rounded-full bg-crimson animate-pulse-dot" />
                    {cameraAngles[camIndex].name}
                  </span>
                  <p className="text-[11px] text-rose mt-1">
                    {cameraAngles[camIndex].quality} · Managed Provider Abstraction (WebRTC / RTMP)
                  </p>
                </div>
                <div className="h-11 flex items-end gap-1.5 shrink-0">
                  <span className="w-2.5 h-9 rounded-full bg-rose origin-bottom animate-wave-1" />
                  <span className="w-2.5 h-11 rounded-full bg-crimson origin-bottom animate-wave-2" />
                  <span className="w-2.5 h-7 rounded-full bg-white origin-bottom animate-wave-3" />
                  <span className="w-2.5 h-10 rounded-full bg-rose origin-bottom animate-wave-2" />
                  <span className="w-2.5 h-8 rounded-full bg-crimson origin-bottom animate-wave-1" />
                </div>
              </div>
              <div className="md:col-span-5 grid grid-cols-1 gap-1.5">
                {cameraAngles.map((cam, idx) => (
                  <button
                    key={cam.name}
                    type="button"
                    onClick={() => setCamIndex(idx)}
                    className={`rounded-xl px-3.5 py-2 text-left text-xs font-bold border flex items-center justify-between transition ${
                      idx === camIndex
                        ? 'bg-crimson text-white border-rose/60'
                        : 'bg-white/10 text-white/75 border-white/10 hover:bg-white/20'
                    }`}
                  >
                    <span>{cam.name}</span>
                    <span className="text-[10px] opacity-80">{idx === camIndex ? 'ACTIVE' : 'SWITCH'}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
