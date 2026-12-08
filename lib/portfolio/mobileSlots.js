// Pixel rectangles of each slot in the 365 x 675 DailyGrindMobile.png artwork.
// Same shape as SLOTS in slots.js. Photo rects are inset 2% per side and carry
// `rotate` (degrees, negative = counter-clockwise) about the rect centre.

export const MOBILE_ART_WIDTH = 365;
export const MOBILE_ART_HEIGHT = 675;

// Distance between ruled lines, in artwork pixels.
export const MOBILE_RULE_SPACING = { breakingNews: 11.7, editorial: 11};

export const MOBILE_SLOTS = {
  // Tilted polaroid photo of Breaking News (centre 121.7, 207.1, 129.9 x 94.1, -2.1deg).
  breakingNewsPhoto: { x: 59.4, y: 162.0, w: 124.7, h: 90.3, rotate: -2.1 },
  // 6 ruled lines (y 177..235.5); top sits one spacing above the first rule.
  breakingNews: { x: 192, y: 160, w: 125, h: 100},
  // Tilted polaroid photo of the Author's Editorial (centre 99.6, 623.8, 89.8 x 64.5, -3.3deg).
  editorialPhoto: { x: 56.5, y: 593.9, w: 86.2, h: 61.9, rotate: -3.3 },
  // 6 ruled lines (y 598..650).
  editorial: { x: 155, y: 588, w: 160, h: 75 },
  fresh: [
    {
      image: { x: 54.9, y: 309.6, w: 66.2, h: 51.8 },
      text: { x: 54.5, y: 366, w: 66, h: 27 },
      read: { x: 53, y: 398.5, w: 40, h: 18 },
    },
    {
      image: { x: 146.9, y: 309.6, w: 67.2, h: 51.8 },
      text: { x: 146.5, y: 366, w: 68, h: 27 },
      read: { x: 146, y: 398.5, w: 40, h: 18 },
    },
    {
      image: { x: 239.9, y: 309.6, w: 67.2, h: 50.9 },
      text: { x: 239.5, y: 366, w: 68, h: 27 },
      read: { x: 239, y: 398.5, w: 40, h: 18 },
    },
  ],
  works: [
    {
      image: { x: 58, y: 474.5, w: 55.8, h: 37.5 },
      text: { x: 58, y: 542, w: 54, h: 19 },
      label: { x: 53.8, y: 535, w: 55.5, h: 15.5 },
    },
    {
      image: { x: 148, y: 475.5, w: 54, h: 37.5 },
      text: { x: 148, y: 542, w: 54, h: 19 },
      label: { x: 143.3, y: 535, w: 53.5, h: 15.5 },
    },
    {
      image: { x: 235, y: 477, w: 54, h: 36.8 },
      text: { x: 235, y: 542, w: 54, h: 19 },
      label: { x: 230.5, y: 536, w: 53.3, h: 15 },
    },
  ],
};
