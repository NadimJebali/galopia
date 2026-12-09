import { Roles } from '@thallesp/nestjs-better-auth';
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse } from '@nestjs/swagger';
import { DatabaseService } from '../database/database.service.js';
import { parseRoles, withoutRole, withRole, type Role } from '../auth/roles.js';
import { AdminUserList, GrantableRole, UserSearch, type AdminUser } from './admin.schemas.js';

/** Account management for admins: find people and give or take their roles. */
@Roles(['admin'])
@Controller('admin/users')
export class AdminController {
  constructor(private readonly db: DatabaseService) {}

  /** Accounts whose name, email or phone number contains the text, at most 20. */
  @Get()
  @ApiOkResponse({ standardSchema: AdminUserList })
  async search(@Query({ schema: UserSearch }) { q }: UserSearch): Promise<AdminUser[]> {
    const users = await this.db.client.user.findMany({
      where: {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          { phoneNumber: { contains: q.replace(/\s/g, '') } },
        ],
      },
      orderBy: { name: 'asc' },
      take: 20,
    });
    return users.map((u) => ({
      id: u.id,
      name: u.name,
      contact: u.phoneNumber ?? u.email,
      roles: parseRoles(u.role),
    }));
  }

  /** Gives an account a role; giving one it already has changes nothing. */
  @Put(':userId/roles/:role')
  @HttpCode(204)
  @ApiNoContentResponse()
  grant(@Param('userId') userId: string, @Param('role', { schema: GrantableRole }) role: Role) {
    return this.change(userId, (stored) => withRole(stored, role));
  }

  /** Takes a role from an account; taking one it lacks changes nothing. */
  @Delete(':userId/roles/:role')
  @HttpCode(204)
  @ApiNoContentResponse()
  remove(@Param('userId') userId: string, @Param('role', { schema: GrantableRole }) role: Role) {
    return this.change(userId, (stored) => withoutRole(stored, role));
  }

  private async change(userId: string, next: (stored: string) => string) {
    await this.db.client.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId }, select: { role: true } });
      if (!user) throw new NotFoundException('No account with that id');
      await tx.user.update({ where: { id: userId }, data: { role: next(user.role) } });
    });
  }
}
