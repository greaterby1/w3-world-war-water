// Plan generator. The world is a lattice of irregular quads, each recursively cut into convex rooms.
// Everything is ordinary Euclidean space: you could draw a map of it. Nobody would have built it.
// The parts, in the order they start.
export * from './gen/lattice.js'; // The lattice: blocks, districts, and which land is which
export * from './gen/chunk.js'; // One block of one floor: its rooms, with everything in them
export * from './gen/dress.js'; // From a bare room to a dressed one: what hangs, what fell, what the street gets
export * from './gen/measure.js'; // Floors, ceilings and edges of a room
export * from './gen/looks.js'; // Colours and materials of each district
export * from './gen/camp.js'; // The camp
export * from './gen/partitions.js'; // Dividers, shelving and cubicles
export * from './gen/fittings.js'; // Lamps, switches, wiring and power
export * from './gen/furnish.js'; // Furniture
export * from './gen/world.js'; // The world: rooms made when asked for, and what has been changed in them
export { S } from '../core/size.js';
export { T } from '../core/size.js';
export { LV } from '../core/size.js';
