export const ISLAND_RADIUS = 1.0;
export const PLANT_R = 0.82;
export const MAX_TREES = 120;
export const TREE_SINK = 0.004;

export const GOLDEN_ANGLE = 2.39996323;

export const TREE_TARGET_HEIGHTS = {
  young: 0.16,
  mature: 0.26,
  elderly: 0.34,
};

export function polarToXZ(placement, plantR = PLANT_R) {
  const r = Math.max(0, Number(placement?.r) || 0) * plantR;
  const theta = Number(placement?.theta) || 0;
  return {
    x: Math.cos(theta) * r,
    z: Math.sin(theta) * r,
  };
}

export function vogelPlacement(index, total) {
  const N = Math.max(Number(total) || 0, 24);
  const safeIndex = Math.max(0, Number(index) || 0);
  const r = Math.min(Math.sqrt((safeIndex + 0.5) / N), 0.96);
  const theta = safeIndex * GOLDEN_ANGLE;
  return { r, theta };
}

export function getCrowdScale(total) {
  const count = Number(total) || 0;
  return count > MAX_TREES ? Math.max(0.7, MAX_TREES / count) : 1;
}

export function getTreeTargetHeight(ageGroup, growthScale, crowdScale = 1) {
  const base = TREE_TARGET_HEIGHTS[ageGroup] ?? TREE_TARGET_HEIGHTS.mature;
  const parsedGrowth = Number(growthScale);
  const clampedGrowth = Number.isFinite(parsedGrowth)
    ? Math.max(1, Math.min(5, parsedGrowth))
    : 3;
  const safeCrowd = Number.isFinite(crowdScale) && crowdScale > 0 ? crowdScale : 1;
  return base * (0.85 + (clampedGrowth / 5) * 0.3) * safeCrowd;
}

// Quiet preview entries used only when showDemoWhenEmpty is true on the landing preview.
export const DEMO_ENTRIES = [
  {
    id: 'demo-elderly',
    text: 'A slow morning walk under steady skies.',
    moodScore: 7,
    persona: 'Steady',
    color: '#4D7D72',
    growthScale: 4,
    createdAt: '2025-01-12T08:00:00.000Z',
    placement: { r: 0.38, theta: 0.6 },
    ageGroup: 'elderly',
  },
  {
    id: 'demo-mature',
    text: 'Finished the draft and stepped away for tea.',
    moodScore: 9,
    persona: 'Radiant',
    color: '#6B8F5E',
    growthScale: 3,
    createdAt: '2025-02-18T17:30:00.000Z',
    placement: { r: 0.5, theta: 2.8 },
    ageGroup: 'mature',
  },
  {
    id: 'demo-young',
    text: 'A quiet evening, feeling a little tender.',
    moodScore: 5,
    persona: 'Tender',
    color: '#B08558',
    growthScale: 2,
    createdAt: '2025-03-04T20:15:00.000Z',
    placement: { r: 0.24, theta: 4.9 },
    ageGroup: 'young',
  },
];
