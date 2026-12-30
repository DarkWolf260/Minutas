import { describe, it, expect, afterEach } from 'vitest';
import { createRxDatabase, addRxPlugin } from 'rxdb';
import { getRxStorageMemory } from 'rxdb/plugins/storage-memory';
import { RxDBQueryBuilderPlugin } from 'rxdb/plugins/query-builder';
import { configsSchema } from '@/lib/db/schemas';
import type { MinutasDatabase } from '@/lib/db/db';
import { createConfigRepository } from '../config.repository';
import { DbKeys } from '../keys';

addRxPlugin(RxDBQueryBuilderPlugin);

let activeDb: any = null;

async function createTestDb(): Promise<MinutasDatabase> {
  const name = `test_guards_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const db = await createRxDatabase({
    name,
    storage: getRxStorageMemory(),
  });
  await db.addCollections({
    configs: { schema: configsSchema },
  });
  activeDb = db;
  return db as unknown as MinutasDatabase;
}

afterEach(async () => {
  if (activeDb) {
    await activeDb.close();
    activeDb = null;
  }
});

describe('ConfigRepository guard operations', () => {
  it('removeGuard deletes canonical, legacy-keyed, and missing-data.id guard docs without affecting others', async () => {
    const db = await createTestDb();
    const ws = 'ANZ-URBANEJA';
    const repo = createConfigRepository(db, ws);

    await db.configs.bulkInsert([
      {
        id: DbKeys.guard(ws, 'A'),
        workspace_id: ws,
        type: 'guard',
        name: 'A',
        data: { id: 'A', staff: {} },
      },
      {
        id: 'legacy-guard-A',
        workspace_id: ws,
        type: 'guard',
        name: 'A',
        data: { id: 'A', staff: {} },
      },
      {
        id: DbKeys.guard(ws, 'B'),
        workspace_id: ws,
        type: 'guard',
        name: 'B',
        data: { staff: {} }, // missing data.id
      },
      {
        id: DbKeys.guard(ws, 'C'),
        workspace_id: ws,
        type: 'guard',
        name: 'C',
        data: { id: 'C', staff: {} },
      },
    ]);

    await repo.removeGuard('A');
    let remaining = await db.configs.find({ selector: { type: 'guard', workspace_id: ws } }).exec();
    expect(remaining.map((d: any) => d.id).sort()).toEqual([
      DbKeys.guard(ws, 'B'),
      DbKeys.guard(ws, 'C'),
    ]);

    await repo.removeGuard('B');
    remaining = await db.configs.find({ selector: { type: 'guard', workspace_id: ws } }).exec();
    expect(remaining.map((d: any) => d.id)).toEqual([DbKeys.guard(ws, 'C')]);
  });

  it('upsertGuard updates only the target guard and does not resurrect deleted guards', async () => {
    const db = await createTestDb();
    const ws = 'ANZ-URBANEJA';
    const repo = createConfigRepository(db, ws);

    await repo.upsertGuard({ id: 'A', staff: {} });
    await repo.upsertGuard({ id: 'B', staff: {} });

    await repo.removeGuard('A');
    await repo.upsertGuard({ id: 'B', staff: { Director: [] } });

    const docs = await db.configs.find({ selector: { type: 'guard', workspace_id: ws } }).exec();
    expect(docs.map((d: any) => d.id)).toEqual([DbKeys.guard(ws, 'B')]);
    expect(docs[0]?.toJSON().data.staff).toEqual({ Director: [] });
  });

  it('saveGuards deduplicates duplicate guard IDs safely', async () => {
    const db = await createTestDb();
    const ws = 'ANZ-URBANEJA';
    const repo = createConfigRepository(db, ws);

    await repo.saveGuards([
      { id: 'A', staff: {} },
      { id: 'A', staff: { Director: [] } },
      { id: 'B', staff: {} },
    ]);

    const docs = await db.configs.find({ selector: { type: 'guard', workspace_id: ws } }).exec();
    expect(docs.map((d: any) => d.id).sort()).toEqual([
      DbKeys.guard(ws, 'A'),
      DbKeys.guard(ws, 'B'),
    ]);
  });
});
