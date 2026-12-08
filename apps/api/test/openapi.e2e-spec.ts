import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './support/app.js';

describe('GET /openapi.json', () => {
  let app: INestApplication;
  beforeAll(async () => (app = await createTestApp()));
  afterAll(() => app.close());

  it('publishes the API description the web client is generated from', async () => {
    const { body } = await request(app.getHttpServer()).get('/openapi.json').expect(200);

    expect(body.openapi).toMatch(/^3\./);
    const list = body.paths['/events'].get;
    expect(
      list.parameters.map((p: { name: string; in: string; required: boolean }) => [
        p.name,
        p.in,
        p.required,
      ]),
    ).toEqual([
      ['from', 'query', true],
      ['to', 'query', true],
      ['discipline', 'query', false],
      ['governorate', 'query', false],
      ['status', 'query', false],
      ['order', 'query', false],
    ]);
    const event = body.components.schemas.Event;
    expect(event.properties.name).toEqual({ $ref: '#/components/schemas/LocalizedText' });
    expect(event.properties.discipline.enum).toEqual(['ENDURANCE', 'SHOW_JUMPING', 'RACING']);
    expect(list.responses['200'].content['application/json'].schema).toEqual({
      type: 'array',
      items: { $ref: '#/components/schemas/Event' },
    });
  });
});
