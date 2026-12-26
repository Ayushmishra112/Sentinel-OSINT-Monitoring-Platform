import { detailLayout } from './layout';

describe('detailLayout', () => {
  it('sits beside the hotspot list on wide screens and covers its own width of the globe', () => {
    expect(detailLayout(1440)).toEqual({ width: 440, right: 320, inset: 440 });
    expect(detailLayout(1920)).toEqual({ width: 440, right: 320, inset: 440 });
  });

  it('replaces the hotspot list below 1440px and only overlaps the globe by the extra width', () => {
    expect(detailLayout(1439)).toEqual({ width: 380, right: 0, inset: 60 });
    expect(detailLayout(1024)).toEqual({ width: 380, right: 0, inset: 60 });
  });
});
