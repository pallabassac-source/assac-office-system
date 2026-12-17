import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useServerTime } from '../context/ServerTimeContext';
import { POPULAR_CELEBRATIONS, getCelebrationStatus } from '../config/celebrations';
import { startFestivalParticles } from '../utils/festivalParticles';
import {
  Layers,
  CheckCircle2,
  Sparkles,
  Lock,
  ChevronLeft,
  ChevronRight,
  Archive,
  Calendar,
  ArrowRight,
  Trophy
} from 'lucide-react';

export default function FestivalBannerSlider() {
  const navigate = useNavigate();
  const timeCtx = useServerTime() || {};
  const referenceDate = timeCtx.serverTime || timeCtx.serverDate || Date.now();

  const [mode, setMode] = useState('upcoming'); // 'upcoming' | 'archived'
  const [slideIdx, setSlideIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const canvasRef = useRef(null);

  const { upcomingList, archivedList } = useMemo(() => {
    const withStatus = POPULAR_CELEBRATIONS.map((c) => ({
      ...c,
      status: getCelebrationStatus(c, referenceDate)
    }));

    const upcoming = withStatus
      .filter((c) => c.status.isUpcomingBanner)
      .sort((a, b) => a.status.daysUntil - b.status.daysUntil);

    const archived = withStatus
      .filter((c) => c.status.isArchived)
      .sort((a, b) => b.status.daysUntil - a.status.daysUntil);

    return { upcomingList: upcoming, archivedList: archived };
  }, [referenceDate]);

  const activeList = mode === 'archived' ? archivedList : upcomingList;
  const safeIdx = activeList.length > 0 ? slideIdx % activeList.length : 0;
  const current = activeList[safeIdx] || null;

  // Auto-advance slider when multiple upcoming holidays are within 15 days
  useEffect(() => {
    if (mode !== 'upcoming' || upcomingList.length <= 1 || isPaused) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % upcomingList.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [mode, upcomingList.length, isPaused]);

  // Lightweight ambient particle canvas for active banner (snow, fireworks, embers, petals)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !current) return;
    return startFestivalParticles(canvas, {
      particleType: current.particleType,
      colors: current.colors,
      density: 0.9
    });
  }, [current]);

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 6, ry: x * 8 });
  };

  // Fallback when no upcoming holiday is within 15 days and user is in Upcoming mode
  if (!current) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4 shadow-sm border-l-4 border-l-indigo-600">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-wider">
                <Layers className="h-3.5 w-3.5 text-indigo-600" />
                ASSAC Intranet Gateway
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                OFFICIAL LAN GATEWAY • IP: 192.168.10.117
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              ASSAC Internal Operations &amp; Workforce Governance Hub
            </h1>

            <p className="text-slate-600 text-xs sm:text-sm leading-relaxed font-medium">
              No major festival within the next 15 days. Upcoming celebrations automatically appear here when they are ≤ 15 days away.
            </p>
          </div>

          {archivedList.length > 0 && (
            <button
              onClick={() => { setMode('archived'); setSlideIdx(0); }}
              className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition-colors cursor-pointer"
            >
              <Archive className="h-4 w-4 text-indigo-600" />
              <span>Archived Celebrations ({archivedList.length})</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const { status } = current;
  const countdownText =
    status.daysUntil === 0
      ? 'Today!'
      : status.daysUntil === 1
      ? 'Tomorrow!'
      : status.daysUntil > 1
      ? `In ${status.daysUntil} days`
      : `Archived • ${current.dateLabel}`;

  return (
    <div
      className="relative"
      style={{ perspective: '1000px' }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => { setIsPaused(false); setTilt({ rx: 0, ry: 0 }); }}
      onMouseMove={handleMouseMove}
    >
      <div
        className="relative overflow-hidden rounded-2xl border shadow-lg p-5 sm:p-6 transition-transform duration-150 ease-out"
        style={{
          background: current.gradient,
          borderColor: current.borderColor,
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
        }}
      >
        {/* Optional Cultural Strip */}
        {current.stripClass === 'gamusa' && (
          <div
            className="absolute top-0 left-0 right-0 h-1.5 opacity-90"
            style={{
              background: 'repeating-linear-gradient(90deg, #dc2626 0px, #dc2626 10px, #ffffff 10px, #ffffff 14px, #dc2626 14px, #dc2626 18px, #ffffff 18px, #ffffff 28px)'
            }}
          />
        )}
        {current.stripClass === 'tricolor' && (
          <div
            className="absolute top-0 left-0 right-0 h-1.5 opacity-90"
            style={{ background: 'linear-gradient(90deg, #f97316 0%, #ffffff 50%, #16a34a 100%)' }}
          />
        )}

        {/* Ambient Particles */}
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

        <div className="relative z-10 space-y-4">
          {/* Top Row: Gateway Badges + Upcoming / Archived Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-white/15 text-white border border-white/25 uppercase tracking-wider">
                <Layers className="h-3 w-3" />
                ASSAC Intranet Gateway
              </span>
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border"
                style={{
                  background: 'rgba(255,255,255,0.12)',
                  color: current.accentColor,
                  borderColor: current.borderColor
                }}
              >
                <span>{current.badge}</span>
                <span>•</span>
                <span>{countdownText}</span>
              </span>
            </div>

            {/* Upcoming (<=15d) vs Archived Toggle */}
            <div className="flex items-center gap-1 bg-black/30 p-1 rounded-xl border border-white/15 text-xs">
              <button
                onClick={() => { setMode('upcoming'); setSlideIdx(0); }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                  mode === 'upcoming'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Upcoming ({upcomingList.length})</span>
              </button>
              {archivedList.length > 0 && (
                <button
                  onClick={() => { setMode('archived'); setSlideIdx(0); }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    mode === 'archived'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  <Archive className="h-3.5 w-3.5" />
                  <span>Archived ({archivedList.length})</span>
                </button>
              )}
            </div>
          </div>

          {/* Main Content Row */}
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            {/* Left Animated Christmas Tree (Christmas only) */}
            {current.theme === 'christmas' && (
              <div className="hidden md:flex items-center justify-center shrink-0">
                <img
                  src="/animations/tree.gif"
                  alt="Animated Christmas Tree"
                  className="w-28 h-28 lg:w-32 lg:h-32 object-contain mix-blend-screen drop-shadow-xl select-none pointer-events-none"
                />
              </div>
            )}

            <div className={`space-y-2 flex-1 min-w-0 ${current.theme === 'christmas' ? 'text-center md:text-left' : 'max-w-3xl'}`}>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                {status.daysUntil > 1
                  ? `Upcoming Holiday: ${current.title}`
                  : status.daysUntil === 1
                  ? `Tomorrow: ${current.title}`
                  : current.greeting}
              </h1>
              <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed font-medium">
                {status.daysUntil > 1
                  ? `Coming up in ${status.daysUntil} days (${current.dateLabel}). The celebration page & game will unlock 1 day before on ${status.unlockDateLabel}.`
                  : current.subtitle}
              </p>
              <div className={`flex flex-wrap items-center gap-3 pt-1 text-xs font-semibold ${current.theme === 'christmas' ? 'justify-center md:justify-start' : ''}`} style={{ color: current.accentColor }}>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {current.dateLabel}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Trophy className="h-3.5 w-3.5" />
                  {current.rewardNote}
                </span>
              </div>

              {/* Action CTA */}
              <div className={`pt-2 flex flex-wrap items-center gap-2.5 ${current.theme === 'christmas' ? 'justify-center md:justify-start' : ''}`}>
                {status.isUnlocked ? (
                  <button
                    onClick={() => navigate(`/celebrate/${current.slug}`)}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold text-white shadow-lg transition-transform hover:scale-105 cursor-pointer"
                    style={{ background: 'linear-gradient(90deg, #f59e0b, #ef4444)' }}
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>{status.isArchived ? 'Revisit Celebration & Game' : 'Enter Celebration & Play'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <div className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold bg-black/35 text-amber-200 border border-amber-300/35">
                    <Lock className="h-4 w-4 text-amber-300 shrink-0" />
                    <span>Unlocks 1 day before ({status.unlockDateLabel})</span>
                  </div>
                )}
              </div>
            </div>

            {/* Mobile pair + Desktop Right Animated Snowman (Christmas only) */}
            {current.theme === 'christmas' && (
              <div className="flex items-center justify-center gap-4 shrink-0">
                <img
                  src="/animations/tree.gif"
                  alt="Animated Christmas Tree"
                  className="md:hidden w-20 h-20 object-contain mix-blend-screen drop-shadow-lg select-none pointer-events-none"
                />
                <img
                  src="/animations/snowman.gif"
                  alt="Animated Snowman"
                  className="w-20 h-20 md:w-28 md:h-28 lg:w-32 lg:h-32 object-contain mix-blend-screen drop-shadow-xl select-none pointer-events-none"
                />
              </div>
            )}
          </div>

          {/* Slider Navigation Dots & Prev/Next */}
          {activeList.length > 1 && (
            <div className="flex items-center justify-between pt-2 border-t border-white/15">
              <div className="flex items-center gap-1.5">
                {activeList.map((item, idx) => (
                  <button
                    key={item.slug}
                    onClick={() => setSlideIdx(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === safeIdx ? 'w-6 bg-amber-400' : 'w-2 bg-white/35 hover:bg-white/60'
                    }`}
                    title={item.shortName}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-white/80">
                <span className="font-mono mr-1">
                  {safeIdx + 1} / {activeList.length}
                </span>
                <button
                  onClick={() => setSlideIdx((safeIdx - 1 + activeList.length) % activeList.length)}
                  className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  title="Previous Holiday"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setSlideIdx((safeIdx + 1) % activeList.length)}
                  className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  title="Next Holiday"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
