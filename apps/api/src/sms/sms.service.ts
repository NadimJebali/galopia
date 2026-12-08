import { Injectable, Logger } from '@nestjs/common';

/**
 * Every text message the API sends goes through here. Until an SMS provider is chosen for
 * deployment, messages are written to the API log, which is where to find sign-in codes locally.
 * Adding a provider means changing send() only.
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger('SMS');

  async send(to: string, text: string): Promise<void> {
    this.logger.log(`To ${to}: ${text}`);
  }
}
