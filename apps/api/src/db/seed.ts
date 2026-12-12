import { isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { env } from '../config/env.js';
import { exercises } from './schema.js';
import { GLOBAL_EXERCISES } from './seed-data.js';

export async function runSeed(): Promise<{ inserted: number; skipped: number }> {
  const pool = new pg.Pool({
    connectionString: env.DATABASE_URL_UNPOOLED,
    max: 2,
  });

  const db = drizzle(pool);

  try {
    const existing = await db
      .select({ name: exercises.name })
      .from(exercises)
      .where(isNull(exercises.userId));

    const existingLower = new Set(existing.map((row) => row.name.toLowerCase()));
    const toInsert = GLOBAL_EXERCISES.filter((ex) => !existingLower.has(ex.name.toLowerCase()));

    if (toInsert.length > 0) {
      await db.insert(exercises).values(
        toInsert.map((ex) => ({
          userId: null,
          name: ex.name,
          primaryMuscle: ex.primaryMuscle,
          secondaryMuscles: ex.secondaryMuscles,
          equipment: ex.equipment,
          defaultIncrementKg: ex.defaultIncrementKg,
          isCompound: ex.isCompound,
        })),
      );
    }

    const result = {
      inserted: toInsert.length,
      skipped: GLOBAL_EXERCISES.length - toInsert.length,
    };

    console.log(
      `Seed completed: ${result.inserted} exercises inserted, ${result.skipped} already existed.`,
    );
    return result;
  } finally {
    await pool.end();
  }
}

const isEntrypoint = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');

if (isEntrypoint) {
  runSeed().catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });
}
