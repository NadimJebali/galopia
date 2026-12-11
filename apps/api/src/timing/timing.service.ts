import type { Gate, LocalizedText, Prisma } from '@galopia/db';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { logChanges, type ChangeInput } from '../changes/changes.js';
import { conflict } from '../database/conflict.js';
import { jumpingResults, readJumpingClass } from '../jumping/jumping.js';
import { DatabaseService } from '../database/database.service.js';
import { OfficialsService } from '../officials/officials.service.js';
import { LiveStandings } from './live-standings.js';
import { readStandings, standingsOf, withTiming } from './standings.js';
import type {
  ClosedCompetition,
  CompetitionState,
  CorrectionInput,
  GateRecordView,
  GateRecordBatch,
  GateRecordInput,
  GateRecordReceipt,
  RecordProblem,
  Standings,
} from './timing.schemas.js';

/** What each kind of gate records: checkpoints only note who passed, the finish has no departure. */
const KINDS_AT: Record<Gate['kind'], GateRecordInput['kind'][]> = {
  CHECKPOINT: ['ARRIVAL'],
  VET_GATE: ['ARRIVAL', 'PRESENTATION', 'HEART_RATE', 'RESULT', 'REINSPECTION', 'DEPARTURE'],
  FINISH: ['ARRIVAL', 'PRESENTATION', 'HEART_RATE', 'RESULT'],
};

/** The vets' verdicts: the result of a presentation, and of a re-inspection. */
const verdict = (r: Pick<GateRecordInput, 'kind'>) =>
  r.kind === 'RESULT' || r.kind === 'REINSPECTION';

/** The fields a record keeps for its kind; anything else sent with it is dropped. */
function columns(r: GateRecordInput) {
  const counts = !r.void;
  return {
    kind: r.kind,
    officialTime: new Date(r.officialTime),
    deviceTime: new Date(r.deviceTime),
    clockOffsetMs: r.clockOffsetMs,
    handTyped: r.handTyped,
    heartRate: counts && r.kind === 'HEART_RATE' ? (r.heartRate ?? null) : null,
    result: counts && verdict(r) ? (r.result ?? null) : null,
    reason: counts && verdict(r) && r.result === 'OUT' ? (r.reason ?? null) : null,
    supersedesId: r.supersedes ?? null,
    void: r.void ?? false,
    note: r.note || null,
  };
}

/** Records that count: neither corrected since nor void. */
export const counting = {
  void: false,
  supersededBy: { is: null },
} satisfies Prisma.GateRecordWhereInput;

/** What a gate record says, as the change history shows it. */
export const recordValues = (r: {
  kind: string;
  entryId: string;
  gateId: string;
  officialTime: Date;
  handTyped: boolean;
  heartRate: number | null;
  result: string | null;
  reason: string | null;
  void: boolean;
  note: string | null;
}) => ({
  kind: r.kind,
  entryId: r.entryId,
  gateId: r.gateId,
  officialTime: r.officialTime,
  handTyped: r.handTyped,
  heartRate: r.heartRate,
  result: r.result,
  reason: r.reason,
  void: r.void,
  note: r.note,
});

/**
 * What makes two records the same, to tell a record sent again from another one reusing its id.
 * The device time and offset may differ between sends; what was recorded may not.
 */
const fingerprint = (
  gateId: string,
  entryId: string,
  r: Pick<
    ReturnType<typeof columns>,
    'kind' | 'officialTime' | 'heartRate' | 'result' | 'reason' | 'supersedesId' | 'void'
  >,
) =>
  JSON.stringify([
    gateId,
    entryId,
    r.kind,
    r.officialTime.getTime(),
    r.heartRate,
    r.result,
    r.reason,
    r.supersedesId,
    r.void,
  ]);

@Injectable()
export class TimingService {
  constructor(
    private readonly db: DatabaseService,
    private readonly officials: OfficialsService,
    private readonly live: LiveStandings,
  ) {}

  /**
   * Stores what an official recorded at their gate. Each record is stored, acknowledged as
   * already stored, or rejected with the problem; the others in the batch are unaffected.
   */
  async record(
    userId: string,
    competitionId: string,
    gateId: string,
    { records }: GateRecordBatch,
  ): Promise<GateRecordReceipt> {
    const gate = await this.officials.assignedGate(userId, competitionId, gateId);
    const { status, eventId } = await this.db.client.competition.findUniqueOrThrow({
      where: { id: competitionId },
      select: { status: true, eventId: true },
    });
    if (status !== 'LIVE') {
      throw new ConflictException('The competition isn’t live: timing opens when it starts');
    }
    const ids = records.map((r) => r.id);
    const corrected = records.flatMap((r) => (r.supersedes ? [r.supersedes] : []));
    const [entries, stored, presented, targets] = await Promise.all([
      this.db.client.entry.findMany({
        where: { competitionId, id: { in: records.map((r) => r.entryId) } },
        select: { id: true, status: true },
      }),
      this.db.client.gateRecord.findMany({ where: { id: { in: ids } } }),
      this.db.client.gateRecord.groupBy({
        by: ['entryId'],
        where: {
          gateId,
          kind: 'PRESENTATION',
          entryId: { in: records.map((r) => r.entryId) },
          ...counting,
        },
        _count: true,
      }),
      // Officials correct only their own records, at their own gate.
      this.db.client.gateRecord.findMany({
        where: { id: { in: corrected }, gateId, recordedById: userId },
        include: { supersededBy: { select: { id: true } } },
      }),
    ]);
    const statusOf = new Map(entries.map((e) => [e.id, e.status]));
    // FEI: one presentation again at a vet gate, none at the final inspection.
    const presentations = new Map(presented.map((p) => [p.entryId, p._count]));
    const maxPresentations = gate.kind === 'FINISH' ? 1 : 2;
    // Records already stored, then those earlier in this batch, by id.
    const seen = new Map(stored.map((r) => [r.id, fingerprint(r.gateId, r.entryId, r)]));
    // Records that can be corrected, and those already corrected, as the batch goes.
    const correctable = new Map(targets.map((t) => [t.id, recordValues(t)] as const));
    const superseded = new Set(targets.flatMap((t) => (t.supersededBy ? [t.id] : [])));

    const problem = (r: GateRecordInput): RecordProblem | undefined => {
      const status = statusOf.get(r.entryId);
      if (!status) return 'entryUnknown';
      if (status === 'WITHDRAWN') return 'entryWithdrawn';
      if (!KINDS_AT[gate.kind].includes(r.kind)) return 'kindNotAtGate';
      if (r.supersedes) {
        const target = correctable.get(r.supersedes);
        if (!target) return 'supersededUnknown';
        if (target.entryId !== r.entryId || target.kind !== r.kind) return 'correctionMismatch';
        if (superseded.has(r.supersedes)) return 'alreadySuperseded';
      } else if (r.void) return 'voidOnlyCorrections';
      if (r.void) return undefined;
      if (r.kind === 'HEART_RATE' && r.heartRate === undefined) return 'heartRateMissing';
      if (verdict(r) && !r.result) return 'resultMissing';
      if (verdict(r) && r.result === 'OUT' && !r.reason) return 'reasonMissing';
      // A correction replaces a presentation: it adds none.
      if (
        r.kind === 'PRESENTATION' &&
        !r.supersedes &&
        (presentations.get(r.entryId) ?? 0) >= maxPresentations
      ) {
        return 'presentationLimit';
      }
      return undefined;
    };

    const toStore: GateRecordInput[] = [];
    const changes: ChangeInput[] = [];
    const results = records.map((r): GateRecordReceipt['results'][number] => {
      const print = fingerprint(gateId, r.entryId, columns(r));
      const earlier = seen.get(r.id);
      if (earlier)
        return earlier === print
          ? { id: r.id, status: 'duplicate' }
          : { id: r.id, status: 'rejected', problem: 'idTaken' };
      const found = problem(r);
      if (found) return { id: r.id, status: 'rejected', problem: found };
      toStore.push(r);
      seen.set(r.id, print);
      const values = recordValues({ ...columns(r), entryId: r.entryId, gateId });
      correctable.set(r.id, values);
      if (r.supersedes) {
        superseded.add(r.supersedes);
        changes.push({
          eventId,
          actorId: userId,
          subject: 'GATE_RECORD',
          subjectId: r.id,
          action: 'CORRECTED',
          before: correctable.get(r.supersedes),
          after: values,
        });
      } else if (r.kind === 'PRESENTATION') {
        presentations.set(r.entryId, (presentations.get(r.entryId) ?? 0) + 1);
      }
      return { id: r.id, status: 'stored' };
    });

    if (toStore.length) {
      await this.db.client.$transaction(async (tx) => {
        const { count } = await tx.gateRecord.createMany({
          data: toStore.map((r) => ({
            id: r.id,
            competitionId,
            gateId,
            entryId: r.entryId,
            recordedById: userId,
            ...columns(r),
          })),
          skipDuplicates: true, // the same batch sent twice at once
        });
        // Logged once, by whichever of the two sends stored the records.
        if (count) await logChanges(tx, changes);
      });
      this.live.changed(competitionId);
    }
    return { results, serverTime: new Date().toISOString() };
  }

  /** An endurance competition's standings, from every record so far. Public. */
  async standings(competitionId: string): Promise<Standings> {
    const found = await readStandings(this.db, competitionId);
    if (!found) throw new NotFoundException('No such endurance competition');
    return found.standings;
  }

  /** Starts an organiser's competition: it shows as live, and its officials can record. */
  async start(organiserId: string, eventId: string, competitionId: string) {
    const competition = await this.organisers(organiserId, eventId, competitionId);
    if (competition.discipline === 'ENDURANCE' && competition._count.gates === 0) {
      throw new BadRequestException('Set the course before starting the competition');
    }
    const state = await this.db.client.$transaction(async (tx) => {
      const { count } = await tx.competition.updateMany({
        where: { id: competitionId, status: 'SCHEDULED' },
        data: { status: 'LIVE', startedAt: new Date() },
      });
      if (!count) throw new ConflictException('The competition has already started');
      await tx.event.update({ where: { id: eventId }, data: { status: 'LIVE' } });
      const state = toState(
        await tx.competition.findUniqueOrThrow({ where: { id: competitionId } }),
      );
      await logChanges(tx, [
        {
          eventId,
          actorId: organiserId,
          subject: 'COMPETITION',
          subjectId: competitionId,
          action: 'STARTED',
          before: toState(competition),
          after: state,
        },
      ]);
      return state;
    });
    this.live.changed(competitionId);
    return state;
  }

  /**
   * Closes an organiser's live competition: nothing more is recorded, and an endurance ride's
   * standings, or a show-jumping class's placings, become its final results. The event is over once all its competitions are closed.
   */
  async close(organiserId: string, eventId: string, competitionId: string) {
    const before = toState(await this.organisers(organiserId, eventId, competitionId));
    const state = await this.db.client.$transaction(async (tx) => {
      const closedAt = new Date();
      const { count } = await tx.competition.updateMany({
        where: { id: competitionId, status: 'LIVE' },
        data: { status: 'CLOSED', closedAt },
      });
      if (!count) throw new ConflictException('Only a live competition can be closed');
      const competition = await tx.competition.findUniqueOrThrow({
        where: { id: competitionId },
        include: withTiming,
      });
      let results: object[] = [];
      if (competition.discipline === 'SHOW_JUMPING') {
        const placed = jumpingResults((await readJumpingClass(tx, competitionId))!);
        await tx.jumpingResult.createMany({ data: placed });
        results = placed;
      }
      if (competition.discipline === 'ENDURANCE') {
        const { standings } = standingsOf(competition);
        const placed = standings.flatMap((s): Prisma.EnduranceResultCreateManyInput[] =>
          s.state === 'FINISHED' || s.state === 'OUT'
            ? [
                {
                  competitionId,
                  entryId: s.entry.id,
                  position: s.position,
                  outcome: s.state,
                  reason: s.reason,
                  distanceKm: s.distanceKm,
                  rideTimeMs: s.rideTimeMs,
                  averageSpeedKmh: s.averageSpeedKmh,
                },
              ]
            : [],
        );
        await tx.enduranceResult.createMany({ data: placed });
        results = placed;
      }
      const open = await tx.competition.count({ where: { eventId, status: { not: 'CLOSED' } } });
      if (!open) await tx.event.update({ where: { id: eventId }, data: { status: 'FINISHED' } });
      const state = toState(competition);
      await logChanges(tx, [
        {
          eventId,
          actorId: organiserId,
          subject: 'COMPETITION',
          subjectId: competitionId,
          action: 'CLOSED',
          before: { ...before, status: 'LIVE' },
          after: { ...state, results },
        },
      ]);
      return state;
    });
    this.live.changed(competitionId);
    return state;
  }

  /**
   * Reopens a closed competition, for an admin: its results are withdrawn and timing reopens, so
   * records can be corrected and sent; closing it again makes the results anew.
   */
  async reopen(adminId: string, competitionId: string) {
    const state = await this.db.client.$transaction(async (tx) => {
      const competition = await tx.competition.findUnique({ where: { id: competitionId } });
      if (!competition) throw new NotFoundException('No such competition');
      const { count } = await tx.competition.updateMany({
        where: { id: competitionId, status: 'CLOSED' },
        data: { status: 'LIVE', closedAt: null },
      });
      if (!count) throw new ConflictException('Only a closed competition can be reopened');
      const where = { competitionId };
      const results = [
        ...(await tx.enduranceResult.findMany({ where, orderBy: { position: 'asc' } })),
        ...(await tx.jumpingResult.findMany({ where, orderBy: { position: 'asc' } })),
      ];
      await tx.enduranceResult.deleteMany({ where });
      await tx.jumpingResult.deleteMany({ where });
      await tx.event.update({ where: { id: competition.eventId }, data: { status: 'LIVE' } });
      const state = toState(
        await tx.competition.findUniqueOrThrow({ where: { id: competitionId } }),
      );
      await logChanges(tx, [
        {
          eventId: competition.eventId,
          actorId: adminId,
          subject: 'COMPETITION',
          subjectId: competitionId,
          action: 'REOPENED',
          before: { ...toState(competition), results },
          after: state,
        },
      ]);
      return state;
    });
    this.live.changed(competitionId);
    return state;
  }

  /** The most recently closed competitions, at most 50, for an admin. */
  async closed(): Promise<ClosedCompetition[]> {
    const rows = await this.db.client.competition.findMany({
      where: { status: 'CLOSED' },
      include: { event: { select: { name: true } } },
      orderBy: { closedAt: 'desc' },
      take: 50,
    });
    return rows.map((c) => ({
      id: c.id,
      eventId: c.eventId,
      event: c.event.name as LocalizedText,
      class: c.class,
      distanceKm: c.distanceKm,
      closedAt: c.closedAt!.toISOString(),
    }));
  }

  /** An official's records at their gate that count (not corrected since, not void). */
  async ownRecords(userId: string, competitionId: string, gateId: string) {
    await this.officials.assignedGate(userId, competitionId, gateId);
    const rows = await this.db.client.gateRecord.findMany({
      where: { competitionId, gateId, recordedById: userId, ...counting },
      include: withLinks,
      orderBy: [{ officialTime: 'asc' }, { receivedAt: 'asc' }],
    });
    return rows.map(toRecordView);
  }

  /** Every gate record of an organiser's competition, corrected ones included, in time order. */
  async records(organiserId: string, eventId: string, competitionId: string) {
    await this.organisers(organiserId, eventId, competitionId);
    const rows = await this.db.client.gateRecord.findMany({
      where: { competitionId },
      include: withLinks,
      orderBy: [{ officialTime: 'asc' }, { receivedAt: 'asc' }],
    });
    return rows.map(toRecordView);
  }

  /**
   * An organiser's correction of any gate record of their live competition: a new record that
   * supersedes it, keeping what isn't changed. Only the latest of a chain can be corrected.
   */
  async correct(
    organiserId: string,
    eventId: string,
    competitionId: string,
    recordId: string,
    input: CorrectionInput,
  ): Promise<GateRecordView> {
    const competition = await this.organisers(organiserId, eventId, competitionId);
    if (competition.status !== 'LIVE') {
      throw new ConflictException(
        'Records are corrected while the competition is live: an admin can reopen it',
      );
    }
    const old = await this.db.client.gateRecord.findFirst({
      where: { id: recordId, competitionId },
      include: withLinks,
    });
    if (!old) throw new NotFoundException('No such record in this competition');
    if (old.supersededBy) {
      throw new ConflictException('This record has been corrected since: correct the latest');
    }
    const officialTime = input.officialTime ?? old.officialTime.toISOString();
    const result = input.result ?? old.result ?? undefined;
    const r: GateRecordInput = {
      id: randomUUID(),
      entryId: old.entryId,
      kind: old.kind,
      officialTime,
      deviceTime: officialTime,
      clockOffsetMs: 0,
      handTyped: input.officialTime ? true : old.handTyped,
      heartRate: input.heartRate ?? old.heartRate ?? undefined,
      result,
      reason: result === 'OUT' ? (input.reason ?? old.reason ?? undefined) : undefined,
      supersedes: old.id,
      void: input.void,
      note: input.note,
    };
    if (!r.void && verdict(r) && r.result === 'OUT' && !r.reason) {
      throw new BadRequestException('Give the FEI reason for the horse being out');
    }
    const values = columns(r);
    try {
      await this.db.client.$transaction(async (tx) => {
        await tx.gateRecord.create({
          data: {
            id: r.id,
            competitionId,
            gateId: old.gateId,
            entryId: old.entryId,
            recordedById: organiserId,
            ...values,
          },
        });
        await logChanges(tx, [
          {
            eventId,
            actorId: organiserId,
            subject: 'GATE_RECORD',
            subjectId: r.id,
            action: 'CORRECTED',
            before: recordValues(old),
            after: recordValues({ ...values, entryId: old.entryId, gateId: old.gateId }),
          },
        ]);
      });
    } catch (error) {
      throw conflict(error, 'This record has been corrected since: correct the latest');
    }
    this.live.changed(competitionId);
    return toRecordView(
      await this.db.client.gateRecord.findUniqueOrThrow({
        where: { id: r.id },
        include: withLinks,
      }),
    );
  }

  /** The competition, if it belongs to one of this organiser's events (404 otherwise). */
  private async organisers(organiserId: string, eventId: string, competitionId: string) {
    const competition = await this.db.client.competition.findFirst({
      where: { id: competitionId, eventId, event: { organiserId } },
      include: { _count: { select: { gates: true } } },
    });
    if (!competition) throw new NotFoundException('No such competition among your events');
    return competition;
  }
}

const withLinks = {
  recordedBy: { select: { id: true, name: true } },
  supersededBy: { select: { id: true } },
} satisfies Prisma.GateRecordInclude;

const toRecordView = (
  r: Prisma.GateRecordGetPayload<{ include: typeof withLinks }>,
): GateRecordView => ({
  id: r.id,
  gateId: r.gateId,
  entryId: r.entryId,
  kind: r.kind,
  officialTime: r.officialTime.toISOString(),
  handTyped: r.handTyped,
  heartRate: r.heartRate,
  result: r.result,
  reason: r.reason,
  void: r.void,
  note: r.note,
  supersedesId: r.supersedesId,
  supersededById: r.supersededBy?.id ?? null,
  recordedBy: r.recordedBy,
  receivedAt: r.receivedAt.toISOString(),
});

const toState = (c: {
  id: string;
  status: CompetitionState['status'];
  startedAt: Date | null;
  closedAt: Date | null;
}): CompetitionState => ({
  id: c.id,
  status: c.status,
  startedAt: c.startedAt?.toISOString() ?? null,
  closedAt: c.closedAt?.toISOString() ?? null,
});
