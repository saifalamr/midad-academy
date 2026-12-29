import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('E2 migration preserves pre-existing payment and receipt bytes across currencies', async () => {
  const db = new PGlite();
  try {
    const path = 'packages/database/prisma/migrations';
    const migration = '20261225100000_financial_integrity';
    const sql = (name) => readFile(path + '/' + name + '/migration.sql', 'utf8');
    for (const name of (await readdir(path)).filter((n) => /^\d/.test(n) && n < migration).sort()) {
      await db.exec(await sql(name));
    }
    await db.exec(`
      INSERT INTO "User" (id,email,"passwordHash",name,role,"updatedAt") VALUES
        ('a','admin@example.test','fixture','Admin','ADMIN',now()),
        ('t','teacher@example.test','fixture','Teacher','TEACHER',now()),
        ('p','family@example.test','fixture','Parent','PARENT',now());
      INSERT INTO "TeacherProfile" (id,"userId",bio,"hourlyRate",qualifications) VALUES ('tp','t','',0,'{}');
      INSERT INTO "Course" (id,title,description,"teacherId",level,"ageGroup",price,"updatedAt")
        VALUES ('c','Fixture','Test','tp','beginner','8',100,now());
      INSERT INTO "Payment" (id,"userId","courseId",amount,currency,status,provider,"providerPaymentId") VALUES
        ('p1','p','c',100,'JPY','COMPLETED','stripe','cs_test_one'),
        ('p2','p','c',1.234,'KWD','REFUNDED','academy_verified','academy:test');
      INSERT INTO "ParentPaymentInvoice" (id,"paymentId","invoiceNumber",pdf,"issuedById")
        VALUES ('i','p1','TEST',convert_to('%PDF-1.4 إيصال %%EOF','UTF8'),'a');
    `);
    const snapshot = async () =>
      (
        await db.query(`SELECT p.id,p.amount,p.currency,p.status,p."providerPaymentId",
      p."createdAt",i."invoiceNumber",encode(i.pdf,'hex') AS bytes
      FROM "Payment" p LEFT JOIN "ParentPaymentInvoice" i ON i."paymentId"=p.id ORDER BY p.id`)
      ).rows;
    const before = await snapshot();
    assert.equal(before.length, 2);
    await db.transaction(async (tx) => tx.exec(await sql(migration)));
    assert.deepEqual(await snapshot(), before);
    assert.equal((await db.query('SELECT * FROM "FinancialRefund"')).rows.length, 0);
    await db.exec(`
      INSERT INTO "ParentProfile" (id,"userId") VALUES ('pp','p');
      INSERT INTO "StudentProfile" (id,"userId",age,"parentId") VALUES ('sp','a',10,'pp');
      INSERT INTO "Enrollment" (id,"studentId","courseId") VALUES ('en','sp','c');
      INSERT INTO "CourseApplication" (id,"studentId","courseId","parentId","quotedAmount",currency,"updatedAt")
        VALUES ('ap','sp','c','pp',100,'JPY',now());
    `);
    await db.transaction(async (tx) => tx.exec(await sql('20261226100000_subscription_renewal')));
    assert.deepEqual(await snapshot(), before);
    assert.deepEqual(
      (await db.query('SELECT id,"renewalEnrollmentId" FROM "CourseApplication"')).rows,
      [{ id: 'ap', renewalEnrollmentId: null }]
    );
    await db.exec(`INSERT INTO "AcademyCoupon"(id,code,kind,value,published,"updatedAt")
    VALUES ('legacy','OLD','FIXED',1.25,true,now())`);
    await db.transaction(async (tx) => tx.exec(await sql('20261228100000_discounts')));
    assert.deepEqual(await snapshot(), before);
    assert.deepEqual(
      (await db.query('SELECT active,published,value::float8 FROM "AcademyCoupon"')).rows,
      [{ active: false, published: true, value: 1.25 }]
    );
    assert.deepEqual(
      (await db.query('SELECT "couponState",pricing FROM "CourseApplication"')).rows,
      [{ couponState: null, pricing: null }]
    );
    await db.exec(`
      INSERT INTO "ClassSession" (id,"courseId","teacherId",title,"scheduledAt","updatedAt") VALUES ('cs','c','tp','Lesson',now(),now());
      INSERT INTO "SessionHomework" ("sessionId",title,"dueAt",questions,"updatedAt") VALUES ('cs','Work','2026-11-01 01:20:30.123','[]',now());
      INSERT INTO "HomeworkSubmission" (id,"sessionId","studentId",answers,grades,"publishedAt") VALUES ('hw','cs','sp','{}','{"q":65}',now());
    `);
    for(const name of ['20261229100000_academic_assessment','20261229110000_controlled_attempts']){
      await db.transaction(async tx=>tx.exec(await sql(name)));
    }
    assert.deepEqual((await db.query('SELECT "dueAt"::text,"latePolicy" FROM "SessionHomework"')).rows,[{dueAt:'2026-11-01 01:20:30.123',latePolicy:'ACCEPT'}]);
    assert.deepEqual((await db.query('SELECT grades,"attemptNo",accepted,late FROM "HomeworkSubmission"')).rows,[{grades:{q:65},attemptNo:1,accepted:true,late:null}]);
    await db.exec(`INSERT INTO "WhatsAppNotification"(id,key,"recipientUserId",kind,"referenceId","studentId",status,"acceptedAt") VALUES ('existing','test-key','p','REPORT','rep','sp','ACCEPTED',now())`);
    await db.transaction(async tx=>tx.exec(await sql('20261230100000_communication')));
    assert.deepEqual((await db.query('SELECT channel,status,"deliveredAt" FROM "WhatsAppNotification"')).rows,[{channel:'WHATSAPP',status:'ACCEPTED',deliveredAt:null}]);
    await db.exec(`
      INSERT INTO "EducationalGameWorld"(id,slug,title,description) VALUES ('w','w','World','History');
      INSERT INTO "EducationalGame"(id,"worldId",type,title,description,instructions,"createdById","updatedAt") VALUES ('g','w','LETTER_RECOGNITION','Game','History','Instructions','a',now());
      INSERT INTO "EducationalGameVersion"(id,"gameId",version,content) VALUES ('v','g',1,'{}');
      INSERT INTO "EducationalGameAttempt"(id,"studentId","courseId","versionId",presentation,score,status) VALUES ('run','sp','c','v','{}',4,'COMPLETE');
    `);
    for(const name of ['20261231100000_guardian_consent','20261231110000_adventure_paths','20270101100000_spatial_games','20270102100000_scene_games','20270103100000_game_studio'])await db.transaction(async tx=>tx.exec(await sql(name)));
    assert.equal((await db.query('SELECT * FROM "GameStudioRevision"')).rows.length,0);
    assert.deepEqual((await db.query('SELECT score,"stageId","stageOnly" FROM "EducationalGameAttempt" a JOIN "EducationalGameVersion" v ON v.id=a."versionId"')).rows,[{score:4,stageId:null,stageOnly:false}]);
    assert.deepEqual((await db.query('SELECT * FROM "AdventureMilestone"')).rows,[]);
  } finally {
    await db.close();
  }
});
