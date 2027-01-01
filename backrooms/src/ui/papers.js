// The map you draw and the notebook you write in: what is on the paper. Opening and showing them is elsewhere.
import { mapInit } from './map.js';
import { save } from '../app/save.js';
import { bookInit } from './book.js';

export const MAP = mapInit(save);

export const NOTES = bookInit(save);

export const rec = { k: 0, id: null };

export const rooms = k => k + (k === 1 ? ' room' : ' rooms');

export const known = m => (m.q ? m.q[0] : m.v);
