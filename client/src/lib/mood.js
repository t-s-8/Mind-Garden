// Mood buckets, deterministic hashing, color blending, date/streak stats, and entry normalization.

export const MOOD_BUCKETS = {
  radiant: {
    id: 'radiant',
    label: 'Radiant',
    range: [8, 10],
    bg: '#E7EFDF',
    ink: '#33502F',
    dot: '#33502F',
    swatch: '#6B8F5E',
    defaultScore: 9,
  },
  steady: {
    id: 'steady',
    label: 'Steady',
    range: [6, 7],
    bg: '#E3EDEA',
    ink: '#2B4A43',
    dot: '#2B4A43',
    swatch: '#4D7D72',
    defaultScore: 7,
  },
  tender: {
    id: 'tender',
    label: 'Tender',
    range: [4, 5],
    bg: '#F2E7DA',
    ink: '#6B4A2F',
    dot: '#6B4A2F',
    swatch: '#B08558',
    defaultScore: 5,
  },
  heavy: {
    id: 'heavy',
    label: 'Heavy',
    range: [1, 3],
    bg: '#EFE2E0',
    ink: '#5B3835',
    dot: '#5B3835',
    swatch: '#8F5A54',
    defaultScore: 2,
  },
};

export const MOOD_ORDER = ['radiant', 'steady', 'tender', 'heavy'];

export const MOOD_FILTERS = [
  { id: 'all', label: 'All' },
  ...MOOD_ORDER.map((id) => ({ id, label: MOOD_BUCKETS[id].label })),
];

export function stableHash(value) {
  const str = String(value ?? '');
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

export function getMoodBucketId(moodScore) {
  const score = Number(moodScore);
  if (!Number.isFinite(score)) return 'steady';
  if (score >= 8) return 'radiant';
  if (score >= 6) return 'steady';
  if (score >= 4) return 'tender';
  return 'heavy';
}

export function getMoodMeta(moodScore) {
  return MOOD_BUCKETS[getMoodBucketId(moodScore)];
}

export function matchesMoodFilter(entry, filterId) {
  if (!filterId || filterId === 'all') return true;
  return getMoodBucketId(entry?.moodScore) === filterId;
}

export function getCardAspectRatio(id) {
  const ratios = ['3 / 4', '1 / 1', '4 / 5'];
  return ratios[stableHash(id) % ratios.length];
}

function parseHex(hex) {
  if (typeof hex !== 'string') return null;
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function toHex([r, g, b]) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${[clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function blendHex(fromHex, toHexColor, weight = 0.7) {
  const a = parseHex(fromHex) || parseHex('#6B8F5E');
  const b = parseHex(toHexColor) || parseHex('#E7EFDF');
  const w = Math.max(0, Math.min(1, weight));
  return toHex([
    a[0] + (b[0] - a[0]) * w,
    a[1] + (b[1] - a[1]) * w,
    a[2] + (b[2] - a[2]) * w,
  ]);
}

export function getCardGradient(entry) {
  const meta = getMoodMeta(entry?.moodScore);
  const stopOne = blendHex(entry?.color || meta.swatch, meta.bg, 0.7);
  const stopTwo = blendHex(meta.ink, meta.bg, 0.82);
  return `linear-gradient(160deg, ${stopOne} 0%, ${stopTwo} 100%)`;
}

// Inline subtle noise texture (1.5% opacity via feTurbulence)
export const CARD_NOISE_URI =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)' opacity='0.015'/%3E%3C/svg%3E\")";

// Deterministic migration placement for entries without stored placement (polar: r in 0..1 of PLANT_R, theta in radians)
export function derivePlacement(id, index = 0, total = 1) {
  const h = stableHash(id || `entry-${index}-${total}`);
  const theta = ((h % 10000) / 10000) * Math.PI * 2;
  const r = 0.22 + (((h >>> 8) % 1000) / 1000) * 0.62;
  return { r, theta };
}

export function getAgeGroupFromTimeline(index, total) {
  if (total <= 1) return 'young';
  const position = index / (total - 1);
  if (position < 0.3) return 'elderly';
  if (position >= 0.8) return 'young';
  return 'mature';
}

export function normalizeEntry(raw, index = 0, total = 1) {
  const id = String(raw?.id || raw?._id || `entry-${index}`);
  const rawScore = Number(raw?.moodScore);
  const moodScore = Number.isFinite(rawScore)
    ? Math.max(1, Math.min(10, Math.round(rawScore)))
    : 6;
  const rawGrowth = Number(raw?.growthScale);
  const growthScale = Number.isFinite(rawGrowth)
    ? Math.max(1, Math.min(5, Math.round(rawGrowth)))
    : Math.min(5, Math.max(1, Math.ceil(moodScore / 2)));
  const meta = getMoodMeta(moodScore);
  const color = typeof raw?.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color.trim())
    ? raw.color.trim()
    : meta.swatch;
  const hasValidPlacement =
    raw?.placement &&
    Number.isFinite(raw.placement.r) &&
    Number.isFinite(raw.placement.theta);
  const placement = hasValidPlacement
    ? {
        r: Math.max(0, Math.min(0.96, Number(raw.placement.r))),
        theta: Number(raw.placement.theta),
      }
    : derivePlacement(id, index, total);
  const createdRaw = raw?.createdAt || raw?.date;
  const createdDate = createdRaw ? new Date(createdRaw) : new Date(0);
  const createdAt = Number.isNaN(createdDate.getTime())
    ? new Date(0).toISOString()
    : createdDate.toISOString();

  return {
    id,
    text: typeof raw?.text === 'string' ? raw.text : '',
    moodScore,
    persona: (typeof raw?.persona === 'string' && raw.persona.trim()) ||
      (typeof raw?.aiPersona === 'string' && raw.aiPersona.trim()) ||
      meta.label,
    color,
    growthScale,
    createdAt,
    placement,
    ageGroup: raw?.ageGroup || getAgeGroupFromTimeline(index, total),
  };
}

// Sorts ascending by createdAt for stable lifecycle/index derivation, then returns newest-first for UI lists.
export function normalizeEntries(rawEntries = []) {
  if (!Array.isArray(rawEntries) || rawEntries.length === 0) return [];
  const ascending = [...rawEntries].sort((a, b) => {
    const tA = new Date(a?.createdAt || a?.date || 0).getTime();
    const tB = new Date(b?.createdAt || b?.date || 0).getTime();
    return (Number.isNaN(tA) ? 0 : tA) - (Number.isNaN(tB) ? 0 : tB);
  });

  const normalized = ascending.map((entry, idx) =>
    normalizeEntry(entry, idx, ascending.length),
  );

  // Return newest-first
  return normalized.reverse();
}

export function getDayKey(dateLike) {
  const date = new Date(dateLike);
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatShortDate(dateLike) {
  const date = new Date(dateLike);
  if (Number.isNaN(date.getTime())) return 'Unknown date';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
  }).format(date);
}

export function formatLongDate(dateLike) {
  const date = new Date(dateLike);
  if (Number.isNaN(date.getTime())) return 'Unknown date';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatRelativeTime(dateLike) {
  if (!dateLike) return '';
  const ts = new Date(dateLike).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Saved just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin === 1) return 'Saved 1 minute ago';
  if (diffMin < 60) return `Saved ${diffMin} minutes ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr === 1) return 'Saved 1 hour ago';
  if (diffHr < 24) return `Saved ${diffHr} hours ago`;
  return `Saved ${formatShortDate(dateLike)}`;
}

export function computeGardenStats(entries = []) {
  const dayMap = new Map();
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  let thisMonth = 0;

  entries.forEach((entry) => {
    const key = getDayKey(entry.createdAt);
    if (!key) return;
    const d = new Date(entry.createdAt);
    if (d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
      thisMonth += 1;
    }
    const list = dayMap.get(key) || [];
    list.push(entry);
    dayMap.set(key, list);
  });

  const sortedDayKeys = [...dayMap.keys()].sort();
  let longestStreak = 0;
  let running = 0;
  let prevTime = null;

  sortedDayKeys.forEach((key) => {
    const [y, m, d] = key.split('-').map(Number);
    const utcDay = Date.UTC(y, m - 1, d);
    if (prevTime !== null && utcDay - prevTime === 86400000) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevTime = utcDay;
  });

  // Current streak (counting back from today, or yesterday if today has no entry yet)
  let currentStreak = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let cursor = new Date(today);
  if (!dayMap.has(getDayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (dayMap.has(getDayKey(cursor))) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    totalEntries: entries.length,
    gardenDays: dayMap.size,
    longestStreak,
    currentStreak,
    thisMonth,
    dayMap,
  };
}
