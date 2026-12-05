import { StandardSchemaValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';

/** Shared by main.ts and the e2e tests, so both run the app the same way. */
export function configureApp(app: NestExpressApplication) {
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableCors();
  app.set('trust proxy', 1);
  return app;
}
