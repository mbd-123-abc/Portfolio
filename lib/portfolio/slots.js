// Pixel rectangles of each slot in the 1536 x 1024 DailyGrind.png artwork.
// Rect shape: { x, y, w, h } (editorialPhoto also has `rotate` in degrees).

export const ART_WIDTH = 1536;
export const ART_HEIGHT = 1024;

export const SLOTS = {
  // Static text areas (not from the pipeline).
  breakingNews: { x: 200, y: 338, w: 472, h: 222 },
  // Spans the 9 ruled lines right of the polaroid (rules at y 625.5..826.5, spacing 25.125,
  // x 1067..1390). The top sits one spacing above the first rule so line 1 rests on it.
  editorial: { x: 1070, y: 600.4, w: 318, h: 226.1 },
  // Pink photo square of the Author's Editorial polaroid, measured from pixels
  // (190.1 x 190.1 at centre 926.0, 714.8, tilt -2.8deg), inset 2% per side.
  // `rotate` is the tilt in degrees (negative = counter-clockwise) about the rect center.
  editorialPhoto: { x: 834.7, y: 623.5, w: 182.5, h: 182.5, rotate: -2.8 },
  fresh: [
    {
      image: { x: 160, y: 664, w: 143, h: 104 },
      text: { x: 158, y: 775, w: 147, h: 72 },
      read: { x: 156, y: 850, w: 82, h: 30 },
    },
    {
      image: { x: 355, y: 670, w: 146, h: 100 },
      text: { x: 353, y: 778, w: 150, h: 70 },
      read: { x: 352, y: 854, w: 82, h: 26 },
    },
    {
      image: { x: 555, y: 668, w: 143, h: 102 },
      text: { x: 553, y: 778, w: 147, h: 70 },
      read: { x: 552, y: 856, w: 82, h: 26 },
    },
  ],
  works: [
    {
      image: { x: 840, y: 228, w: 133, h: 114 },
      text: { x: 838, y: 350, w: 140, h: 88 },
      label: { x: 837, y: 445, w: 110, h: 35 },
    },
    {
      image: { x: 1037, y: 233, w: 130, h: 112 },
      text: { x: 1032, y: 355, w: 143, h: 88 },
      label: { x: 1031, y: 453, w: 113, h: 35 },
    },
    {
      image: { x: 1230, y: 230, w: 135, h: 115 },
      text: { x: 1224, y: 352, w: 150, h: 88 },
      label: { x: 1225, y: 450, w: 113, h: 36 },
    },
  ],
};

/** Convert a pixel rect to percentages of the artwork. */
export function toPercent(rect, artW = ART_WIDTH, artH = ART_HEIGHT) {
  return {
    left: (rect.x / artW) * 100,
    top: (rect.y / artH) * 100,
    width: (rect.w / artW) * 100,
    height: (rect.h / artH) * 100,
  };
}

/** Convert percentages of the artwork back to a pixel rect. */
export function fromPercent(p, artW = ART_WIDTH, artH = ART_HEIGHT) {
  return {
    x: (p.left / 100) * artW,
    y: (p.top / 100) * artH,
    w: (p.width / 100) * artW,
    h: (p.height / 100) * artH,
  };
}
