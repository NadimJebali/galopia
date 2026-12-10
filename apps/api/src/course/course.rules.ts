/**
 * Defaults for a new endurance competition's rules, from the FEI Endurance Rules (12th edition,
 * updated 1 January 2026). Organisers can change every value per competition, for national rides.
 * Keep in step with the column defaults in schema.prisma and docs/decisions.md.
 */
export const ENDURANCE_DEFAULTS = {
  /** bpm a horse must be at or below when presented, at every star level (816.6.1). */
  heartRateLimit: 64,
  /** Minutes from arrival at a vet gate to presentation (816.6.1). */
  presentationMinutes: 15,
  /** Minutes from crossing the finish line to presentation at the final inspection (816.6.1). */
  finalPresentationMinutes: 20,
  /** No general speed cap or time limit: each competition's schedule may set them. */
  maxSpeedKmh: null,
  timeLimitMinutes: null,
  /** Compulsory rest suggested for a new loop when its distance isn't known yet. */
  restMinutes: 40,
} as const;
