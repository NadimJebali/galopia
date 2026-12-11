import type { Gate } from '@galopia/db';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { OfficialsService } from '../officials/officials.service.js';
import { LiveStandings } from './live-standings.js';
import { readStandings, standingsOf, withTiming } from './standings.js';
import type {
  CompetitionState,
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
  return {
    kind: r.kind,
    officialTime: new Date(r.officialTime),
    deviceTime: new Date(r.deviceTime),
    clockOffsetMs: r.clockOffsetMs,
    handTyped: r.handTyped,
    heartRate: r.kind === 'HEART_RATE' ? (r.heartRate ?? null) : null,
    result: verdict(r) ? (r.result ?? null) : null,
    reason: verdict(r) && r.result === 'OUT' ? (r.reason ?? null) : null,
  };
}

/**
 * What makes two records the same, to tell a record sent again from another one reusing its id.
 * The device time and offset may differ between sends; what was recorded may not.
 */
const fingerprint = (
  gateId: string,
  entryId: string,
  r: Pick<ReturnType<typeof columns>, 'kind' | 'officialTime' | 'heartRate' | 'result' | 'reason'>,
) =>
  JSON.stringify([
    gateId,
    entryId,
    r.kind,
    r.officialTime.getTime(),
    r.heartRate,
    r.result,
    r.reason,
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
    const { status } = await this.db.client.competition.findUniqueOrThrow({
      where: { id: competitionId },
      select: { status: true },
    });
    if (status !== 'LIVE') {
      throw new ConflictException('The competition isn’t live: timing opens when it starts');
    }
    const ids = records.map((r) => r.id);
    const [entries, stored, presented] = await Promise.all([
      this.db.client.entry.findMany({
        where: { competitionId, id: { in: records.map((r) => r.entryId) } },
        select: { id: true, status: true },
      }),
      this.db.client.gateRecord.findMany({ where: { id: { in: ids } } }),
      this.db.client.gateRecord.groupBy({
        by: ['entryId'],
        where: { gateId, kind: 'PRESENTATION', entryId: { in: records.map((r) => r.entryId) } },
        _count: true,
      }),
    ]);
    const statusOf = new Map(entries.map((e) => [e.id, e.status]));
    // FEI: one presentation again at a vet gate, none at the final inspection.
    const presentations = new Map(presented.map((p) => [p.entryId, p._count]));
    const maxPresentations = gate.kind === 'FINISH' ? 1 : 2;
    // Records already stored, then those earlier in this batch, by id.
    const seen = new Map(stored.map((r) => [r.id, fingerprint(r.gateId, r.entryId, r)]));

    const problem = (r: GateRecordInput): RecordProblem | undefined => {
      const status = statusOf.get(r.entryId);
      if (!status) return 'entryUnknown';
      if (status === 'WITHDRAWN') return 'entryWithdrawn';
      if (!KINDS_AT[gate.kind].includes(r.kind)) return 'kindNotAtGate';
      if (r.kind === 'HEART_RATE' && r.heartRate === undefined) return 'heartRateMissing';
      if (verdict(r) && !r.result) return 'resultMissing';
      if (verdict(r) && r.result === 'OUT' && !r.reason) return 'reasonMissing';
      if (r.kind === 'PRESENTATION' && (presentations.get(r.entryId) ?? 0) >= maxPresentations) {
        return 'presentationLimit';
      }
      return undefined;
    };

    const toStore: GateRecordInput[] = [];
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
      if (r.kind === 'PRESENTATION') {
        presentations.set(r.entryId, (presentations.get(r.entryId) ?? 0) + 1);
      }
      return { id: r.id, status: 'stored' };
    });

    if (toStore.length) {
      await this.db.client.gateRecord.createMany({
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
      return toState(await tx.competition.findUniqueOrThrow({ where: { id: competitionId } }));
    });
    this.live.changed(competitionId);
    return state;
  }

  /**
   * Closes an organiser's live competition: nothing more is recorded, and an endurance ride's
   * standings become its final results. The event is over once all its competitions are closed.
   */
  async close(organiserId: string, eventId: string, competitionId: string) {
    await this.organisers(organiserId, eventId, competitionId);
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
      if (competition.discipline === 'ENDURANCE') {
        const { standings } = standingsOf(competition);
        await tx.enduranceResult.createMany({
          data: standings.flatMap((s) =>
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
          ),
        });
      }
      const open = await tx.competition.count({ where: { eventId, status: { not: 'CLOSED' } } });
      if (!open) await tx.event.update({ where: { id: eventId }, data: { status: 'FINISHED' } });
      return toState(competition);
    });
    this.live.changed(competitionId);
    return state;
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
