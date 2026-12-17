// Popular Holiday Celebrations Registry (2026–2027)
// Rule:
// - Banner shows upcoming holidays when daysUntil >= 0 && daysUntil <= 15
// - Celebration page unlocks 1 day before (daysUntil <= 1) and stays accessible for lifetime
// - Expired holidays (daysUntil < 0) move to Archived, where users can still view & enter anytime

export const POPULAR_CELEBRATIONS = [
  {
    slug: 'diwali-2026',
    title: 'Kali Puja & Diwali 2026',
    shortName: 'Diwali 2026',
    date: '2026-11-08',
    dateLabel: '8 Nov 2026',
    badge: '🪔 Festival of Lights',
    greeting: 'Shubho Deepavali & Kali Puja!',
    subtitle: 'Celebrating light over darkness with Team ASSAC.',
    theme: 'diwali',
    gameTitle: 'Diya Sparkle Rush',
    rewardNote: 'Top 3 winners earn festive treats!',
    gradient: 'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 50%, #92400e 100%)',
    borderColor: 'rgba(251, 191, 36, 0.4)',
    accentColor: '#fde68a',
    stripClass: '',
    particleType: 'fireworks',
    colors: ['#fbbf24', '#f59e0b', '#fb923c', '#fde047']
  },
  {
    slug: 'christmas-2026',
    title: 'Christmas Celebration 2026',
    shortName: 'Christmas 2026',
    date: '2026-12-25',
    dateLabel: '25 Dec 2026',
    badge: '🎄 Christmas Celebration',
    greeting: 'Merry Christmas 2026, Team ASSAC!',
    subtitle: 'Light up the tree, play Gift Rush 30s, and win chocolates on the Top 3 leaderboard!',
    theme: 'christmas',
    gameTitle: 'Christmas Gift Rush (30s)',
    rewardNote: 'Top 3 Rankings Win Chocolates!',
    gradient: 'linear-gradient(135deg, #064e3b 0%, #0f2922 50%, #450a0a 100%)',
    borderColor: 'rgba(251, 191, 36, 0.45)',
    accentColor: '#fde68a',
    stripClass: '',
    particleType: 'snow',
    colors: ['#fde047', '#f87171', '#34d399', '#38bdf8', '#ffffff']
  },
  {
    slug: 'new-year-2027',
    title: 'New Year 2027 Celebration',
    shortName: 'New Year 2027',
    date: '2027-01-01',
    dateLabel: '1 Jan 2027',
    badge: '🎆 Welcome 2027',
    greeting: 'Wishing Team ASSAC a Prosperous 2027!',
    subtitle: 'Ring in 2027 with fireworks, chimes, and the New Year leaderboard challenge!',
    theme: 'newyear',
    gameTitle: '2027 Starlight Rush (30s)',
    rewardNote: 'Top 3 Rankings Win Chocolates!',
    gradient: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 55%, #312e81 100%)',
    borderColor: 'rgba(251, 191, 36, 0.45)',
    accentColor: '#fde68a',
    stripClass: '',
    particleType: 'fireworks',
    colors: ['#fbbf24', '#818cf8', '#34d399', '#f472b6', '#ffffff']
  },
  {
    slug: 'magh-bihu-2027',
    title: 'Magh Bihu & Tusu Puja 2027',
    shortName: 'Magh Bihu 2027',
    date: '2027-01-15',
    dateLabel: '15–16 Jan 2027',
    badge: '🔥 Bhogali Bihu',
    greeting: 'Warm Bhogali Bihu Greetings!',
    subtitle: 'Celebrate Uruka & Meji warmth with Team ASSAC!',
    theme: 'magh',
    gameTitle: 'Bhogali Treat Catch (30s)',
    rewardNote: 'Top 3 Rankings Win Chocolates!',
    gradient: 'linear-gradient(135deg, #451a03 0%, #7c2d12 55%, #9a3412 100%)',
    borderColor: 'rgba(251, 146, 60, 0.45)',
    accentColor: '#fed7aa',
    stripClass: 'gamusa',
    particleType: 'embers',
    colors: ['#fb923c', '#fbbf24', '#ef4444', '#fde047']
  },
  {
    slug: 'republic-day-2027',
    title: 'Republic Day 2027',
    shortName: 'Republic Day 2027',
    date: '2027-01-26',
    dateLabel: '26 Jan 2027',
    badge: '🇮🇳 78th Republic Day',
    greeting: 'Happy Republic Day 2027!',
    subtitle: 'Celebrating the Constitution of India with pride at ASSAC.',
    theme: 'patriotic',
    gameTitle: 'Tricolor Star Catch (30s)',
    rewardNote: 'Top 3 Rankings Win Chocolates!',
    gradient: 'linear-gradient(135deg, #1e293b 0%, #0f172a 55%, #064e3b 100%)',
    borderColor: 'rgba(249, 115, 22, 0.45)',
    accentColor: '#fed7aa',
    stripClass: 'tricolor',
    particleType: 'fireworks',
    colors: ['#f97316', '#ffffff', '#16a34a', '#60a5fa']
  },
  {
    slug: 'bohag-bihu-2027',
    title: 'Bohag Bihu (Rongali Bihu) 2027',
    shortName: 'Bohag Bihu 2027',
    date: '2027-04-14',
    dateLabel: '14–16 Apr 2027',
    badge: '🌸 Rongali Bihu',
    greeting: 'Rongali Bihu Xubhessaa, Team ASSAC!',
    subtitle: 'Celebrating Assamese New Year & spring festivities!',
    theme: 'bohag',
    gameTitle: 'Rongali Bihu Rush (30s)',
    rewardNote: 'Top 3 Rankings Win Chocolates!',
    gradient: 'linear-gradient(135deg, #064e3b 0%, #065f46 50%, #7f1d1d 100%)',
    borderColor: 'rgba(248, 113, 113, 0.45)',
    accentColor: '#fecaca',
    stripClass: 'gamusa',
    particleType: 'petals',
    colors: ['#fbcfe8', '#f472b6', '#fde68a', '#ffffff']
  },
  {
    slug: 'independence-day-2027',
    title: 'Independence Day 2027',
    shortName: 'Independence Day 2027',
    date: '2027-08-15',
    dateLabel: '15 Aug 2027',
    badge: '🇮🇳 Independence Day',
    greeting: 'Happy Independence Day 2027!',
    subtitle: 'Honouring freedom, unity, and progress at ASSAC.',
    theme: 'patriotic',
    gameTitle: 'Tricolor Star Catch (30s)',
    rewardNote: 'Top 3 Rankings Win Chocolates!',
    gradient: 'linear-gradient(135deg, #1e293b 0%, #0f172a 55%, #064e3b 100%)',
    borderColor: 'rgba(249, 115, 22, 0.45)',
    accentColor: '#fed7aa',
    stripClass: 'tricolor',
    particleType: 'fireworks',
    colors: ['#f97316', '#ffffff', '#16a34a', '#60a5fa']
  },
  {
    slug: 'durga-puja-2027',
    title: 'Durga Puja & Vijaya Dashomi 2027',
    shortName: 'Durga Puja 2027',
    date: '2027-10-07',
    dateLabel: '7–10 Oct 2027',
    badge: '🪔 Sharadiya Utsav',
    greeting: 'Sharadiya Durga Puja Greetings!',
    subtitle: 'Wishing strength, peace, and festive joy to all at ASSAC.',
    theme: 'durga',
    gameTitle: 'Sharadiya Blessing Rush (30s)',
    rewardNote: 'Top 3 Rankings Win Chocolates!',
    gradient: 'linear-gradient(135deg, #4c0519 0%, #881337 55%, #78350f 100%)',
    borderColor: 'rgba(251, 191, 36, 0.45)',
    accentColor: '#fde68a',
    stripClass: '',
    particleType: 'petals',
    colors: ['#f59e0b', '#fbbf24', '#fb923c', '#fde047']
  },
  {
    slug: 'diwali-2027',
    title: 'Kali Puja & Diwali 2027',
    shortName: 'Diwali 2027',
    date: '2027-10-28',
    dateLabel: '28 Oct 2027',
    badge: '🪔 Festival of Lights',
    greeting: 'Shubho Deepavali & Kali Puja 2027!',
    subtitle: 'May every desk shine bright with joy and prosperity!',
    theme: 'diwali',
    gameTitle: 'Diya Sparkle Rush (30s)',
    rewardNote: 'Top 3 Rankings Win Chocolates!',
    gradient: 'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 50%, #92400e 100%)',
    borderColor: 'rgba(251, 191, 36, 0.45)',
    accentColor: '#fde68a',
    stripClass: '',
    particleType: 'fireworks',
    colors: ['#fbbf24', '#f59e0b', '#fb923c', '#fde047']
  },
  {
    slug: 'christmas-2027',
    title: 'Christmas Celebration 2027',
    shortName: 'Christmas 2027',
    date: '2027-12-25',
    dateLabel: '25 Dec 2027',
    badge: '🎄 Christmas Celebration',
    greeting: 'Merry Christmas 2027, Team ASSAC!',
    subtitle: 'Light up the tree, play Gift Rush 30s, and win chocolates on the Top 3 leaderboard!',
    theme: 'christmas',
    gameTitle: 'Christmas Gift Rush (30s)',
    rewardNote: 'Top 3 Rankings Win Chocolates!',
    gradient: 'linear-gradient(135deg, #064e3b 0%, #0f2922 50%, #450a0a 100%)',
    borderColor: 'rgba(251, 191, 36, 0.45)',
    accentColor: '#fde68a',
    stripClass: '',
    particleType: 'snow',
    colors: ['#fde047', '#f87171', '#34d399', '#38bdf8', '#ffffff']
  }
];

function toUtcDayMs(dateLike) {
  if (typeof dateLike === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateLike)) {
    const [y, m, d] = dateLike.slice(0, 10).split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  }
  const dt = dateLike instanceof Date ? dateLike : new Date(dateLike || Date.now());
  return Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

export function getCelebrationStatus(celebration, referenceDate) {
  const todayMs = toUtcDayMs(referenceDate || new Date());
  const targetMs = toUtcDayMs(celebration.date);
  const daysUntil = Math.round((targetMs - todayMs) / 86400000);

  const unlockMs = targetMs - 86400000;
  const unlockDateObj = new Date(unlockMs);
  const unlockDateLabel = unlockDateObj.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  });

  return {
    daysUntil,
    isUpcomingBanner: daysUntil >= 0 && daysUntil <= 15,
    isUnlocked: daysUntil <= 1, // Unlocks 1 day before, stays accessible for lifetime
    isArchived: daysUntil < 0,
    unlockDateLabel
  };
}

export function getCelebrationBySlug(slug) {
  return POPULAR_CELEBRATIONS.find((c) => c.slug === slug) || null;
}

export const GAME_CONFIGS = {
  christmas: {
    catcherIcon: '🛷',
    boardColor: '#f59e0b',
    boardAccent: '#dc2626',
    arenaBg: 'radial-gradient(circle at top, #0f2922 0%, #090d16 100%)',
    items: [
      { icon: '🎁', pts: 10, good: true },
      { icon: '🍬', pts: 15, good: true },
      { icon: '⭐', pts: 25, good: true },
      { icon: '🪨', pts: -15, good: false }
    ]
  },
  newyear: {
    catcherIcon: '🚀',
    boardColor: '#818cf8',
    boardAccent: '#fbbf24',
    arenaBg: 'radial-gradient(circle at top, #1e1b4b 0%, #090d16 100%)',
    items: [
      { icon: '🎆', pts: 10, good: true },
      { icon: '🥳', pts: 15, good: true },
      { icon: '🏆', pts: 25, good: true },
      { icon: '⏰', pts: -15, good: false }
    ]
  },
  magh: {
    catcherIcon: '🧺',
    boardColor: '#fb923c',
    boardAccent: '#fde047',
    arenaBg: 'radial-gradient(circle at top, #451a03 0%, #090d16 100%)',
    items: [
      { icon: '🍘', pts: 10, good: true },
      { icon: '🍯', pts: 15, good: true },
      { icon: '🔥', pts: 25, good: true },
      { icon: '💧', pts: -15, good: false }
    ]
  },
  bohag: {
    catcherIcon: '🧺',
    boardColor: '#10b981',
    boardAccent: '#ef4444',
    arenaBg: 'radial-gradient(circle at top, #064e3b 0%, #090d16 100%)',
    items: [
      { icon: '🌸', pts: 10, good: true },
      { icon: '🥁', pts: 15, good: true },
      { icon: '🎶', pts: 25, good: true },
      { icon: '🌧️', pts: -15, good: false }
    ]
  },
  durga: {
    catcherIcon: '🧺',
    boardColor: '#f59e0b',
    boardAccent: '#be123c',
    arenaBg: 'radial-gradient(circle at top, #4c0519 0%, #090d16 100%)',
    items: [
      { icon: '🌼', pts: 10, good: true },
      { icon: '🪔', pts: 15, good: true },
      { icon: '✨', pts: 25, good: true },
      { icon: '💨', pts: -15, good: false }
    ]
  },
  diwali: {
    catcherIcon: '🧺',
    boardColor: '#fbbf24',
    boardAccent: '#7c3aed',
    arenaBg: 'radial-gradient(circle at top, #2e1065 0%, #090d16 100%)',
    items: [
      { icon: '🪔', pts: 10, good: true },
      { icon: '🎇', pts: 15, good: true },
      { icon: '✨', pts: 25, good: true },
      { icon: '💨', pts: -15, good: false }
    ]
  },
  patriotic: {
    catcherIcon: '🛡️',
    boardColor: '#f97316',
    boardAccent: '#16a34a',
    arenaBg: 'radial-gradient(circle at top, #0f172a 0%, #064e3b 100%)',
    items: [
      { icon: '🇮🇳', pts: 10, good: true },
      { icon: '🏵️', pts: 15, good: true },
      { icon: '⭐', pts: 25, good: true },
      { icon: '🪨', pts: -15, good: false }
    ]
  }
};

export function getGameConfig(theme) {
  return GAME_CONFIGS[theme] || GAME_CONFIGS.christmas;
}
