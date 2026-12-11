import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { checkCourse, loopEnds, toCourse, withCourse } from '../course/course.js';
import type { Course, CourseInput } from '../course/course.schemas.js';
import { logChanges } from '../changes/changes.js';
import { DatabaseService } from '../database/database.service.js';

/** The course and rules of an endurance competition, as its event's organiser edits them. */
@Injectable()
export class OrganiserCourseService {
  constructor(private readonly db: DatabaseService) {}

  /** The competition, if it belongs to one of this organiser's events (404 otherwise). */
  private async competition(organiserId: string, eventId: string, competitionId: string) {
    const competition = await this.db.client.competition.findFirst({
      where: { id: competitionId, eventId, event: { organiserId } },
      include: withCourse,
    });
    if (!competition) throw new NotFoundException('No such competition among your events');
    return competition;
  }

  async get(organiserId: string, eventId: string, competitionId: string): Promise<Course> {
    return toCourse(await this.competition(organiserId, eventId, competitionId));
  }

  /**
   * Replaces the course. Loops and checkpoints sent with their id are kept, so their gates keep
   * their identity (officials will be assigned to gates); the rest are removed or created.
   */
  async set(
    organiserId: string,
    eventId: string,
    competitionId: string,
    input: CourseInput,
  ): Promise<Course> {
    const existing = await this.competition(organiserId, eventId, competitionId);
    if (existing.status === 'CLOSED') {
      throw new BadRequestException('A closed competition’s course and rules can’t change');
    }
    checkCourse(existing, input);

    const loopIds = new Set(existing.loops.map((l) => l.id));
    const checkpointIds = new Set(
      existing.gates.filter((g) => g.kind === 'CHECKPOINT').map((g) => g.id),
    );
    const keptLoops = input.loops.flatMap((l) => (l.id && loopIds.has(l.id) ? [l.id] : []));
    const keptCheckpoints = input.checkpoints.flatMap((c) =>
      c.id && checkpointIds.has(c.id) ? [c.id] : [],
    );
    const ends = loopEnds(input.loops.map((l) => l.distanceKm));
    const removed = existing.gates.filter((g) =>
      g.loopId ? !keptLoops.includes(g.loopId) : !keptCheckpoints.includes(g.id),
    );
    const recorded = await this.db.client.gateRecord.count({
      where: { gateId: { in: removed.map((g) => g.id) } },
    });
    if (recorded) throw new BadRequestException('A gate with timing records can’t be removed');

    await this.db.client.$transaction(async (tx) => {
      // Removing a loop removes its vet gate with it.
      await tx.loop.deleteMany({ where: { competitionId, id: { notIn: keptLoops } } });
      await tx.gate.deleteMany({
        where: { competitionId, kind: 'CHECKPOINT', id: { notIn: keptCheckpoints } },
      });

      for (const [position, loop] of input.loops.entries()) {
        const data = { position, distanceKm: loop.distanceKm, restMinutes: loop.restMinutes };
        const saved =
          loop.id && loopIds.has(loop.id)
            ? await tx.loop.update({ where: { id: loop.id }, data })
            : await tx.loop.create({ data: { ...data, competitionId } });
        const gate = {
          kind: position === input.loops.length - 1 ? ('FINISH' as const) : ('VET_GATE' as const),
          distanceKm: ends[position]!.toKm,
        };
        await tx.gate.upsert({
          where: { loopId: saved.id },
          update: gate,
          create: { ...gate, competitionId, loopId: saved.id },
        });
      }
      for (const { id, distanceKm } of input.checkpoints) {
        if (id && checkpointIds.has(id))
          await tx.gate.update({ where: { id }, data: { distanceKm } });
        else await tx.gate.create({ data: { competitionId, kind: 'CHECKPOINT', distanceKm } });
      }
      await tx.competition.update({ where: { id: competitionId }, data: input.rules });
      const saved = await tx.competition.findUniqueOrThrow({
        where: { id: competitionId },
        include: withCourse,
      });
      await logChanges(tx, [
        {
          eventId,
          actorId: organiserId,
          subject: 'COMPETITION',
          subjectId: competitionId,
          action: 'UPDATED',
          before: toCourse(existing),
          after: toCourse(saved),
        },
      ]);
    });
    return this.get(organiserId, eventId, competitionId);
  }
}
