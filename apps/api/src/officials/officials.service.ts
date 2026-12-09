import type { LocalizedText, Prisma } from '@galopia/db';
import { Injectable, NotFoundException } from '@nestjs/common';
import { WEB_URL } from '../auth/auth.js';
import { withoutRole, withRole } from '../auth/roles.js';
import { toCourse, withCourse } from '../course/course.js';
import { conflict } from '../database/conflict.js';
import { DatabaseService } from '../database/database.service.js';
import { toEntry, withEntries } from '../entries/entries.js';
import { SmsService } from '../sms/sms.service.js';
import type {
  Assignment,
  CompetitionOfficials,
  Official,
  OfficialGate,
  OfficialInvite,
} from './officials.schemas.js';

const withUser = { user: { select: { name: true } } } satisfies Prisma.OfficialAssignmentInclude;
const withPlace = {
  gate: true,
  competition: { include: { event: { select: { slug: true, name: true } } } },
} satisfies Prisma.OfficialAssignmentInclude;
type Place = Prisma.OfficialAssignmentGetPayload<{ include: typeof withPlace }>;

const toOfficial = (
  a: Prisma.OfficialAssignmentGetPayload<{ include: typeof withUser }>,
): Official => ({
  id: a.id,
  phoneNumber: a.phoneNumber,
  name: a.status === 'ACCEPTED' ? (a.user?.name ?? null) : null,
  status: a.status,
});

function toPlace({ gate, competition }: Place) {
  return {
    event: { slug: competition.event.slug, name: competition.event.name as LocalizedText },
    competition: {
      id: competition.id,
      class: competition.class,
      distanceKm: competition.distanceKm,
      startsAt: competition.startsAt.toISOString(),
    },
    gate: { id: gate.id, kind: gate.kind, distanceKm: gate.distanceKm },
  };
}

const toAssignment = (a: Place): Assignment => ({ id: a.id, status: a.status, ...toPlace(a) });

/** An official's way into a gate: their accepted assignment to it. */
const assignedTo = (userId: string, competitionId: string, gateId: string) =>
  ({
    userId,
    competitionId,
    gateId,
    status: 'ACCEPTED',
  }) satisfies Prisma.OfficialAssignmentWhereInput;

const GATE_NAMES = { CHECKPOINT: 'the checkpoint', VET_GATE: 'the vet gate', FINISH: 'the finish' };

/**
 * Officials staff a competition's gates. The organiser invites them by phone number; whoever
 * signs in with that number accepts, and the accepted assignment is their only way in.
 */
@Injectable()
export class OfficialsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly sms: SmsService,
  ) {}

  /** The competition, if it belongs to one of this organiser's events (404 otherwise). */
  private async competition(organiserId: string, eventId: string, competitionId: string) {
    const competition = await this.db.client.competition.findFirst({
      where: { id: competitionId, eventId, event: { organiserId } },
      include: {
        ...withCourse,
        event: { select: { name: true } },
        officials: { include: withUser, orderBy: { invitedAt: 'asc' } },
      },
    });
    if (!competition) throw new NotFoundException('No such competition among your events');
    return competition;
  }

  async list(organiserId: string, eventId: string, competitionId: string) {
    const competition = await this.competition(organiserId, eventId, competitionId);
    return {
      gates: toCourse(competition).gates.map((gate) => {
        const officials = competition.officials.filter((o) => o.gateId === gate.id).map(toOfficial);
        return { ...gate, covered: officials.some((o) => o.status === 'ACCEPTED'), officials };
      }),
    } satisfies CompetitionOfficials;
  }

  /** Invites a number to a gate and texts it the way in. One invitation per number and competition. */
  async invite(
    organiserId: string,
    eventId: string,
    competitionId: string,
    { phoneNumber, gateId }: OfficialInvite,
  ): Promise<Official> {
    const competition = await this.competition(organiserId, eventId, competitionId);
    const gate = competition.gates.find((g) => g.id === gateId);
    if (!gate) throw new NotFoundException('No such gate in this competition');
    const assignment = await this.db.client.officialAssignment
      .create({ data: { competitionId, gateId, phoneNumber }, include: withUser })
      .catch((error: unknown) => {
        throw conflict(error, 'This number is already invited to this competition');
      });
    const event = (competition.event.name as LocalizedText).en;
    await this.sms.send(
      phoneNumber,
      `Galopia: ${event} invites you to officiate at ${GATE_NAMES[gate.kind]} (${gate.distanceKm} km, ${competition.class}). Sign in with this number to accept: ${WEB_URL}/officials`,
    );
    return toOfficial(assignment);
  }

  /** Removes an official; with their last assignment they stop being an official. */
  async remove(organiserId: string, eventId: string, competitionId: string, id: string) {
    await this.competition(organiserId, eventId, competitionId);
    await this.db.client.$transaction(async (tx) => {
      const assignment = await tx.officialAssignment.findFirst({ where: { id, competitionId } });
      if (!assignment) throw new NotFoundException('No such official in this competition');
      await tx.officialAssignment.delete({ where: { id } });
      if (!assignment.userId) return;
      const remaining = await tx.officialAssignment.count({ where: { userId: assignment.userId } });
      if (remaining > 0) return;
      const user = await tx.user.findUniqueOrThrow({ where: { id: assignment.userId } });
      await tx.user.update({
        where: { id: user.id },
        data: { role: withoutRole(user.role, 'official') },
      });
    });
  }

  /** What the signed-in user can accept or has accepted, soonest competition first. */
  async mine(userId: string): Promise<Assignment[]> {
    const assignments = await this.db.client.officialAssignment.findMany({
      where: await this.yours(userId),
      include: withPlace,
      orderBy: { competition: { startsAt: 'asc' } },
    });
    return assignments.map(toAssignment);
  }

  /** Accepts an invitation to the user's verified number. Accepting again changes nothing. */
  async accept(userId: string, id: string): Promise<Assignment> {
    return this.db.client.$transaction(async (tx) => {
      const found = await tx.officialAssignment.findFirst({
        where: { id, ...(await this.yours(userId)) },
      });
      if (!found) throw new NotFoundException('No such invitation for your number');
      const assignment = await tx.officialAssignment.update({
        where: { id },
        data: { status: 'ACCEPTED', userId, acceptedAt: found.acceptedAt ?? new Date() },
        include: withPlace,
      });
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      await tx.user.update({
        where: { id: userId },
        data: { role: withRole(user.role, 'official') },
      });
      return toAssignment(assignment);
    });
  }

  /**
   * The gate an official records at, with the competition's entries. Only an accepted
   * assignment to this competition and gate opens it (404 otherwise).
   */
  async gate(userId: string, competitionId: string, gateId: string): Promise<OfficialGate> {
    const assignment = await this.db.client.officialAssignment.findFirst({
      where: assignedTo(userId, competitionId, gateId),
      include: {
        gate: true,
        competition: { include: { event: { select: { slug: true, name: true } }, ...withEntries } },
      },
    });
    if (!assignment) throw new NotFoundException('You are not assigned to this gate');
    return { ...toPlace(assignment), entries: assignment.competition.entries.map(toEntry) };
  }

  /** The gate this user may record at, through their accepted assignment (404 otherwise). */
  async assignedGate(userId: string, competitionId: string, gateId: string) {
    const assignment = await this.db.client.officialAssignment.findFirst({
      where: assignedTo(userId, competitionId, gateId),
      include: { gate: true },
    });
    if (!assignment) throw new NotFoundException('You are not assigned to this gate');
    return assignment.gate;
  }

  /** The user's assignments, and invitations to their verified number. */
  private async yours(userId: string): Promise<Prisma.OfficialAssignmentWhereInput> {
    const user = await this.db.client.user.findUniqueOrThrow({ where: { id: userId } });
    const invited =
      user.phoneNumber && user.phoneNumberVerified
        ? [{ status: 'INVITED' as const, phoneNumber: user.phoneNumber }]
        : [];
    return { OR: [{ userId }, ...invited] };
  }
}
