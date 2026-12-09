import { AuthModule as BetterAuthModule } from '@thallesp/nestjs-better-auth';
import { DatabaseService } from '../database/database.service.js';
import { MailModule } from '../mail/mail.module.js';
import { MailService } from '../mail/mail.service.js';
import { SmsModule } from '../sms/sms.module.js';
import { SmsService } from '../sms/sms.service.js';
import { createAuth } from './auth.js';

/**
 * Serves /api/auth/* and guards every other route: a route is private unless its
 * controller says @AllowAnonymous() (public) or @OptionalAuth().
 */
export const AuthModule = BetterAuthModule.forRootAsync({
  imports: [MailModule, SmsModule],
  inject: [DatabaseService, MailService, SmsService],
  useFactory: (db: DatabaseService, mail: MailService, sms: SmsService) => ({
    auth: createAuth(db.client, mail, sms),
    // This module parses request bodies for the whole API. Entry lists (up to 500 rows, with
    // Arabic names) are larger than the usual 100 KB.
    bodyParser: { json: { limit: '1mb' } },
  }),
});
