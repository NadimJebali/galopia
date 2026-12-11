import { z } from 'zod';
import { MARGINS, RACE_OUTCOMES } from '../racing/racing.schemas.js';
import { Discipline } from '../events/events.schemas.js';
import { Governorate } from '../events/governorates.js';
import { LocalizedText } from '../localized-text.js';
import { OutReason } from '../timing/timing.schemas.js';

const Breed = z.enum([
  'PUREBRED_ARABIAN',
  'ANGLO_ARAB',
  'ARAB_BARB',
  'BARB',
  'SELLE_FRANCAIS',
  'KWPN',
]);
const Sex = z.enum(['MARE', 'GELDING', 'STALLION']);
const Colour = z.enum(['GREY', 'BAY', 'DARK_BAY', 'CHESTNUT', 'BLACK']);

/** Age bands of the horses list, in years (a horse ages on 1 January). */
export const AGE_BANDS = { '4-7': [4, 7], '8-11': [8, 11], '12-plus': [12, 99] } as const;

/** A page of a long list: where it starts, how long it is, and the language its names sort in. */
const Paging = {
  /** The names' language, for their order: names sort as they read in it. */
  lang: z.enum(['en', 'fr', 'ar']).optional(),
  /** How many come before this page (the previous page's `next`). */
  offset: z.coerce.number().int().min(0).optional(),
  /** How many on the page: 30 unless asked, at most 100. */
  limit: z.coerce.number().int().min(1).max(100).optional(),
};

/** A page of a list, with how many there are in all and where the next page starts. */
const pageOf = <T extends z.ZodType>(item: T, id: string) =>
  z
    .object({
      items: z.array(item),
      total: z.number().int(),
      /** The next page's offset; null on the last page. */
      next: z.number().int().nullable(),
    })
    .meta({ id });

export const HorsesQuery = z.object({
  ...Paging,
  /** Part of the name, in Latin letters (case and accents ignored) or Arabic. */
  q: z.string().trim().max(100).optional(),
  discipline: Discipline.optional(),
  age: z.enum(Object.keys(AGE_BANDS) as [keyof typeof AGE_BANDS]).optional(),
  governorate: Governorate.optional(),
});
export type HorsesQuery = z.infer<typeof HorsesQuery>;

const Named = z.object({ id: z.uuid(), name: LocalizedText });

export const HorseSummary = z
  .object({
    id: z.uuid(),
    name: LocalizedText,
    discipline: Discipline.nullable(),
    breed: Breed.nullable(),
    sex: Sex.nullable(),
    colour: Colour.nullable(),
    bornYear: z.number().int().nullable(),
    age: z.number().int().nullable(),
    governorate: z.string().nullable(),
    /** Who rode it in its latest entry. */
    rider: Named.nullable(),
    club: LocalizedText.nullable(),
    /** How many competitions it has been entered in on Galopia. */
    entries: z.number().int(),
    isSample: z.boolean(),
  })
  .meta({ id: 'HorseSummary' });
export type HorseSummary = z.infer<typeof HorseSummary>;
export const HorsePage = pageOf(HorseSummary, 'HorsePage');

/** One competition a horse or rider was entered in, with its result once final. */
export const HistoryItem = z
  .object({
    entryId: z.uuid(),
    event: z.object({ slug: z.string(), name: LocalizedText, isSample: z.boolean() }),
    competition: z.object({
      id: z.uuid(),
      discipline: Discipline,
      class: z.string(),
      distanceKm: z.number().nullable(),
      startsAt: z.iso.datetime(),
    }),
    rider: Named,
    horse: Named,
    bib: z.number().int().nullable(),
    status: z.enum(['ENTERED', 'WITHDRAWN']),
    /** The final result, once the competition is closed; null before, or if it didn't start. */
    result: z
      .object({
        position: z.int().nullable(),
        outcome: z.enum(['FINISHED', 'OUT']),
        reason: OutReason.nullable(),
        distanceKm: z.number(),
        rideTimeMs: z.int().nullable(),
        averageSpeedKmh: z.number().nullable(),
      })
      .nullable(),
    /** A show-jumping class's final placing, once it is closed. */
    jumping: z
      .object({
        position: z.int().nullable(),
        outcome: z.enum(['COMPLETED', 'ELIMINATED', 'RETIRED', 'WITHDRAWN']),
        penalties: z.int().nullable(),
        /** In seconds, of the round that placed the pair. */
        time: z.number().nullable(),
        jumpOff: z.boolean(),
      })
      .nullable(),
    /** A race's result, once it is closed. */
    race: z
      .object({
        position: z.int().nullable(),
        outcome: z.enum(RACE_OUTCOMES),
        margin: z.enum(MARGINS).nullable(),
        lengths: z.number().nullable(),
        /** In seconds; the winner's, at least. */
        time: z.number().nullable(),
      })
      .nullable(),
  })
  .meta({ id: 'HistoryItem' });
export type HistoryItem = z.infer<typeof HistoryItem>;

export const HorseProfile = HorseSummary.extend({
  owner: LocalizedText.nullable(),
  feiId: z.string().nullable(),
  passport: z.string().nullable(),
  /** Most recent first. */
  history: z.array(HistoryItem),
}).meta({ id: 'HorseProfile' });
export type HorseProfile = z.infer<typeof HorseProfile>;

export const Club = z.object({ id: z.uuid(), name: LocalizedText }).meta({ id: 'Club' });
export const ClubList = z.array(Club);

export const RidersQuery = z.object({
  ...Paging,
  /** Part of the name, in Latin letters (case and accents ignored) or Arabic. */
  q: z.string().trim().max(100).optional(),
  club: z.uuid().optional(),
});
export type RidersQuery = z.infer<typeof RidersQuery>;

export const RiderSummary = z
  .object({
    id: z.uuid(),
    name: LocalizedText,
    club: Club.nullable(),
    governorate: z.string().nullable(),
    /** The disciplines of the competitions they were entered in. */
    disciplines: z.array(Discipline),
    entries: z.number().int(),
    isSample: z.boolean(),
  })
  .meta({ id: 'RiderSummary' });
export type RiderSummary = z.infer<typeof RiderSummary>;
export const RiderPage = pageOf(RiderSummary, 'RiderPage');

export const RiderProfile = RiderSummary.extend({
  licence: z.string().nullable(),
  feiId: z.string().nullable(),
  bornYear: z.number().int().nullable(),
  /** The horses they were entered with, most recently ridden first. */
  horses: z.array(
    z.object({
      id: z.uuid(),
      name: LocalizedText,
      breed: Breed.nullable(),
      age: z.number().int().nullable(),
    }),
  ),
  /** Most recent first. */
  history: z.array(HistoryItem),
}).meta({ id: 'RiderProfile' });
export type RiderProfile = z.infer<typeof RiderProfile>;
