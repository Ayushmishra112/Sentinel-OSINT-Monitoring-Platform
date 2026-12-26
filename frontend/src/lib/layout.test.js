import { detailLayout, viewportFor } from './layout';

describe('viewportFor', () => {
  it.each([
    [390, 'phone'],
    [767, 'phone'],
    [768, 'tablet'],
    [1023, 'tablet'],
    [1024, 'compact'],
    [1439, 'compact'],
    [1440, 'wide'],
  ])('%ipx is %s', (width, name) => {
    expect(viewportFor(width)).toBe(name);
  });
});

describe('detailLayout', () => {
  it('sits beside the hotspot list on wide screens and covers its own width of the globe', () => {
    expect(detailLayout(1440)).toEqual({ width: 440, right: 320, inset: 440 });
    expect(detailLayout(1920)).toEqual({ width: 440, right: 320, inset: 440 });
  });

  it('replaces the hotspot list below 1440px and only overlaps the globe by the extra width', () => {
    expect(detailLayout(1439)).toEqual({ width: 380, right: 0, inset: 60 });
    expect(detailLayout(1024)).toEqual({ width: 380, right: 0, inset: 60 });
  });

  it('is a side drawer over a full-width globe on tablets', () => {
    expect(detailLayout(834)).toEqual({ width: 380, right: 0, inset: 380 });
  });

  it('is a bottom sheet on phones, leaving the top of the globe visible', () => {
    expect(detailLayout(390)).toEqual({ sheet: true, inset: 0, coveredBottom: 0.62 });
  });
});
