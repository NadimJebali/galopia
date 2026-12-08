import { z } from 'zod';

/** Tunisia's 24 governorates, as stored on events; the web app translates their names. */
export const GOVERNORATES = [
  'ariana',
  'beja',
  'ben-arous',
  'bizerte',
  'gabes',
  'gafsa',
  'jendouba',
  'kairouan',
  'kasserine',
  'kebili',
  'kef',
  'mahdia',
  'manouba',
  'medenine',
  'monastir',
  'nabeul',
  'sfax',
  'sidi-bouzid',
  'siliana',
  'sousse',
  'tataouine',
  'tozeur',
  'tunis',
  'zaghouan',
] as const;

export const Governorate = z.enum(GOVERNORATES).meta({ id: 'Governorate' });
