// How much there is of each kind of place, and how big they are.

// How much there is of each kind of place. w: how often one is picked. size: how far across, against the rest. start: the two that are always there, at the door.
// land: blocks (36 m) from the middle of one country to the next. tools/map.html moves these about and shows what comes of it
export const TUNE = {
  land: 4,
  w: {
    office: 24,
    warren: 13,
    home: 11,
    hood: 5,
    shaft: 6.8,
    blank: 11,
    classic: 18,
    archive: 10,
    hotel: 11,
    market: 12,
  },
  size: { market: 1.4 },
  start: { office: 1, classic: 1 },
  bare: false,
  rock: 0.25,
  basement: { w: 36, size: 1.6 },
  wells: 1,
  pits: 1,
  halves: 0,
  ramps: 1,
  blend: 1,
};
