// The floor plan as a slice. A flat cut through a five-dimensional grid of cubes comes out as two kinds of leaning tile that fit without a gap, face ten ways, and never repeat
// (de Bruijn found this out in 1981). So there is no grid to notice, and no square to be inside of. What a place is comes from another slice, through a field one dimension deeper than the floor:
// going up a storey moves the cut, so the floor above is nearly the same country, and further up it is somewhere else.
// The parts, in the order they start.
export * from './fold/slice.js'; // Cutting a flat plan out of five dimensions
export * from './fold/fields.js'; // Which land each tile belongs to
export * from './fold/land.js'; // Ramps, wells and the kind of each place
export * from './fold/malls.js'; // Where malls stand
export * from './fold/draft.js'; // Walls and rooms of one tile
export * from './fold/pits.js'; // Pits and holes
export * from './fold/rooms.js'; // Joining tiles into rooms, and sweeping up scraps
export * from './fold/plot.js'; // The finished plan
export * from './fold/refold.js'; // Forgetting the plans already drawn
