import { createHash } from 'node:crypto';
import { Injectable, NotFoundException, type OnModuleDestroy } from '@nestjs/common';
import { Observable, Subject } from 'rxjs';
import { DatabaseService } from '../database/database.service.js';
import { readStandings } from './standings.js';

/** A standings update as a Server-Sent Event: its number, and the standings as JSON. */
export type StandingsEvent = { id: string; type: 'standings'; data: string };

type Feed = {
  /** The number of the latest standings: it only grows, and survives a restart (a timestamp). */
  id: number;
  /** A digest of the latest standings, kept even while nobody watches, to tell what changed. */
  digest: string | null;
  /** The latest standings as JSON, kept only while someone watches. */
  json: string | null;
  updates: Subject<StandingsEvent>;
  watchers: number;
  /** When the clock alone will change the standings next, e.g. a presentation time running out. */
  timer: NodeJS.Timeout | null;
  /** A recomputation under way, and whether another is needed once it ends. */
  running: Promise<void> | null;
  again: boolean;
};

/**
 * Each watched competition's standings, kept up to date and sent to everyone watching it. The
 * standings are recomputed once per change for all watchers: after records are stored, when the
 * competition starts or closes, and when a presentation time runs out. An update is the whole
 * standings, numbered, so a client that comes back after the number it last saw gets the latest
 * standings and misses nothing; with that same number it gets nothing until the next change.
 *
 * One API instance for now: with more, changes would travel between them (docs/decisions.md).
 */
@Injectable()
export class LiveStandings implements OnModuleDestroy {
  private readonly feeds = new Map<string, Feed>();
  /** Every competition whose standings or state may have changed, watched or not. */
  readonly changes = new Subject<string>();

  constructor(private readonly db: DatabaseService) {}

  /** The competition's standings, then every change; 404 if there is no such competition. */
  async watch(competitionId: string, lastEventId?: string): Promise<Observable<StandingsEvent>> {
    const feed = this.feed(competitionId);
    feed.watchers++; // kept while the first computation runs
    try {
      if (feed.json === null) await this.refresh(competitionId);
      if (feed.json === null) throw new NotFoundException('No such endurance competition');
    } catch (err) {
      this.release(feed);
      throw err;
    }
    return new Observable<StandingsEvent>((subscriber) => {
      // The current standings and the subscription start in the same turn: nothing slips between.
      if (lastEventId !== String(feed.id)) subscriber.next(event(feed.id, feed.json!));
      const subscription = feed.updates.subscribe(subscriber);
      return () => {
        subscription.unsubscribe();
        this.release(feed);
      };
    });
  }

  /** Something that changes a competition's standings happened: tell anyone watching. */
  changed(competitionId: string) {
    this.changes.next(competitionId);
    if (this.feeds.get(competitionId)?.watchers) void this.refresh(competitionId);
  }

  onModuleDestroy() {
    for (const feed of this.feeds.values()) {
      if (feed.timer) clearTimeout(feed.timer);
      feed.updates.complete();
    }
  }

  private feed(competitionId: string): Feed {
    let feed = this.feeds.get(competitionId);
    if (!feed) {
      feed = {
        id: 0,
        digest: null,
        json: null,
        updates: new Subject(),
        watchers: 0,
        timer: null,
        running: null,
        again: false,
      };
      this.feeds.set(competitionId, feed);
    }
    return feed;
  }

  /** One watcher fewer; with none left, the feed stops computing and lets go of the standings. */
  private release(feed: Feed) {
    if (--feed.watchers > 0) return;
    if (feed.timer) clearTimeout(feed.timer);
    feed.timer = null;
    feed.json = null;
  }

  /** Recomputes the standings, one computation at a time, and sends them if they changed. */
  private refresh(competitionId: string): Promise<void> {
    const feed = this.feed(competitionId);
    if (feed.running) {
      feed.again = true;
      return feed.running;
    }
    feed.running = (async () => {
      do {
        feed.again = false;
        const found = await readStandings(this.db, competitionId);
        if (!found || !feed.watchers) return;
        const json = JSON.stringify(found.standings);
        // When they were read is no change: compared without it.
        const { serverTime: _readAt, ...standings } = found.standings;
        const digest = createHash('sha256').update(JSON.stringify(standings)).digest('base64url');
        const known = feed.json !== null;
        feed.json = json;
        if (digest !== feed.digest) {
          feed.digest = digest;
          feed.id = Math.max(feed.id + 1, Date.now());
          if (known) feed.updates.next(event(feed.id, json));
        }
        if (feed.timer) clearTimeout(feed.timer);
        feed.timer = null;
        if (found.nextChangeAt) {
          const wait = Math.max(0, found.nextChangeAt.getTime() - Date.now());
          feed.timer = setTimeout(() => this.changed(competitionId), wait);
          feed.timer.unref();
        }
      } while (feed.again);
    })().finally(() => {
      feed.running = null;
    });
    return feed.running;
  }
}

const event = (id: number, data: string): StandingsEvent => ({
  id: String(id),
  type: 'standings',
  data,
});
