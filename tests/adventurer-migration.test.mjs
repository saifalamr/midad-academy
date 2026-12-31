import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
test('existing selected badge stays owned and equipped on upgrade', async () => {
  const db = new PGlite();
  const dir = 'packages/database/prisma/migrations/';
  const target = '20270104100000_adventurer';
  const apply = async (n) => db.exec(await readFile(dir + n + '/migration.sql', 'utf8'));
  try {
    for (const n of (await readdir(dir)).sort()) if (n < target) await apply(n);
    await db.exec(`
 INSERT INTO "User"(id,email,"passwordHash",name,role,"updatedAt") VALUES ('u','a@example.test','test','Student','STUDENT',now());
 INSERT INTO "StudentProfile"(id,"userId",age) VALUES ('s','u',8);
 INSERT INTO "StudentCosmeticItem"(id,kind,name,"imageUrl",approved) VALUES ('a','AVATAR','badge','/game-art/v1/travel-badge.webp',true),('b','FRAME','plain',null,true);
 INSERT INTO "StudentCosmeticOwnership"("studentId","itemId") VALUES ('s','a'),('s','b');
 INSERT INTO "StudentCosmeticSelection"("studentId","itemId",kind) VALUES ('s','a','AVATAR');`);
    await apply(target);
    assert.deepEqual(
      (await db.query('SELECT "itemId","adventureSlot" FROM "StudentCosmeticOwnership" ORDER BY 1'))
        .rows,
      [
        { itemId: 'a', adventureSlot: 'pin' },
        { itemId: 'b', adventureSlot: null },
      ]
    );
    assert.equal(
      (await db.query('SELECT adventurer FROM "StudentProfile"')).rows[0].adventurer,
      null
    );
  } finally {
    await db.close();
  }
});
