// Builds a room's mesh and path-traces its lightmap.
// The parts, in the order they start.
export * from './bake/layout.js'; // Where each bit of light is stored
export * from './bake/direct.js'; // Light straight from the lamps
export * from './bake/bounce.js'; // Light off the walls
export * from './bake/mesh.js'; // The room as triangles
export * from './bake/room.js'; // A whole room, built and lit
