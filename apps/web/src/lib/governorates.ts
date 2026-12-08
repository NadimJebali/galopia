import type { components } from './api/schema';

type Governorate = components['schemas']['Governorate'];

/** Tunisia's 24 governorates, as stored on events; names are in messages under "governorates". */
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

// The API's list (the Governorate schema) and this one must hold the same codes.
type Missing = Exclude<Governorate, (typeof GOVERNORATES)[number]>;
type Extra = Exclude<(typeof GOVERNORATES)[number], Governorate>;
const sameCodes: [Missing, Extra] extends [never, never] ? true : never = true;
void sameCodes;
