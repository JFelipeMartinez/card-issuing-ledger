import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type pg from 'pg';
import { AppModule } from './app.module.js';
import { PG_POOL } from './db/db.module.js';
import { migrate } from './db/migrate.js';

const app = await NestFactory.create(AppModule);
app.enableShutdownHooks();

await migrate(app.get<pg.Pool>(PG_POOL));

const port = Number(process.env.PORT ?? 3000);
await app.listen(port, '0.0.0.0');
