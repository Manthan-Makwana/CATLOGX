import { assertProductionEnv, env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { createApp } from './app.js';

async function bootstrap() {
  try {
    assertProductionEnv();
    await connectDatabase();
    console.log('[CatalogX] Connected to MongoDB Atlas');

    const app = createApp();
    const server = app.listen(env.PORT, '0.0.0.0', () => {
      console.log(`[CatalogX] API server listening on http://0.0.0.0:${env.PORT}`);
      console.log(`[CatalogX] Swagger docs available at /api/v1/docs`);
    });

    const shutdown = async (signal: string) => {
      console.log(`\n[CatalogX] Received ${signal}. Closing server...`);
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => void shutdown('SIGINT'));
    process.on('SIGTERM', () => void shutdown('SIGTERM'));
  } catch (err) {
    console.error('[CatalogX] Fatal startup error:', err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

void bootstrap();
