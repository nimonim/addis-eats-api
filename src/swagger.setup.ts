import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Addis Eats API')
    .setDescription(
      'Food delivery for Addis Ababa. Money is in santim; phone numbers are TeleBirr format.',
    )
    .setVersion('1.0')
    .addTag('auth')
    .addTag('restaurants')
    .addTag('dishes')
    .addTag('Orders')
    .addTag('support-messages')
    .addTag('health')
    .addBearerAuth()
    .addApiKey(
      {
        type: 'apiKey',
        name: 'x-api-key',
        in: 'header',
      },
      'x-api-key',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);

  if (process.env.EXPORT_OPENAPI === '1') {
    const outputPath = resolve(process.cwd(), 'openapi.json');
    writeFileSync(outputPath, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
  }

  if (process.env.NODE_ENV !== 'production') {
    const swaggerOptions = {
      swaggerOptions: {
        persistAuthorization: true,
      },
    };
    SwaggerModule.setup('docs', app, document, swaggerOptions);
    SwaggerModule.setup('api/docs', app, document, swaggerOptions);
  }
}
