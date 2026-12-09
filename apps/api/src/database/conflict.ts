import { Prisma } from '@galopia/db';
import { ConflictException } from '@nestjs/common';

/** A unique constraint broken by a write becomes a 409 with this message; other errors pass. */
export function conflict(error: unknown, message: string) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
    ? new ConflictException(message)
    : error;
}
