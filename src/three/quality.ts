import type { QualityTier } from './types';

export interface Quality { maxDpr: number; constellationPoints: number; bloom: boolean }

export const QUALITY: Record<QualityTier, Quality> = {
  high: { maxDpr: 1.75, constellationPoints: 1800, bloom: true },
  low: { maxDpr: 1.25, constellationPoints: 800, bloom: false },
};
