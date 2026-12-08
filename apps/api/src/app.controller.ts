import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service.js';

@AllowAnonymous()
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  /** Liveness check for local dev, Docker and the future host. */
  @Get('health')
  health(): { status: 'ok' } {
    return this.appService.health();
  }
}
