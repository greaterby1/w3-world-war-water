// The centipede. It never touches a floor. It lives on ceilings and high on walls, and gets from room to room only through
// openings nobody walks through: the high gaps, and windows with no glass in them.
// Its head lays down a path along the surfaces of the building and the rest of it goes exactly where the head went,
// so however it bends it is always on a wall and never in one. Its feet are put down one at a time and stay where they are put.
// The parts, in the order they start.
export * from '../bodies/centi-shape.js'; // What the centipede is made of
export * from './centi/centi.js'; // How the centipede lives
