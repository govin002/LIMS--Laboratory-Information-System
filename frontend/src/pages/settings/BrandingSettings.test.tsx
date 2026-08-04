import { describe, it, expect } from 'vitest';
import { isRecommendedSize, RECOMMENDED_DIMS } from './BrandingSettings';

describe('isRecommendedSize', () => {
  it('accepts exact recommended dimensions', () => {
    expect(isRecommendedSize({ width: 750, height: 100 }, RECOMMENDED_DIMS.letterhead)).toBe(true);
    expect(isRecommendedSize({ width: 300, height: 300 }, RECOMMENDED_DIMS.logo)).toBe(true);
  });

  it('accepts larger images that keep the recommended aspect ratio', () => {
    expect(isRecommendedSize({ width: 1500, height: 200 }, RECOMMENDED_DIMS.letterhead)).toBe(true);
    expect(isRecommendedSize({ width: 500, height: 500 }, RECOMMENDED_DIMS.logo)).toBe(true);
  });

  it('warns when the aspect ratio deviates from recommended (e.g. square letterhead)', () => {
    expect(isRecommendedSize({ width: 750, height: 750 }, RECOMMENDED_DIMS.letterhead)).toBe(false);
    expect(isRecommendedSize({ width: 100, height: 750 }, RECOMMENDED_DIMS.letterhead)).toBe(false);
  });

  it('warns when the image is significantly smaller than recommended', () => {
    expect(isRecommendedSize({ width: 500, height: 50 }, RECOMMENDED_DIMS.letterhead)).toBe(false);
    expect(isRecommendedSize({ width: 100, height: 100 }, RECOMMENDED_DIMS.logo)).toBe(false);
  });
});
