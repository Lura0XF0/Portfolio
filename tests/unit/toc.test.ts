import { describe, expect, it } from 'vitest';
import { tocCurrent, tocFill } from '../../src/scripts/toc';

describe('sommaire', () => {
  it('la ligne passe par chaque titre quand sa section est au repos', () => {
    expect(tocFill(0)).toBe(0);
    expect(tocFill(1)).toBe(0);
    expect(tocFill(3)).toBe(0.5);
    expect(tocFill(5)).toBe(1);
    expect(tocFill(6)).toBe(1);
  });
  it('met en avant la catégorie en cours', () => {
    expect(tocCurrent(0)).toBe(-1);
    expect(tocCurrent(1)).toBe(0);
    expect(tocCurrent(2.5)).toBe(1);
    expect(tocCurrent(2.95)).toBe(2);
    expect(tocCurrent(6)).toBe(4);
  });
});
