import { AuthModule as BetterAuthModule } from '@thallesp/nestjs-better-auth';
import { DatabaseService } from '../database/database.service.js';
import { MailModule } from '../mail/mail.module.js';
import { MailService } from '../mail/mail.service.js';
import { createAuth } from './auth.js';

/**
 * Serves /api/auth/* and guards every other route: a route is private unless its
 * controller says @AllowAnonymous() (public) or @OptionalAuth().
 */
export const AuthModule = BetterAuthModule.forRootAsync({
  imports: [MailModule],
  inject: [DatabaseService, MailService],
  useFactory: (db: DatabaseService, mail: MailService) => ({ auth: createAuth(db.client, mail) }),
});
