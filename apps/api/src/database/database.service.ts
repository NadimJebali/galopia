import { createPrismaClient, type PrismaClient } from '@galopia/db';
import { Injectable, type OnModuleDestroy } from '@nestjs/common';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  readonly client: PrismaClient = createPrismaClient();

  onModuleDestroy() {
    return this.client.$disconnect();
  }
}
