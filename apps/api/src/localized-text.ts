import { z } from 'zod';

/** Text a visitor reads in their language. */
export const LocalizedText = z
  .object({ en: z.string(), fr: z.string(), ar: z.string() })
  .meta({ id: 'LocalizedText' });
