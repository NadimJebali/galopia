import { type INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/** The OpenAPI description of the API; the web app's typed client is generated from it. */
export function buildOpenApiDocument(app: INestApplication) {
  return SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('Galopia API').setVersion('1').build(),
  );
}

/** Everything main.ts sets up on the app, shared with the API tests. */
export function configureApp<T extends INestApplication>(app: T): T {
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  // Served at /openapi.json, with interactive docs at /docs.
  SwaggerModule.setup('docs', app, buildOpenApiDocument(app), {
    jsonDocumentUrl: 'openapi.json',
    raw: ['json'],
  });
  return app;
}
