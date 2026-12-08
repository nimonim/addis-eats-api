import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DomainErrorFilter } from './common/filters/domain-error.filter';

export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new DomainErrorFilter());
}
