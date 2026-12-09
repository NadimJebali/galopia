/**
 * Defaults for a new endurance competition's rules, from the FEI Endurance Rules as we
 * understand them. NOT YET CONFIRMED against the current edition: check before the first
 * real event, then update this file, the column defaults in schema.prisma, and docs/decisions.md.
 * Organisers can change every value per competition.
 */
export const ENDURANCE_DEFAULTS = {
  /** bpm a horse must be at or below when presented at a vet gate or the finish. */
  heartRateLimit: 64,
  /** Minutes from arrival at a vet gate to presentation to the vets. */
  presentationMinutes: 15,
  /** Compulsory rest after each vet gate, suggested for each new loop. */
  restMinutes: 40,
} as const;
