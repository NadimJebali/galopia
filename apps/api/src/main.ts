import './load-env.js';
import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';
import { configureApp } from './configure-app.js';

async function bootstrap() {
  const app = configureApp(
    await NestFactory.create(AppModule, { instrument: ObserveInstrument, bodyParser: false }),
  );
  await app.listen(process.env.API_PORT ?? 3001);
}
await bootstrap();
