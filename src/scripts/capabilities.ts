export type QualityTier = 'high' | 'low';

export interface Capabilities { webgl: boolean; reducedMotion: boolean; tier: QualityTier }

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

export function detectCapabilities(): Capabilities {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = innerWidth < 768 || matchMedia('(pointer: coarse)').matches;
  return { webgl: hasWebGL(), reducedMotion, tier: small ? 'low' : 'high' };
}
