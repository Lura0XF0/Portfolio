import type { QualityTier } from './types';

/** `servers`: how many servers the server room shows (the hero one included). */
export interface Quality { maxDpr: number; bloom: boolean; servers: number }

export const QUALITY: Record<QualityTier, Quality> = {
  high: { maxDpr: 1.75, bloom: true, servers: 12 },
  low: { maxDpr: 1.25, bloom: false, servers: 6 },
};
