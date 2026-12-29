import {studioRoutes} from './game-studio'
import {decision,mediaCheck,binding,invalid,validateGame} from '../lib/studio'
import {isDeepStrictEqual} from 'node:util'
import { audioLink, recordingHeader } from '../lib/studio-media'
import {adventureRoutes} from './adventure';
import {latest,lockWorld,validatePath} from '../lib/adventure';
import {independentGameUsage} from '../lib/parent-game-time';
import {eligibleGameCourses} from '../lib/game-eligibility';
import {participants} from '../lib/leaderboard';
import { entitled } from '../lib/entitlement';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { config } from '../config';
import { uploadToCloudinary } from './upload';
import bcrypt from 'bcryptjs';

const id = z.string().cuid();
const mediaUrl = z.string().max(2048).refine((value) => value.startsWith('https://') || value.startsWith('/stitch/'), 'Approved HTTPS or local media required');
const gameType = z.enum(['LETTER_RECOGNITION', 'LISTENING_SOUND', 'WORD_MATCHING', 'SENTENCE_BUILDING', 'VOWEL_MADD', 'MEMORY_MATCHING','LANGUAGE_MAZE','WORD_RACING','INTERACTIVE_STORY','TREASURE_HUNT']);
const worldInput = z.object({ slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80), title: z.string().trim().min(1).max(160), description: z.string().trim().min(1).max(1000), imageUrl: mediaUrl.nullable().optional(), sortOrder: z.number().int().min(0).optional(), allowedLevels: z.array(z.string().trim().min(1).max(80)).min(1).max(30), courseIds: z.array(id).min(1).max(100) }).strict();
const gameInput = z.object({ worldId: id, type: gameType, title: z.string().trim().min(1).max(160), description: z.string().trim().min(1).max(1000), imageUrl: mediaUrl.nullable().optional(), difficulty: z.string().trim().max(80).nullable().optional(), instructions: z.string().trim().min(1).max(2000), instructionAudioUrl: mediaUrl.nullable().optional() }).strict();
const versionInput = z.object({sources:z.array(binding).max(100).default([]),stageOnly:z.boolean().optional(), content: z.unknown(), reward: z.object({ xp: z.number().int().min(0), coins: z.number().int().min(0), coursePoints: z.number().int().min(0) }).strict().optional() }).strict();
const challengeInput = z.object({ title: z.string().trim().min(1).max(160), description: z.string().trim().min(1).max(1000), cadence: z.enum(['DAILY', 'WEEKLY']), metric: z.enum(['GAMES_COMPLETED', 'EARNED_XP']), target: z.number().int().positive(), rewardRuleEvent: z.string().regex(/^[a-z][a-z0-9_]{1,63}$/).nullable().optional(), worldId: id.nullable().optional(), activeFrom: z.coerce.date(), activeUntil: z.coerce.date() }).strict().refine((body) => body.activeUntil > body.activeFrom, 'End must follow start').refine((body) => body.metric !== 'EARNED_XP' || !body.worldId, 'Earned XP is an academy-wide metric');

export async function gameCityRoutes(app: FastifyInstance) {
  await app.register(studioRoutes,{prefix:"/studio"})
  const admin = (role: string) => role === 'ADMIN';
  adventureRoutes(app);
  app.get('/manage', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!admin(request.user.role)) return reply.code(403).send({ error: 'Administrator access required' });
    const [worlds, courses, games, audio] = await Promise.all([
      prisma.educationalGameWorld.findMany({ include: { courses: { select: { courseId: true } } }, orderBy: { sortOrder: 'asc' } }),
      prisma.course.findMany({ select: { id: true, title: true }, orderBy: { title: 'asc' } }),
      prisma.educationalGame.findMany({ select: { id: true, title: true, type: true, worldId: true, versions: { select: { version: true, publishedAt: true }, orderBy: { version: 'desc' }, take: 1 } }, orderBy: { createdAt: 'desc' } }),
      prisma.educationalGameAudioAsset.findMany({ select: { id: true, label: true, url: true, verifiedAt: true }, orderBy: { label: 'asc' } }),
    ]);
    return { data: { worlds, courses, games, audio } };
  });
  async function student(userId: string) { return prisma.studentProfile.findUnique({ where: { userId }, select: { id: true, level: true, totalPoints: true, user: { select: { name: true, avatarUrl: true } } } }); }
  async function studentCourses(studentId: string) { const rows = await prisma.enrollment.findMany({ where: { studentId, ...entitled() }, select: { courseId: true } }); return new Set(rows.map((row) => row.courseId)); }
  const versionSelect = { where: { stageOnly:false, publishedAt: { not: null } }, orderBy: { version: 'desc' as const }, take: 1, select: { id: true, version: true, publishedAt: true, rewardXp: true, rewardCoins: true, rewardCoursePoints: true } };
  const worldInclude = { courses: { select: { courseId: true, course: { select: { title: true } } } }, games: { include: { versions: versionSelect, assignments: { select: { courseId: true } }, teacherAssignments: { select: { studentId: true, session: { select: { courseId: true, individualStudentId: true } } } } }, orderBy: { createdAt: 'asc' as const } } };
  app.get('/catalog', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const profile = await student(request.user.id);
    if (!profile) return reply.code(404).send({ error: 'Student profile not found' });
    const courses = await studentCourses(profile.id);
    const worlds = await prisma.educationalGameWorld.findMany({ where: { publishedAt: { not: null } }, include: {...worldInclude,paths:{select:{metadata:true},orderBy:{revision:"desc"},take:1}}, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] });
    const {exhausted}=await independentGameUsage(profile.id);
    const assignedCourse=(game:typeof worlds[number]['games'][number],world:typeof worlds[number])=>eligibleGameCourses(game,world.courses,courses,profile.id)[0]??null;
    const owned = worlds.map((world) => {
      const levelAllowed = world.allowedLevels.includes(profile.level);
      const courseAllowed = world.courses.some((link) => courses.has(link.courseId));
      const path=world.paths[0]?.metadata as {world?:{published:boolean,title:string,titleEn:string,description:string,descriptionEn:string,image:string}}|undefined;
      return { path:path?.world?.published?path.world:null,id: world.id, slug: world.slug, title: world.title, description: world.description, imageUrl: world.imageUrl, sortOrder: world.sortOrder, unlocked: levelAllowed && courseAllowed, levelAllowed, courseAllowed, requiredLevels: world.allowedLevels, eligibleCourses: world.courses.map((link) => ({ id: link.courseId, title: link.course.title })),
        lockReason: !levelAllowed ? 'LEVEL' : !courseAllowed ? 'COURSE' : null,
        games: world.games.filter((game) => game.versions.length).map((game) => ({ id: game.id, worldId: world.id, type: game.type, title: game.title, description: game.description, imageUrl: game.imageUrl, difficulty: game.difficulty, version: game.versions[0].version, reward: game.versions[0].rewardXp === null ? null : { xp: game.versions[0].rewardXp, coins: game.versions[0].rewardCoins ?? 0, coursePoints: game.versions[0].rewardCoursePoints ?? 0 }, timeLimited:exhausted,unlocked: !exhausted && levelAllowed && courseAllowed && Boolean(assignedCourse(game,world)), assignedCourseId: assignedCourse(game,world) })) };
    });
    const [settings, rewardTotals, consent, rewardRule] = await Promise.all([
      prisma.gameCitySettings.findUnique({ where: { id: 'academy' } }),
      prisma.studentRewardEvent.aggregate({ where: { studentId: profile.id }, _sum: { coins: true } }),
      participants(undefined,profile.id),
      prisma.rewardRule.findUnique({ where: { event: 'game_complete' } }),
    ]);
    const now = new Date();
    const activeChallenges = settings?.timeZone ? await prisma.educationalGameChallenge.findMany({ where: { publishedAt: { not: null }, activeFrom: { lte: now }, activeUntil: { gt: now } }, select: { id: true, title: true, description: true, cadence: true, metric: true, target: true, worldId: true, rewardRuleEvent: true, activeFrom: true, activeUntil: true }, take: 4 }) : [];
    const challenges = (await Promise.all(activeChallenges.map(async (challenge) => {
      if (challenge.worldId && !owned.some((world) => world.id === challenge.worldId && world.unlocked)) return null;
      const [{ start, end }] = challenge.cadence === 'DAILY'
        ? await prisma.$queryRaw<{ start: Date; end: Date }[]>`SELECT date_trunc('day', now() AT TIME ZONE ${settings!.timeZone!}) AT TIME ZONE ${settings!.timeZone!} AS start, (date_trunc('day', now() AT TIME ZONE ${settings!.timeZone!}) + interval '1 day') AT TIME ZONE ${settings!.timeZone!} AS "end"`
        : await prisma.$queryRaw<{ start: Date; end: Date }[]>`SELECT date_trunc('week', now() AT TIME ZONE ${settings!.timeZone!}) AT TIME ZONE ${settings!.timeZone!} AS start, (date_trunc('week', now() AT TIME ZONE ${settings!.timeZone!}) + interval '1 week') AT TIME ZONE ${settings!.timeZone!} AS "end"`;
      const window = { gte: new Date(Math.max(start.getTime(), challenge.activeFrom.getTime())), lt: new Date(Math.min(end.getTime(), challenge.activeUntil.getTime())) };
      const progress = challenge.metric === 'GAMES_COMPLETED'
        ? await prisma.educationalGameAttempt.count({ where: { attemptNo:1,studentId: profile.id, status: 'COMPLETE', completedAt: window, ...(challenge.worldId ? { version: { game: { worldId: challenge.worldId } } } : {}) } })
        : (await prisma.studentRewardEvent.aggregate({ where: { studentId: profile.id, createdAt: window }, _sum: { xp: true } }))._sum.xp ?? 0;
      const legacyXp = challenge.metric === 'EARNED_XP' ? (await prisma.pointTransaction.aggregate({ where: { studentId: profile.id, createdAt: window }, _sum: { points: true } }))._sum.points ?? 0 : 0;
      const reward = challenge.rewardRuleEvent ? await prisma.rewardRule.findUnique({ where: { event: challenge.rewardRuleEvent } }) : null;
      return { ...challenge, progress: Math.min(progress + legacyXp, challenge.target), reward: reward?.enabled ? { xp: reward.xp, coins: reward.coins, coursePoints: reward.coursePoints } : null };
    }))).filter((challenge): challenge is NonNullable<typeof challenge> => Boolean(challenge));
    let entries: { studentId: string; firstName: string; xp: number }[] = [];
    if (settings?.timeZone) {
      const [{ start }] = await prisma.$queryRaw<{ start: Date }[]>`SELECT date_trunc('week', now() AT TIME ZONE ${settings.timeZone}) AT TIME ZONE ${settings.timeZone} AS start`;
      const consenting = await participants();
      if (consenting.length) {
        const ids = consenting.map((row) => row.studentId);
        const [earned, legacy] = await Promise.all([
          prisma.studentRewardEvent.groupBy({ by: ['studentId'], where: { studentId: { in: ids }, createdAt: { gte: start } }, _sum: { xp: true } }),
          prisma.pointTransaction.groupBy({ by: ['studentId'], where: { studentId: { in: ids }, createdAt: { gte: start } }, _sum: { points: true } }),
        ]);
        const totals = new Map(ids.map((id) => [id, 0]));
        for (const row of earned) totals.set(row.studentId, (totals.get(row.studentId) ?? 0) + (row._sum.xp ?? 0));
        for (const row of legacy) totals.set(row.studentId, (totals.get(row.studentId) ?? 0) + (row._sum.points ?? 0));
        entries = consenting.map((row) => ({ studentId: row.studentId, firstName: row.student.user.name.trim().split(/\s+/)[0], xp: totals.get(row.studentId) ?? 0 })).filter((row) => row.xp > 0).sort((a, b) => b.xp - a.xp || a.studentId.localeCompare(b.studentId)).slice(0, 3);
      }
    }
    return { data: { student: { name: profile.user.name, avatarUrl: profile.user.avatarUrl, level: profile.level, lifetimeXp: profile.totalPoints, coins: rewardTotals._sum.coins ?? 0 }, worlds: owned, challenges, leaderboard: { consented: Boolean(consent.length), entries:entries.map(({studentId,firstName,xp})=>({firstName,xp,isSelf:studentId===profile.id})) }, configuredReward: rewardRule?.enabled ? { xp: rewardRule.xp, coins: rewardRule.coins, coursePoints: rewardRule.coursePoints } : null, academyTimeZone: settings?.timeZone ?? null } };
  });
  app.get<{ Params: { id: string } }>('/games/:id', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const profile = await student(request.user.id);
    if (!profile) return reply.code(404).send({ error: 'Student profile not found' });
    const game = await prisma.educationalGame.findUnique({ where: { id: request.params.id }, include: { world: { include: { courses: true } }, versions: versionSelect, assignments: true, teacherAssignments: { include: { session: { select: { courseId: true, individualStudentId: true } } } } } });
    if (!game || !game.versions.length || !game.world.publishedAt) return reply.code(404).send({ error: 'Game not found' });
    const courses = await studentCourses(profile.id);
    const {exhausted}=await independentGameUsage(profile.id);
    const unlocked = !exhausted && game.world.allowedLevels.includes(profile.level) && eligibleGameCourses(game,game.world.courses,courses,profile.id).length>0;
    const rewardRule = await prisma.rewardRule.findUnique({ where: { event: 'game_complete' } });
    const versionReward = game.versions[0].rewardXp === null ? null : { xp: game.versions[0].rewardXp, coins: game.versions[0].rewardCoins ?? 0, coursePoints: game.versions[0].rewardCoursePoints ?? 0 };
    return { data: { id: game.id, worldId: game.worldId, worldTitle: game.world.title, type: game.type, title: game.title, description: game.description, imageUrl: game.imageUrl, difficulty: game.difficulty, instructions: game.instructions, timeLimited:exhausted,instructionAudioUrl: unlocked ? game.instructionAudioUrl : null, version: game.versions[0].version, unlocked, configuredReward: versionReward ?? (rewardRule?.enabled ? { xp: rewardRule.xp, coins: rewardRule.coins, coursePoints: rewardRule.coursePoints } : null) } };
  });
  app.post('/worlds', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!admin(request.user.role)) return reply.code(403).send({ error: 'Administrator access required' });
    const body = worldInput.parse(request.body);
    const courseCount = await prisma.course.count({ where: { id: { in: body.courseIds } } });
    if (courseCount !== new Set(body.courseIds).size) return reply.code(400).send({ error: 'Unknown course' });
    const { courseIds, ...data } = body;
    const world = await prisma.educationalGameWorld.create({ data: { ...data, courses: { create: [...new Set(courseIds)].map((courseId) => ({ courseId })) } } });
    return reply.code(201).send({ data: world });
  });
  app.patch<{ Params: { id: string } }>('/worlds/:id', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!admin(request.user.role)) return reply.code(403).send({ error: 'Administrator access required' });
    const body = worldInput.partial().parse(request.body);
    const { courseIds, ...data } = body;
    if (courseIds) { const count = await prisma.course.count({ where: { id: { in: courseIds } } }); if (count !== new Set(courseIds).size) return reply.code(400).send({ error: 'Unknown course' }); }
    const world = await prisma.$transaction(async tx=>{
    const id=request.params.id;
    await lockWorld(tx,id);
    if(courseIds)await validatePath(tx,id,await latest(tx,id),courseIds);
    return tx.educationalGameWorld.update({ where: { id: request.params.id }, data: { ...data, ...(courseIds ? { courses: { deleteMany: {}, create: [...new Set(courseIds)].map((courseId) => ({ courseId })) } } : {}) } });
    });
    return { data: world };
  });
  app.post<{ Params: { id: string } }>('/worlds/:id/publish', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!admin(request.user.role)) return reply.code(403).send({ error: 'Administrator access required' });
    const world = await prisma.educationalGameWorld.findUnique({ where: { id: request.params.id }, include: { courses: true } });
    if (!world) return reply.code(404).send({ error: 'World not found' });
    if (!world.allowedLevels.length || !world.courses.length) return reply.code(400).send({ error: 'Configure levels and courses first' });
    return { data: await prisma.educationalGameWorld.update({ where: { id: world.id }, data: { publishedAt: new Date() } }) };
  });
  app.post('/games', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!admin(request.user.role)) return reply.code(403).send({ error: 'Administrator access required' });
    const body = gameInput.parse(request.body);
    if (body.instructionAudioUrl && !await prisma.educationalGameAudioAsset.findFirst({ where: { url: body.instructionAudioUrl, verifiedAt: { not: null } }, select: { id: true } })) return reply.code(400).send({ error: 'Verified instruction audio required' });
    return reply.code(201).send({ data: await prisma.educationalGame.create({ data: { ...body, createdById: request.user.id } }) });
  });
  app.post<{ Params: { id: string } }>('/games/:id/versions', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!admin(request.user.role)) return reply.code(403).send({ error: 'Administrator access required' });
    const game = await prisma.educationalGame.findUnique({ where: { id: request.params.id }, include: { versions: { orderBy: { version: 'desc' }, take: 1 } } });
    if (!game) return reply.code(404).send({ error: 'Game not found' });
    const body = versionInput.parse(request.body);
    const parsed=validateGame(body.content,game.type)
 const refs=new Set(await mediaCheck(prisma,parsed,false))
 for(const link of body.sources){
 const source=await prisma.gameStudioRevision.findUnique({where:{id:link.revisionId}})
 if(!source||source.status!=='PUBLISHED')invalid('Publish source first / انشر المصدر أولاً')
 if(source.kind==='ACTIVITY'){
 const item=validateGame(source.payload).items[0]
 if(!parsed.items.some(i=>i.id===link.itemId&&isDeepStrictEqual(i,{...item,id:i.id})))invalid('Activity changed / تغير النشاط')
 }else if(source.kind==='TEXT'){
 const text=(source.payload as {text:string}).text
 const contains=(v:unknown):boolean=>v===text||!!v&&typeof v==='object'&&Object.values(v).some(contains)
 if(!contains(parsed))invalid('Text changed / تغير النص')
 }else if(source.kind!=='CONFIG'||!isDeepStrictEqual(source.payload,parsed))invalid('Configuration changed / تغير الإعداد')
 refs.add(source.id)
 }
 const version=(game.versions[0]?.version??0)+1
 return reply.code(201).send({data:await prisma.educationalGameVersion.create({data:{gameId:game.id,version,content:parsed,stageOnly:body.stageOnly,rewardXp:body.reward?.xp,rewardCoins:body.reward?.coins,rewardCoursePoints:body.reward?.coursePoints,
 studio:{create:{authorId:request.user.id,title:game.title,category:game.type,kind:'GAME',family:game.id,revision:version,metadata:{},payload:parsed,sources:{create:[...refs].map(sourceId=>({sourceId}))}}}
 },include:{studio:true}})})
  });
  app.post<{ Params: { id: string; version: string } }>('/games/:id/versions/:version/publish', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!admin(request.user.role)) return reply.code(403).send({ error: 'Administrator access required' });
    const version = await prisma.educationalGameVersion.findUnique({ where: { gameId_version: { gameId: request.params.id, version: z.coerce.number().int().positive().parse(request.params.version) } }, include: { game: true } });
    if (!version) return reply.code(404).send({ error: 'Version not found' });
    if(version.publishedAt)return {data:version}
 const parsed=validateGame(version.content,version.game.type)
 await mediaCheck(prisma,parsed,true)
 return {data:await prisma.$transaction(async tx=>{
 const row=await tx.gameStudioRevision.findUnique({where:{versionId:version.id}})
 if(!row||row.status!=='APPROVED'||!isDeepStrictEqual(row.payload,version.content))invalid('Approved version required / يلزم اعتماد الإصدار')
 await decision(tx,row,request.user.id,'PUBLISHED','Game publication')
 return tx.educationalGameVersion.update({where:{id:version.id,publishedAt:null},data:{publishedAt:new Date()}})
 })}
  });
  app.post<{ Params: { id: string; courseId: string } }>('/games/:id/assignments/:courseId', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!['ADMIN', 'TEACHER'].includes(request.user.role)) return reply.code(403).send({ error: 'Staff access required' });
    const [course, game] = await Promise.all([
      prisma.course.findUnique({ where: { id: request.params.courseId }, select: { teacher: { select: { userId: true } } } }),
      prisma.educationalGame.findUnique({ where: { id: request.params.id }, select: { worldId: true, versions: { where: { publishedAt: { not: null } }, take: 1, select: { id: true } } } }),
    ]);
    if (!course || !game) return reply.code(404).send({ error: 'Game or course not found' });
    if (request.user.role === 'TEACHER' && course.teacher.userId !== request.user.id) return reply.code(403).send({ error: 'Course access required' });
    if (!game.versions.length || !await prisma.educationalGameWorldCourse.findUnique({ where: { worldId_courseId: { worldId: game.worldId, courseId: request.params.courseId } } })) return reply.code(400).send({ error: 'Published game and eligible world course required' });
    return { data: await prisma.educationalGameAssignment.upsert({ where: { gameId_courseId: { gameId: request.params.id, courseId: request.params.courseId } }, create: { gameId: request.params.id, courseId: request.params.courseId, assignedById: request.user.id }, update: {} }) };
  });
  app.post('/audio', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!admin(request.user.role)) return reply.code(403).send({ error: 'Administrator access required' });
    const body = z.object({ label: z.string().trim().min(1).max(160), url: mediaUrl }).strict().parse(request.body);
    if (!audioLink(body.url)) invalid('Use a verified HTTPS audio reference')
    return reply.code(201).send({ data: await prisma.educationalGameAudioAsset.create({ data: { ...body, uploadedById: request.user.id } }) });
  });
  app.post('/audio/upload', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!admin(request.user.role)) return reply.code(403).send({ error: 'Administrator access required' });
    if (!config.CLOUDINARY_CLOUD_NAME || !config.CLOUDINARY_API_KEY || !config.CLOUDINARY_API_SECRET) return reply.code(503).send({ error: 'Audio storage is not configured' });
    const file = await request.file();
    if (!file || !['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/webm', 'audio/mp4'].includes(file.mimetype)) return reply.code(400).send({ error: 'Upload a supported pronunciation audio file' });
    let result;
    const bytes = await file.toBuffer();
    if (file.file.truncated || !recordingHeader(bytes, file.mimetype)) return reply.code(400).send({ error: 'Invalid recording' });
    try { result = await uploadToCloudinary(bytes, 'arabic-platform/game-pronunciation'); }
    catch (error) { request.log.error({ err: error }, 'Game audio upload failed'); return reply.code(502).send({ error: 'Audio upload failed' }); }
    if (result.resource_type !== 'video' || result.video || !result.audio || !(result.duration > 0) || !result.secure_url) return reply.code(502).send({ error: 'Storage did not accept an audio file' });
    return reply.code(201).send({ data: await prisma.educationalGameAudioAsset.create({ data: { label: file.filename.slice(0, 160), url: result.secure_url, uploadedById: request.user.id } }) });
  });
  app.post<{ Params: { id: string } }>('/audio/:id/verify', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!admin(request.user.role)) return reply.code(403).send({ error: 'Administrator access required' });
    return { data: await prisma.educationalGameAudioAsset.update({ where: { id: request.params.id }, data: { verifiedById: request.user.id, verifiedAt: new Date() } }) };
  });
  app.put('/settings', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!admin(request.user.role)) return reply.code(403).send({ error: 'Administrator access required' });
    const body = z.object({ timeZone: z.string().min(1).max(100).refine((value) => { try { new Intl.DateTimeFormat('en', { timeZone: value }); return true; } catch { return false; } }, 'Valid IANA time zone required') }).strict().parse(request.body);
    return { data: await prisma.gameCitySettings.upsert({ where: { id: 'academy' }, create: { id: 'academy', ...body }, update: body }) };
  });
  app.get('/manage/challenges', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!admin(request.user.role)) return reply.code(403).send({ error: 'Administrator access required' });
    const [settings, challenges, worlds] = await Promise.all([
      prisma.gameCitySettings.findUnique({ where: { id: 'academy' } }),
      prisma.educationalGameChallenge.findMany({ orderBy: { activeFrom: 'desc' }, take: 50 }),
      prisma.educationalGameWorld.findMany({ where: { publishedAt: { not: null } }, select: { id: true, title: true } }),
    ]);
    return { data: { timeZone: settings?.timeZone ?? null, challenges, worlds } };
  });
  app.post('/challenges', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!admin(request.user.role)) return reply.code(403).send({ error: 'Administrator access required' });
    const body = challengeInput.parse(request.body);
    if (!await prisma.gameCitySettings.findFirst({ where: { id: 'academy', timeZone: { not: null } }, select: { id: true } })) return reply.code(400).send({ error: 'Configure academy timezone first' });
    return reply.code(201).send({ data: await prisma.educationalGameChallenge.create({ data: body }) });
  });
  app.post<{ Params: { id: string } }>('/challenges/:id/publish', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (!admin(request.user.role)) return reply.code(403).send({ error: 'Administrator access required' });
    const challenge = await prisma.educationalGameChallenge.findUnique({ where: { id: id.parse(request.params.id) } });
    if (!challenge) return reply.code(404).send({ error: 'Challenge not found' });
    if (!await prisma.gameCitySettings.findFirst({ where: { id: 'academy', timeZone: { not: null } }, select: { id: true } })) return reply.code(400).send({ error: 'Configure academy timezone first' });
    if (challenge.worldId && !await prisma.educationalGameWorld.findFirst({ where: { id: challenge.worldId, publishedAt: { not: null } }, select: { id: true } })) return reply.code(400).send({ error: 'Published world required' });
    if (challenge.rewardRuleEvent && !await prisma.rewardRule.findFirst({ where: { event: challenge.rewardRuleEvent, enabled: true }, select: { event: true } })) return reply.code(400).send({ error: 'Enabled reward rule required' });
    return { data: await prisma.educationalGameChallenge.update({ where: { id: challenge.id }, data: { publishedAt: challenge.publishedAt ?? new Date() } }) };
  });
  app.put<{ Params: { studentId: string } }>('/leaderboard-consent/:studentId', { preHandler: [app.authenticate], config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } }, async (request, reply) => {
    if (request.user.role !== 'PARENT') return reply.code(403).send({ error: 'Parent access required' });
    const body = z.object({ consent: z.boolean(), pin: z.string().regex(/^\d{6}$/).optional() }).strict().parse(request.body);
    const child = await prisma.studentProfile.findFirst({ where: { id: request.params.studentId, parent: { userId: request.user.id } }, select: { id: true } });
    if (!child) return reply.code(404).send({ error: 'Linked child not found' });
    const security = await prisma.parentSecurity.findFirst({ where: { parent: { userId: request.user.id } } });
    if (security && (!body.pin || !(await bcrypt.compare(body.pin, security.pinHash)))) return reply.code(403).send({ error: 'Parent PIN required' });
    return { data: await prisma.studentLeaderboardConsent.upsert({ where: { studentId: child.id }, create: { studentId: child.id, parentUserId: request.user.id, consentedAt: body.consent ? new Date() : null }, update: { parentUserId: request.user.id, consentedAt: body.consent ? new Date() : null } }) };
  });
}
