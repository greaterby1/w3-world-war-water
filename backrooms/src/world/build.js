// From the floor plan to rooms somebody can stand in. The plan is a drawing: polygons, and which stretches of their sides are open.
// A room is convex, has walls with a thickness, and knows by name what is on the other side of every opening.
// One floor of one square of the board at a time, and the answer never depends on what was asked first.
// The parts, in the order they start.
export * from './build/outline.js'; // Tidy outlines from the plan
export * from './build/floors.js'; // One storey: its rooms and the ways between them
export * from './build/districts.js'; // Which place a room belongs to, and how high it is
export * from './build/flights.js'; // Stairs between storeys, and the holes they need
export * from './build/rooms.js'; // One finished room
export * from './build/stairs.js'; // Treads, rails and ladders
