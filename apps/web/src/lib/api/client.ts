import 'server-only';
import createClient from 'openapi-fetch';
import { cookies } from 'next/headers';
import type { components, paths } from './schema';

const baseUrl = process.env.API_URL ?? 'http://localhost:3001';

/**
 * The one way the web app talks to the API: typed from the API's OpenAPI description
 * (regenerate with `pnpm api:generate` after changing an endpoint).
 */
export const api = createClient<paths>({ baseUrl });

/** The API as the visitor making this request: their session cookie goes with every call. */
export async function apiAsVisitor() {
  const cookie = (await cookies()).toString();
  return createClient<paths>({ baseUrl, headers: cookie ? { cookie } : {} });
}

export type ApiEvent = components['schemas']['Event'];
export type OrganiserEvent = components['schemas']['OrganiserEvent'];
export type EventInput = components['schemas']['EventInput'];
export type EventDetail = components['schemas']['EventDetail'];
export type Course = components['schemas']['Course'];
export type CourseInput = components['schemas']['CourseInput'];
export type Entry = components['schemas']['Entry'];
export type EntryInput = components['schemas']['EntryInput'];
export type EntryChange = components['schemas']['EntryChange'];
export type EntryProblem = components['schemas']['EntryProblem'];
export type ImportReport = components['schemas']['ImportReport'];
export type HorsePage = components['schemas']['HorsePage'];
export type RiderPage = components['schemas']['RiderPage'];
export type HorseSummary = components['schemas']['HorseSummary'];
export type HorseProfile = components['schemas']['HorseProfile'];
export type RiderSummary = components['schemas']['RiderSummary'];
export type RiderProfile = components['schemas']['RiderProfile'];
export type HistoryItem = components['schemas']['HistoryItem'];
export type OfficialInvite = components['schemas']['OfficialInvite'];
export type CompetitionOfficials = components['schemas']['CompetitionOfficials'];
export type Assignment = components['schemas']['Assignment'];
export type OfficialGate = components['schemas']['OfficialGate'];
export type Standings = components['schemas']['Standings'];
export type Standing = components['schemas']['Standing'];
export type Passage = components['schemas']['Passage'];
export type GateRecordInput = components['schemas']['GateRecordInput'];
export type GateRecordReceipt = components['schemas']['GateRecordReceipt'];
export type GateRecordView = components['schemas']['GateRecord'];
export type CorrectionInput = components['schemas']['CorrectionInput'];
export type Change = components['schemas']['Change'];
export type ClosedCompetition = components['schemas']['ClosedCompetition'];
export type JumpingClass = components['schemas']['JumpingClass'];
export type Following = components['schemas']['Following'];
export type AppNotification = components['schemas']['Notification'];
export type NotificationSettings = components['schemas']['NotificationSettings'];
export type FollowedEvent = components['schemas']['FollowedEvent'];
export type Race = components['schemas']['Race'];
export type Runner = components['schemas']['Runner'];
export type RaceCardInput = components['schemas']['RaceCardInput'];
export type RaceResultInput = components['schemas']['RaceResultInput'];
export type JumpingStanding = components['schemas']['JumpingStanding'];
export type JumpingRound = components['schemas']['JumpingRound'];
export type RoundInput = components['schemas']['RoundInput'];
export type ArenaInput = components['schemas']['ArenaInput'];
export type AdminUser = components['schemas']['AdminUser'];
export type Governorate = components['schemas']['Governorate'];
