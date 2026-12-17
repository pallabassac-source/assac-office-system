import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useServerTime } from '../context/ServerTimeContext';
import { getCelebrationBySlug, getCelebrationStatus, getGameConfig } from '../config/celebrations';
import { startFestivalParticles } from '../utils/festivalParticles';
import {
  ArrowLeft,
  Volume2,
  VolumeX,
  Sparkles,
  Trophy,
  Play,
  RotateCcw,
  Lock,
  Lightbulb,
  Gift,
  Send
} from 'lucide-react';

// Offline Web Audio API Chime Melodies (100% LAN-safe, no external MP3 required)
const MELODIES = {
  christmas: [
    // Jingle Bells chorus notes (freq Hz, duration sec)
    [659.25, 0.22], [659.25, 0.22], [659.25, 0.44],
    [659.25, 0.22], [659.25, 0.22], [659.25, 0.44],
    [659.25, 0.22], [783.99, 0.22], [523.25, 0.3], [587.33, 0.16], [659.25, 0.65],
    [698.46, 0.22], [698.46, 0.22], [698.46, 0.3], [698.46, 0.16],
    [698.46, 0.22], [659.25, 0.22], [659.25, 0.22], [659.25, 0.22],
    [659.25, 0.22], [587.33, 0.22], [587.33, 0.22], [659.25, 0.22], [587.33, 0.4], [783.99, 0.5]
  ],
  default: [
    // Joyful pentatonic chimes
    [523.25, 0.25], [587.33, 0.25], [659.25, 0.3], [783.99, 0.4],
    [659.25, 0.25], [783.99, 0.25], [880.0, 0.45],
    [783.99, 0.25], [659.25, 0.25], [587.33, 0.3], [523.25, 0.55]
  ]
};

export default function CelebrationPageView() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const timeCtx = useServerTime() || {};
  const referenceDate = timeCtx.serverTime || timeCtx.serverDate || Date.now();

  const celebration = useMemo(() => getCelebrationBySlug(slug), [slug]);
  const gameConfig = useMemo(() => getGameConfig(celebration?.theme), [celebration]);
  const status = useMemo(
    () => (celebration ? getCelebrationStatus(celebration, referenceDate) : null),
    [celebration, referenceDate]
  );

  // Visual & Audio Controls
  const [lightsOn, setLightsOn] = useState(true);
  const [musicOn, setMusicOn] = useState(false);
  const audioCtxRef = useRef(null);
  const musicTimerRef = useRef(null);
  const bgCanvasRef = useRef(null);
  const sparksRef = useRef([]);

  // Game State
  const [gameState, setGameState] = useState('idle'); // 'idle' | 'playing' | 'finished'
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const gameCanvasRef = useRef(null);
  const gameStateRef = useRef('idle');
  const basketXRef = useRef(0.5);
  const scoreRef = useRef(0);

  // Leaderboard State
  const [playerName, setPlayerName] = useState(() => (user?.isAuthenticated && user?.name ? user.name : ''));
  const [department, setDepartment] = useState(() => (user?.department || ''));
  const [scores, setScores] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState('');
  const [submitError, setSubmitError] = useState('');

  // Fetch leaderboard for this holiday
  const fetchScores = useCallback(async () => {
    if (!slug) return;
    try {
      const res = await fetch(`/api/celebrations/scores?slug=${encodeURIComponent(slug)}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.scores)) {
        setScores(data.scores);
      }
    } catch {
      // ignore offline error
    }
  }, [slug]);

  useEffect(() => {
    fetchScores();
  }, [fetchScores]);

  // Web Audio helper
  const ensureAudioCtx = useCallback(() => {
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        audioCtxRef.current = new AudioCtx();
      }
    }
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const playTone = useCallback((freq, dur = 0.2, gainVal = 0.06, type = 'triangle') => {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }, [ensureAudioCtx]);

  // Music loop
  useEffect(() => {
    if (!musicOn || !celebration) {
      if (musicTimerRef.current) clearTimeout(musicTimerRef.current);
      return;
    }
    const notes = MELODIES[celebration.theme] || MELODIES.default;
    let idx = 0;
    let cancelled = false;

    const step = () => {
      if (cancelled) return;
      const [freq, dur] = notes[idx % notes.length];
      playTone(freq, dur * 1.15, 0.055, 'sine');
      idx++;
      musicTimerRef.current = setTimeout(step, dur * 1000);
    };
    step();

    return () => {
      cancelled = true;
      if (musicTimerRef.current) clearTimeout(musicTimerRef.current);
    };
  }, [musicOn, celebration, playTone]);

  // Background snow / fireworks / petals / embers canvas
  useEffect(() => {
    const canvas = bgCanvasRef.current;
    if (!canvas || !celebration) return;
    return startFestivalParticles(canvas, {
      particleType: celebration.particleType,
      colors: celebration.colors,
      density: 1.4,
      sparksRef
    });
  }, [celebration]);

  const triggerSparkBurst = () => {
    const canvas = bgCanvasRef.current;
    if (!canvas || !celebration) return;
    for (let i = 0; i < 60; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * 4.5;
      sparksRef.current.push({
        x: canvas.width * 0.35,
        y: canvas.height * 0.35,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 2 + Math.random() * 3,
        a: 1,
        c: celebration.colors[Math.floor(Math.random() * celebration.colors.length)]
      });
    }
    if (musicOn) playTone(880, 0.25, 0.06, 'sine');
  };

  // 30-second Gift Rush Arcade Game Loop
  useEffect(() => {
    gameStateRef.current = gameState;
    if (gameState !== 'playing') return;

    const canvas = gameCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;

    const resize = () => {
      if (!canvas.parentElement) return;
      canvas.width = canvas.parentElement.clientWidth || 380;
      canvas.height = 360;
    };
    resize();
    window.addEventListener('resize', resize);

    const itemTypes = gameConfig.items;

    let items = [];
    let frame = 0;

    const handleKey = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        basketXRef.current = Math.max(0.08, basketXRef.current - 0.07);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        basketXRef.current = Math.min(0.92, basketXRef.current + 0.07);
      }
    };
    window.addEventListener('keydown', handleKey);

    const tick = () => {
      if (gameStateRef.current !== 'playing') return;
      frame++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Spawn falling items
      if (frame % 22 === 0) {
        const pick = itemTypes[Math.floor(Math.random() * itemTypes.length)];
        items.push({
          ...pick,
          x: 24 + Math.random() * (canvas.width - 48),
          y: -16,
          vy: 2.3 + Math.random() * 2.1
        });
      }

      const bx = basketXRef.current * canvas.width;
      const by = canvas.height - 26;
      const bw = 64;

      // Update & draw falling items
      const remaining = [];
      for (const it of items) {
        it.y += it.vy;
        const caught = Math.abs(it.x - bx) < bw * 0.55 && Math.abs(it.y - by) < 22;
        if (caught) {
          scoreRef.current = Math.max(0, scoreRef.current + it.pts);
          setScore(scoreRef.current);
          if (musicOn) {
            playTone(it.good ? 784 : 180, it.good ? 0.14 : 0.22, 0.07, it.good ? 'triangle' : 'sawtooth');
          }
          continue;
        }
        if (it.y < canvas.height + 20) {
          ctx.font = '24px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(it.icon, it.x, it.y);
          remaining.push(it);
        }
      }
      items = remaining;

      // Draw Festival Catcher Board
      const grad = ctx.createLinearGradient(bx - bw / 2, by - 10, bx + bw / 2, by + 10);
      grad.addColorStop(0, gameConfig.boardColor);
      grad.addColorStop(1, gameConfig.boardAccent);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(bx - bw / 2, by - 10, bw, 20, 8);
      ctx.fill();
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(gameConfig.catcherIcon, bx, by);

      animId = requestAnimationFrame(tick);
    };
    tick();

    const countdown = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(countdown);
          setGameState('finished');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      cancelAnimationFrame(animId);
      clearInterval(countdown);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', resize);
    };
  }, [gameState, celebration, musicOn, playTone]);

  const startGame = () => {
    scoreRef.current = 0;
    setScore(0);
    setTimeLeft(30);
    setSubmittedMsg('');
    setSubmitError('');
    setGameState('playing');
    if (musicOn) playTone(659.25, 0.18, 0.06, 'sine');
  };

  const handleCanvasPointerMove = (e) => {
    if (gameState !== 'playing' || !gameCanvasRef.current) return;
    const rect = gameCanvasRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const ratio = (clientX - rect.left) / rect.width;
    basketXRef.current = Math.max(0.08, Math.min(0.92, ratio));
  };

  const handleScoreSubmit = async (e) => {
    e.preventDefault();
    if (!playerName.trim()) {
      setSubmitError('Please enter your name to claim your ranking!');
      return;
    }
    setSubmitting(true);
    setSubmitError('');
    try {
      const res = await fetch('/api/celebrations/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          holiday_slug: slug,
          player_name: playerName.trim(),
          department: department.trim(),
          score
        })
      });
      const data = await res.json();
      if (data.success) {
        setScores(data.scores || []);
        setSubmittedMsg('Score recorded on the official leaderboard!');
      } else {
        setSubmitError(data.error || 'Could not save score');
      }
    } catch {
      setSubmitError('Network error saving score');
    } finally {
      setSubmitting(false);
    }
  };

  if (!celebration) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
        <h2 className="text-xl font-extrabold text-slate-900">Celebration Not Found</h2>
        <button
          onClick={() => navigate('/hub')}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
        >
          ← Back to ASSAC Hub
        </button>
      </div>
    );
  }

  // Enforce 1-day-before unlock rule
  if (status && !status.isUnlocked) {
    return (
      <div className="bg-slate-900 text-white rounded-3xl border border-amber-400/30 p-8 sm:p-12 text-center space-y-4 shadow-xl">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
          <Lock className="h-7 w-7 text-amber-300" />
        </div>
        <h1 className="text-2xl font-black">{celebration.title}</h1>
        <p className="text-sm text-slate-300 max-w-md mx-auto">
          This celebration unlocks automatically <strong>1 day before</strong> the holiday (on{' '}
          <span className="text-amber-300 font-bold">{status.unlockDateLabel}</span>) and remains open forever after!
        </p>
        <button
          onClick={() => navigate('/hub')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-slate-900 text-xs font-extrabold cursor-pointer hover:bg-slate-100"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to ASSAC Hub</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className="relative overflow-hidden rounded-3xl border shadow-2xl p-4 sm:p-6 space-y-6 text-white"
      style={{
        background:
          celebration.theme === 'christmas'
            ? 'radial-gradient(circle at 25% 20%, #14532d 0%, #071912 48%, #060a14 100%)'
            : celebration.gradient,
        borderColor: celebration.borderColor
      }}
    >
      {/* Background Snow / Particles */}
      <canvas ref={bgCanvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* Top Toolbar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
        <button
          onClick={() => navigate('/hub')}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-white/10 hover:bg-white/20 border border-white/20 transition-all cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to ASSAC Hub</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {celebration.theme === 'christmas' && (
            <button
              onClick={() => setLightsOn((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/40 transition-all cursor-pointer"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>Tree Lights: {lightsOn ? 'ON' : 'OFF'}</span>
            </button>
          )}

          <button
            onClick={() => {
              ensureAudioCtx();
              setMusicOn((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
              musicOn
                ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/45'
                : 'bg-white/10 text-slate-200 border-white/20 hover:bg-white/20'
            }`}
          >
            {musicOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span>{musicOn ? 'Music: ON' : 'Play Festive Music'}</span>
          </button>

          <button
            onClick={triggerSparkBurst}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-rose-500/25 hover:bg-rose-500/35 text-rose-100 border border-rose-400/45 transition-all cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Sparkle Burst</span>
          </button>
        </div>
      </div>

      {/* Hero Section: Animated Tree (Christmas) / Emblem + Greeting */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-6">
        {/* Left: Animated Visual */}
        <div className="lg:col-span-5 flex justify-center">
          {celebration.theme === 'christmas' ? (
            <svg viewBox="0 0 200 245" className="w-56 sm:w-64 h-auto drop-shadow-2xl select-none">
              <defs>
                <radialGradient id="cTreeGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="cPine1" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#22c55e" />
                  <stop offset="100%" stopColor="#14532d" />
                </linearGradient>
                <linearGradient id="cPine2" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#16a34a" />
                  <stop offset="100%" stopColor="#052e16" />
                </linearGradient>
                <filter id="cBulbBloom" x="-80%" y="-80%" width="260%" height="260%">
                  <feGaussianBlur stdDeviation="2.8" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <circle cx="100" cy="125" r="88" fill="url(#cTreeGlow)" opacity={lightsOn ? 1 : 0.15} />
              <ellipse cx="100" cy="222" rx="78" ry="12" fill="rgba(226,232,240,0.22)" />
              <rect x="88" y="192" width="24" height="28" rx="3" fill="#78350f" />

              <polygon points="100,98 28,196 172,196" fill="url(#cPine2)" stroke="#166534" strokeWidth="1.5" />
              <polygon points="100,64 42,148 158,148" fill="url(#cPine1)" stroke="#22c55e" strokeWidth="1.2" />
              <polygon points="100,32 58,100 142,100" fill="url(#cPine1)" stroke="#4ade80" strokeWidth="1.2" />

              <path d="M58,100 Q72,94 84,100 Q100,93 116,100 Q128,94 142,100" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M42,148 Q62,141 80,148 Q100,140 120,148 Q138,141 158,148" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M28,196 Q54,188 78,196 Q100,187 122,196 Q146,188 172,196" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2.5" strokeLinecap="round" />

              <g filter="url(#cBulbBloom)" opacity={lightsOn ? 1 : 0.12}>
                <circle cx="84" cy="79" r="3.8" fill="#fde047"><animate attributeName="opacity" values="0.3;1;0.3" dur="1.4s" repeatCount="indefinite" /></circle>
                <circle cx="100" cy="84" r="4" fill="#f87171"><animate attributeName="opacity" values="1;0.3;1" dur="1.7s" repeatCount="indefinite" /></circle>
                <circle cx="116" cy="79" r="3.8" fill="#38bdf8"><animate attributeName="opacity" values="0.4;1;0.4" dur="1.9s" repeatCount="indefinite" /></circle>
                <circle cx="66" cy="124" r="4.2" fill="#f87171"><animate attributeName="opacity" values="1;0.35;1" dur="1.5s" repeatCount="indefinite" /></circle>
                <circle cx="84" cy="131" r="4.2" fill="#34d399"><animate attributeName="opacity" values="0.35;1;0.35" dur="1.8s" repeatCount="indefinite" /></circle>
                <circle cx="102" cy="133" r="4.4" fill="#fde047"><animate attributeName="opacity" values="1;0.4;1" dur="1.3s" repeatCount="indefinite" /></circle>
                <circle cx="120" cy="130" r="4.2" fill="#c084fc"><animate attributeName="opacity" values="0.3;1;0.3" dur="2.0s" repeatCount="indefinite" /></circle>
                <circle cx="136" cy="123" r="4.2" fill="#fde047"><animate attributeName="opacity" values="1;0.3;1" dur="1.6s" repeatCount="indefinite" /></circle>
                <circle cx="50" cy="172" r="4.4" fill="#38bdf8"><animate attributeName="opacity" values="0.4;1;0.4" dur="1.5s" repeatCount="indefinite" /></circle>
                <circle cx="70" cy="179" r="4.6" fill="#fde047"><animate attributeName="opacity" values="1;0.3;1" dur="1.9s" repeatCount="indefinite" /></circle>
                <circle cx="90" cy="183" r="4.4" fill="#f87171"><animate attributeName="opacity" values="0.35;1;0.35" dur="1.4s" repeatCount="indefinite" /></circle>
                <circle cx="110" cy="183" r="4.6" fill="#34d399"><animate attributeName="opacity" values="1;0.35;1" dur="1.7s" repeatCount="indefinite" /></circle>
                <circle cx="130" cy="179" r="4.4" fill="#fde047"><animate attributeName="opacity" values="0.3;1;0.3" dur="1.6s" repeatCount="indefinite" /></circle>
                <circle cx="150" cy="172" r="4.4" fill="#f87171"><animate attributeName="opacity" values="1;0.3;1" dur="1.8s" repeatCount="indefinite" /></circle>
              </g>

              <polygon
                points="100,10 104.5,20 115,21 107,28 109,38.5 100,33 91,38.5 93,28 85,21 95.5,20"
                fill="#fde047"
                stroke="#fef08a"
                strokeWidth="1"
              >
                <animateTransform attributeName="transform" type="scale" values="1;1.08;1" additive="sum" dur="2.2s" repeatCount="indefinite" />
              </polygon>

              <rect x="52" y="202" width="24" height="18" rx="2" fill="#dc2626" />
              <rect x="62" y="202" width="4" height="18" fill="#fde047" />
              <rect x="52" y="209" width="24" height="3.5" fill="#fde047" />

              <rect x="122" y="204" width="26" height="16" rx="2" fill="#2563eb" />
              <rect x="133" y="204" width="4" height="16" fill="#f8fafc" />
              <rect x="122" y="210" width="26" height="3" fill="#f8fafc" />
            </svg>
          ) : (
            <div className="w-56 h-56 rounded-3xl bg-white/10 border border-white/20 backdrop-blur-md flex flex-col items-center justify-center text-center p-6 shadow-2xl">
              <div className="text-6xl mb-2">{celebration.badge.split(' ')[0]}</div>
              <div className="text-sm font-black uppercase tracking-wider text-amber-300">{celebration.shortName}</div>
              <div className="text-xs text-slate-200 mt-1">{celebration.dateLabel}</div>
            </div>
          )}
        </div>

        {/* Right: Greeting Card */}
        <div className="lg:col-span-7 bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 p-5 sm:p-6 space-y-3 shadow-xl">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold bg-amber-500/20 text-amber-200 border border-amber-400/35">
            {celebration.badge} • {celebration.dateLabel}
          </span>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
            {celebration.greeting}
          </h1>
          <p className="text-sm text-slate-200/90 leading-relaxed">
            {celebration.subtitle}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 font-bold">
              🎁 {celebration.rewardNote}
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-white/10 text-slate-200 border border-white/15 font-semibold">
              🔓 Unlocked for Lifetime Access
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Game & Leaderboard Section */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Left 7 Cols: 30-Second Arcade Game */}
        <div className="lg:col-span-7 bg-slate-950/70 backdrop-blur-md rounded-2xl border border-white/15 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-amber-400" />
              <h2 className="text-base font-black text-white">{celebration.gameTitle}</h2>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono font-extrabold">
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-400/30">
                Score: {score}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-sky-500/20 text-sky-300 border border-sky-400/30">
                ⏱ {timeLeft}s
              </span>
            </div>
          </div>

          <div
            className="relative rounded-xl overflow-hidden border border-white/15"
            style={{ background: gameConfig.arenaBg }}
          >
            <canvas
              ref={gameCanvasRef}
              onMouseMove={handleCanvasPointerMove}
              onTouchMove={handleCanvasPointerMove}
              className="w-full h-[360px] block cursor-ew-resize touch-none"
            />

            {gameState === 'idle' && (
              <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center p-4 text-center space-y-3">
                <p className="text-xs sm:text-sm text-slate-200 max-w-sm">
                  Catch{' '}
                  {gameConfig.items
                    .filter((i) => i.good)
                    .map((i) => `${i.icon} (+${i.pts})`)
                    .join(', ')}{' '}
                  &amp; avoid{' '}
                  {gameConfig.items
                    .filter((i) => !i.good)
                    .map((i) => `${i.icon} (${i.pts})`)
                    .join(', ')}
                  ! Move with mouse, touch, or <strong>← / →</strong> keys.
                </p>
                <button
                  onClick={startGame}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm cursor-pointer transition-transform hover:scale-105"
                >
                  <Play className="h-4 w-4" />
                  <span>Start 30s Challenge</span>
                </button>
              </div>
            )}

            {gameState === 'finished' && (
              <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center p-4 text-center space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-300">Time&apos;s Up!</div>
                <div className="text-3xl font-black text-white">Final Score: {score}</div>

                {!submittedMsg ? (
                  <form onSubmit={handleScoreSubmit} className="w-full max-w-sm space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                        placeholder="Your Name *"
                        className="px-3 py-2 rounded-xl text-xs bg-white/10 border border-white/25 text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                      />
                      <input
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="Dept (Optional)"
                        className="px-3 py-2 rounded-xl text-xs bg-white/10 border border-white/25 text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    {submitError && <div className="text-xs text-rose-400 font-semibold">{submitError}</div>}
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>{submitting ? 'Saving...' : 'Submit to Leaderboard'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={startGame}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Play Again</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-emerald-300">{submittedMsg}</div>
                    <button
                      onClick={startGame}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Play Again</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right 5 Cols: Top Rankings & Chocolate Rewards Leaderboard */}
        <div className="lg:col-span-5 bg-slate-950/70 backdrop-blur-md rounded-2xl border border-white/15 p-4 sm:p-5 space-y-3 flex flex-col">
          <div className="flex items-center justify-between border-b border-white/15 pb-2.5">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-400" />
              <h2 className="text-base font-black text-white">Winners Leaderboard</h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-200 border border-amber-400/35">
              🍫 Top 3 Win Rewards!
            </span>
          </div>

          <div className="space-y-2 flex-1 max-h-[370px] overflow-y-auto pr-1">
            {scores.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-400">
                No scores yet for {celebration.shortName}. Be the first to set the high score!
              </div>
            ) : (
              scores.map((entry, idx) => {
                const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
                const isTop3 = idx < 3;
                return (
                  <div
                    key={entry.id || idx}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
                      isTop3
                        ? 'bg-amber-500/15 border-amber-400/35'
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-sm font-black w-6 text-center shrink-0">{medal}</span>
                      <div className="min-w-0">
                        <div className="font-extrabold text-white truncate">{entry.player_name}</div>
                        <div className="text-[11px] text-slate-300/80 truncate">
                          {entry.department || 'ASSAC Team'}
                          {isTop3 && ' • 🍫 Reward Winner'}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono font-black text-amber-300 shrink-0">{entry.score} pts</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
