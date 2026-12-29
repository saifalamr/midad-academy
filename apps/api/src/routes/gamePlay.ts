import {mediaCheck} from '../lib/studio'
import {resolveMedia} from '../lib/studio-media'
import {page,cleared} from '../lib/scenes'
import {initial,action,ready} from '../lib/spatial'
import {readState,transition} from '../lib/spatial-transition'
import {allowedStage,lockWorld,recordProgress} from '../lib/adventure';
import {eligibleGameCourses} from '../lib/game-eligibility';
import {checkAttempt} from '../lib/academic';
import {httpError} from '../lib/access';
import {canParticipate, entitled } from '../lib/entitlement';
import { gameHomeworkRoutes, matchesHomework } from './gameHomework';
import type { FastifyInstance } from 'fastify';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { createPresentation, expectedAnswerCount, maxGameScore, parsePresentation, presentGame, revealMemoryCard, validatePresentedAnswer } from '../lib/game-play';
import { parseGameContent } from '../lib/educational-games';
import { assertIndependentGameTime, recordIndependentGameActivity } from '../lib/parent-game-time';
import { completeGameAttempt } from '../lib/complete-game-attempt';

const params = z.object({ id: z.string().cuid() });
async function lockParticipation(tx:Prisma.TransactionClient,attempt:{id:string;studentId:string;courseId:string;classroomAssignmentId:string|null;attemptNo:number}){
 const {id,studentId,courseId,classroomAssignmentId:assignmentId,attemptNo}=attempt;
 await tx.$queryRaw`SELECT id FROM "EducationalGameAttempt" WHERE id = ${id} FOR UPDATE`;
 if(!await canParticipate(tx,studentId,courseId))throw httpError(403,'Game unavailable');
 if(assignmentId){
   await tx.$queryRaw`SELECT id FROM "TeacherGameAssignment" WHERE id=${assignmentId} FOR UPDATE`;
   const row=await tx.teacherGameAssignment.findUniqueOrThrow({where:{id:assignmentId}});
   await checkAttempt(tx,{assignmentId},row,studentId,courseId,attemptNo);
 }
 return tx.educationalGameAttempt.findUniqueOrThrow({where:{id}});
}
const startBody = z.object({recover:z.boolean().optional(),restartId:z.string().cuid().optional(),stageKey:z.string().min(1).max(80).optional(),attemptNo:z.number().int().positive().optional(), courseId: z.string().cuid().optional(), assignmentId: z.string().cuid().optional() }).strict();
const answerBody = z.object({ itemId: z.string().min(1).max(80), response: z.unknown() }).strict();
const playableTypes = new Set(['LETTER_RECOGNITION', 'LISTENING_SOUND', 'WORD_MATCHING', 'SENTENCE_BUILDING', 'VOWEL_MADD', 'MEMORY_MATCHING','LANGUAGE_MAZE','WORD_RACING','INTERACTIVE_STORY','TREASURE_HUNT']);

export async function gamePlayRoutes(app: FastifyInstance) {
 app.addHook('preSerialization',async(req,reply,payload)=>{
 if(reply.statusCode>=400||!req.user||!/^\/api\/game-city\/(attempts\/|games\/[^/]+\/attempts|spatial\/preview)/.test(req.url))return payload
 reply.header('Cache-Control','private, no-store')
 return resolveMedia(payload,req.user.role==='ADMIN')
 })

  await gameHomeworkRoutes(app);
  async function studentId(userId: string) {
    return (await prisma.studentProfile.findUnique({ where: { userId }, select: { id: true, level: true } })) ?? null;
  }
  async function loadAttempt(id: string, userId: string) {
    const student = await studentId(userId);
    if (!student) return null;
    const attempt = await prisma.educationalGameAttempt.findFirst({ where: { id, studentId: student.id }, include: { stage:{select:{key:true}},version: { include: { game: { include: { world: { include: { courses: true } }, assignments: true, teacherAssignments: { include: { session: { select: { courseId: true, individualStudentId: true } } } } } } } }, answers: true } });
    if (!attempt) return null;
    if (attempt.classroomAssignmentId && !attempt.version.game.teacherAssignments.some(link =>
      link.id === attempt.classroomAssignmentId && matchesHomework(link, student.id, attempt.courseId))) return null;
    const eligible = await prisma.enrollment.findFirst({ where: { studentId: student.id, courseId: attempt.courseId, ...entitled() }, select: { id: true } });
    if (!eligible || !attempt.version.publishedAt || !attempt.version.game.world.publishedAt || !attempt.version.game.world.allowedLevels.includes(student.level) || !eligibleGameCourses(attempt.version.game,attempt.version.game.world.courses,new Set([attempt.courseId]),attempt.stageId?undefined:student.id).length) return null;
    if(attempt.stageId&&attempt.status==='IN_PROGRESS'){
      const stage=await prisma.adventureStage.findUniqueOrThrow({where:{id:attempt.stageId}})
      await allowedStage(prisma,attempt.version.game.worldId,student.id,stage.key)
    }
    if(attempt.classroomAssignmentId&&attempt.status==='IN_PROGRESS'){
      const link=attempt.version.game.teacherAssignments.find(a=>a.id===attempt.classroomAssignmentId)!;
      await checkAttempt(prisma,{assignmentId:link.id},link,student.id,attempt.courseId,attempt.attemptNo);
    }
    return attempt;
  }
  app.post<{ Params: { id: string } }>('/games/:id/attempts', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const { id } = params.parse(request.params);
    const { courseId, assignmentId,attemptNo,stageKey,recover,restartId } = startBody.parse(request.body ?? {});
    const student = await studentId(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    if(stageKey&&assignmentId)throw httpError(400,'Invalid assignment')
    const stageWorld=stageKey?await prisma.educationalGame.findUnique({where:{id},select:{worldId:true}}):null
    const stage=stageWorld&&stageKey?await allowedStage(prisma,stageWorld.worldId,student.id,stageKey):null
    const assigned=assignmentId?await prisma.teacherGameAssignment.findUnique({where:{id:assignmentId},select:{versionId:true,attempts:{where:{studentId:student.id},orderBy:{attemptNo:"asc"},select:{versionId:true},take:1}}}):null
    const pinned=assigned?.attempts[0]?.versionId??assigned?.versionId
    const game = await prisma.educationalGame.findUnique({ where: { id }, include: { world: { include: { courses: true } }, assignments: true, teacherAssignments: { include: { session: { select: { courseId: true, individualStudentId: true } } } }, versions: { where: { ...(stage?{id:stage.versionId}:{stageOnly:false,id:pinned??undefined}), publishedAt: { not: null } }, orderBy: { version: 'desc' }, take: 1 } } });
    if (!game || !game.world.publishedAt || !game.versions.length) return reply.code(404).send({ error: 'Game not found' });
    if (!playableTypes.has(game.type)) return reply.code(422).send({ error: 'This game template is not playable' });
    const enrollments = await prisma.enrollment.findMany({ where: { studentId: student.id, ...entitled() }, select: { courseId: true } });
    const allowedCourses = new Set(enrollments.map((row) => row.courseId));
    const eligibleCourses = eligibleGameCourses(game,game.world.courses,allowedCourses,stage?undefined:student.id);
    if (!game.world.allowedLevels.includes(student.level) || !eligibleCourses.length || (courseId && !eligibleCourses.includes(courseId))) return reply.code(403).send({ error: 'Game access requires an eligible level and active course' });
    const homework = game.teacherAssignments.find(link => link.id === assignmentId);
    if (assignmentId && (!homework || !matchesHomework(homework, student.id, courseId ?? homework.session.courseId) || !eligibleCourses.includes(homework.session.courseId)))
      return reply.code(404).send({ error: 'Homework not found' });
    // Phase 7 excludes assigned work from the independent play allowance.
    if (!homework) await assertIndependentGameTime(student.id);
    const content = parseGameContent(game.versions[0].content, game.type);
    const presentation = {...createPresentation(content),...('board' in content?{spatial:initial(content.board)}:{})};
    const grantCourseId=homework?.session.courseId ?? courseId ?? eligibleCourses[0];
    const attempt = await prisma.$transaction(async (tx) => {
      if((recover||'board' in content) && !assignmentId && !stageKey){
        // Serialize recovery across tabs, including a lost start response.
        await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id=${student.id} FOR UPDATE`
        const latest = await tx.educationalGameAttempt.findFirst({
          where:{studentId:student.id,stageId:null,classroomAssignmentId:null,
            courseId:{in:courseId?[courseId]:eligibleCourses},
            version:{gameId:id,stageOnly:false,publishedAt:{not:null}}},
          orderBy:[{startedAt:'desc'},{id:'desc'}]
        })
        if(latest?.status==='IN_PROGRESS' && latest.id!==restartId)return latest
        if(latest?.id===restartId && latest && !latest.pausedAt)throw httpError(409,'Pause before restarting')
      }
      if(stage&&stageKey){
       await lockWorld(tx,game.worldId)
       const currentWorld=await tx.educationalGameWorld.findFirst({where:{id:game.worldId,publishedAt:{not:null},allowedLevels:{has:student.level},courses:{some:{courseId:grantCourseId}}}})
       if(!currentWorld)throw httpError(403,'World unavailable')
       const current=await allowedStage(tx,game.worldId,student.id,stageKey)
       if(current.id!==stage.id)throw httpError(409,'Reload changed path')
       const active=await tx.educationalGameAttempt.findFirst({where:{studentId:student.id,courseId:grantCourseId,stage:{key:stageKey,path:{worldId:game.worldId}},status:'IN_PROGRESS',version:{publishedAt:{not:null}}}})
       if(active)return active
       await tx.adventureMilestone.createMany({data:[{worldId:game.worldId,studentId:student.id,scope:'entry',revision:(await tx.adventurePath.findUniqueOrThrow({where:{id:stage.pathId}})).revision}],skipDuplicates:true})
      }
      if (assignmentId) {
        // Serialize launches across tabs using the assignment/student unique relation.
        await tx.$queryRaw`SELECT id FROM "TeacherGameAssignment" WHERE id = ${assignmentId} FOR UPDATE`;
      }
      if(!await canParticipate(tx,student.id,grantCourseId)) throw httpError(403,'Game unavailable');
      if(assignmentId){
        const row=await tx.teacherGameAssignment.findUniqueOrThrow({where:{id:assignmentId}});
        const saved=await tx.educationalGameAttempt.findFirst({where:{classroomAssignmentId:assignmentId,studentId:student.id},orderBy:{attemptNo:'desc'}});
        if(saved&&(!attemptNo||attemptNo===saved.attemptNo))return saved;
        if((attemptNo??1)!==(saved?.attemptNo??0)+1|| (saved&&(!row.assessed||saved.status!=='COMPLETE'||saved.versionId!==game.versions[0].id||saved.maxScore!==maxGameScore(content))))throw httpError(409,'Incompatible retake');
        await checkAttempt(tx,{assignmentId},row,student.id,grantCourseId,attemptNo??1);
      }else if(attemptNo)throw httpError(400,'Assignment required');
      const created = await tx.educationalGameAttempt.create({ data: { stageId:stage?.id,attemptNo,studentId: student.id, classroomAssignmentId: assignmentId, courseId: grantCourseId, versionId: game.versions[0].id, maxScore: maxGameScore(content), presentation: presentation as unknown as Prisma.InputJsonValue } });
      if (!homework) await tx.studentGameTimeInterval.create({ data: { attemptId: created.id, startedAt: created.startedAt,lastActivity:created.startedAt } });
      return created;
    });
    if (assignmentId||stage||recover||'board' in content) {
      const saved = await loadAttempt(attempt.id, request.user.id);
      if (!saved) return reply.code(404).send({ error: 'Homework unavailable' });
      return reply.code(201).send(attemptView(saved));
    }
    return reply.code(201).send({ data: { attemptId: attempt.id, status: attempt.status, gameId: game.id, gameTitle: game.title, gameType: game.type, score: 0, maxScore: attempt.maxScore, content: presentGame(content, presentation), answers: [] } });
  });
  app.get<{ Params: { id: string } }>('/attempts/:id', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const { id } = params.parse(request.params);
    const attempt = await loadAttempt(id, request.user.id);
    if (!attempt) return reply.code(404).send({ error: 'Attempt not found' });
    if(!attempt.classroomAssignmentId && attempt.status==='IN_PROGRESS'&&!attempt.pausedAt)await assertIndependentGameTime(attempt.studentId);
    return attemptView(attempt);
  });
  app.post<{Params:{id:string}}>('/attempts/:id/activity',{preHandler:[app.authenticate]},async request=>{
    const {id}=params.parse(request.params);
    const attempt=await loadAttempt(id,request.user.id)
    if(!attempt||attempt.classroomAssignmentId||request.user.role!=='STUDENT')throw httpError(404,'Attempt unavailable')
    await assertIndependentGameTime(attempt.studentId)
    await prisma.$transaction(async tx=>{
      const current=await lockParticipation(tx,attempt)
      if(current.status!=='IN_PROGRESS'||current.pausedAt)throw httpError(409,'Attempt unavailable')
      await recordIndependentGameActivity(tx,id)
    })
    return {data:{active:true}}
  })
  function attemptView(attempt: NonNullable<Awaited<ReturnType<typeof loadAttempt>>>) {
    const content = parseGameContent(attempt.version.content, attempt.version.game.type);
    const matched = new Set(attempt.answers.filter((answer) => answer.correct).flatMap((answer) => { const response = answer.response as { wordToken?: string; imageToken?: string }; return [response.wordToken, response.imageToken].filter((token): token is string => Boolean(token)); }));
    return { data: { attemptId: attempt.id,...('board' in content?{...('scenes' in content.board?{scene:page(content.board,readState(attempt.presentation))}:{board:content.board}),state:readState(attempt.presentation)}:{}),stageKey:attempt.stage?.key, assignmentId: attempt.classroomAssignmentId, status: attempt.status, pausedAt: attempt.pausedAt, gameId: attempt.version.gameId, gameTitle: attempt.version.game.title, gameType: attempt.version.game.type, score: attempt.score, maxScore: attempt.maxScore, content: presentGame(content, parsePresentation(attempt.presentation), matched), answers: attempt.answers.map((answer) => ({ itemId: answer.itemId, response: answer.response, correct: answer.correct, points: answer.points })) } };
  }
  app.get<{ Params: { id: string } }>('/attempts/:id/result', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const { id } = params.parse(request.params);
    const student = await studentId(request.user.id);
    if (!student) return reply.code(404).send({ error: 'Student profile not found' });
    const attempt = await prisma.educationalGameAttempt.findFirst({ where: { id, studentId: student.id, status: 'COMPLETE' }, include: { stage:{select:{key:true}},version: { include: { game: true } }, answers: true } });
    if (!attempt) return reply.code(404).send({ error: 'Completed attempt not found' });
    const content = parseGameContent(attempt.version.content, attempt.version.game.type);
    // Mismatches already have distinct persisted answer rows. Keep pair points and
    // grades unchanged. Only the descriptive accuracy denominator changes.
    const memory = content.type === 'MEMORY_MATCHING';
    const total = 'board' in content ? attempt.answers.length+readState(attempt.presentation).misses : memory ? attempt.answers.length : expectedAnswerCount(content);
    const correct = attempt.answers.filter((answer) => answer.correct).length;
    const next = attempt.stageId||!attempt.version.game||!await canParticipate(prisma,student.id,attempt.courseId)?null:await prisma.educationalGame.findFirst({ where: {world:{publishedAt:{not:null},allowedLevels:{has:student.level},courses:{some:{courseId:attempt.courseId}}}, worldId: attempt.version.game.worldId, id: { not: attempt.version.gameId }, assignments: { some: { courseId: attempt.courseId } }, versions: { some: { stageOnly:false,publishedAt: { not: null } } } }, orderBy: { createdAt: 'asc' }, select: { id: true } });
    return { data: { attemptId: id,stageKey:attempt.stage?.key,worldId:attempt.version.game.worldId, assignmentId: attempt.classroomAssignmentId, gameId: attempt.version.gameId, gameTitle: attempt.version.game.title, score: attempt.score, maxScore: attempt.maxScore, correct, total, ...(memory ? {completedPairs:correct, requiredPairs:expectedAnswerCount(content), incorrect:total-correct, status:attempt.status} : {}), accuracy: total ? Math.round(correct / total * 100) : 0, earned: { xp: attempt.earnedXp, coins: attempt.earnedCoins, coursePoints: attempt.earnedCoursePoints }, nextGameId: next?.id ?? null, completedAt: attempt.completedAt } };
  });
  for (const action of ['pause', 'resume'] as const) app.post<{ Params: { id: string } }>(`/attempts/:id/${action}`, { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const { id } = params.parse(request.params);
    const attempt = await loadAttempt(id, request.user.id);
    if (!attempt) return reply.code(404).send({ error: 'Attempt not found' });
    if (action === 'resume' && !attempt.classroomAssignmentId) await assertIndependentGameTime(attempt.studentId);
    if (attempt.status !== 'IN_PROGRESS') return reply.code(409).send({ error: 'Attempt is complete' });
    const saved = await prisma.$transaction(async (tx) => {
      const current=await lockParticipation(tx,attempt);
      if (current.status !== 'IN_PROGRESS') return current;
      if (action === 'pause' && !current.pausedAt) {
        const now = new Date();
        await tx.studentGameTimeInterval.updateMany({ where: { attemptId: id, endedAt: null }, data: { endedAt: now } });
        return tx.educationalGameAttempt.update({ where: { id }, data: { pausedAt: now }, select: { pausedAt: true } });
      }
      if (action === 'resume' && current.pausedAt) {
        const now = new Date();
        if (!attempt.classroomAssignmentId) await tx.studentGameTimeInterval.create({ data: { attemptId: id, startedAt: now,lastActivity:now } });
        return tx.educationalGameAttempt.update({ where: { id }, data: { pausedAt: null }, select: { pausedAt: true } });
      }
      return current;
    });
    return { data: { attemptId: id, pausedAt: saved.pausedAt } };
  });
  app.post<{ Params: { id: string } }>('/attempts/:id/flip', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const { id } = params.parse(request.params);
    const { itemId, token } = z.object({ itemId: z.string().min(1).max(80), token: z.string().uuid() }).strict().parse(request.body);
    const attempt = await loadAttempt(id, request.user.id);
    if (!attempt) return reply.code(404).send({ error: 'Attempt not found' });
    if (!attempt.classroomAssignmentId) await assertIndependentGameTime(attempt.studentId);
    if (attempt.status !== 'IN_PROGRESS' || attempt.pausedAt) return reply.code(409).send({ error: 'Attempt is paused or complete' });
    const content = parseGameContent(attempt.version.content, attempt.version.game.type);

    return prisma.$transaction(async tx=>{
      const current=await lockParticipation(tx,attempt);
      if(current.status!=='IN_PROGRESS'||current.pausedAt)throw httpError(409,'Attempt is paused or complete');
      if(!attempt.classroomAssignmentId)await recordIndependentGameActivity(tx,id);
    const matches = await tx.educationalGameAnswer.findMany({where:{attemptId:id,correct:true},select:{response:true}})
    if(matches.some(({response})=>{
      const pair=response as {wordToken?:string,imageToken?:string}
      return pair.wordToken===token || pair.imageToken===token
    }))throw httpError(409,'Card already matched')
    let result: ReturnType<typeof revealMemoryCard>;
    try { result = revealMemoryCard(content, parsePresentation(current.presentation), itemId, token); }
    catch { throw httpError(400,'Invalid or unavailable card'); }
    await tx.educationalGameAttempt.update({ where: { id }, data: { presentation: result.presentation as unknown as Prisma.InputJsonValue } });
    return { data: { card: result.card, openTokens: result.openTokens } };
    });
  });
  // Admin simulation never touches a real attempt, grade, activity interval or reward.
  app.post('/spatial/preview',{preHandler:[app.authenticate]},async request=>{
    if(request.user.role!=='ADMIN')throw httpError(403,'Administrator required')
    const body=z.object({type:z.enum(['LANGUAGE_MAZE','WORD_RACING','INTERACTIVE_STORY','TREASURE_HUNT']),content:z.unknown(),presentation:z.unknown().optional(),action:action.optional()}).strict().parse(request.body)
    const config=parseGameContent(body.content,body.type)
    await mediaCheck(prisma,config,false)
    if(!('board' in config))throw httpError(400,'Invalid board')
    const simulation=body.action?transition(config,body.presentation,body.action):{presentation:{...createPresentation(config),spatial:initial(config.board)},answer:undefined}
    return {data:{...('scenes' in config.board?{scene:page(config.board,simulation.presentation.spatial)}:{board:config.board}),content:presentGame(config,simulation.presentation),presentation:simulation.presentation,state:simulation.presentation.spatial,correct:simulation.answer?.correct}}
  })
  app.post<{Params:{id:string}}>('/attempts/:id/spatial',{preHandler:[app.authenticate]},async request=>{
    if(request.user.role!=='STUDENT')throw httpError(403,'Student required')
    const {id}=params.parse(request.params)
    const body=action.parse(request.body)
    const attempt=await loadAttempt(id,request.user.id)
    if(!attempt)throw httpError(404,'Attempt unavailable')
    if(!attempt.classroomAssignmentId)await assertIndependentGameTime(attempt.studentId)
    const config=parseGameContent(attempt.version.content,attempt.version.game.type)
    if(!('board' in config))throw httpError(400,'Invalid game')
    return prisma.$transaction(async tx=>{
      const current=await lockParticipation(tx,attempt)
      if(current.status!=='IN_PROGRESS'||current.pausedAt)throw httpError(409,'Attempt unavailable')
      if(current.stageId){
        await lockWorld(tx,attempt.version.game.worldId)
        await allowedStage(tx,attempt.version.game.worldId,current.studentId,attempt.stage!.key)
      }
      const {presentation,answer}=transition(config,current.presentation,body)
      if(!current.classroomAssignmentId)await recordIndependentGameActivity(tx,id)
      if(answer?.correct)await tx.educationalGameAnswer.create({data:{attemptId:id,itemId:answer.answerKey,correct:true,response:answer.response,points:answer.points}})
      const score=current.score+(answer?.points??0)
      await tx.educationalGameAttempt.update({where:{id},data:{score,presentation:presentation as unknown as Prisma.InputJsonValue}})
      return {data:{...('scenes' in config.board?{scene:page(config.board,presentation.spatial)}:{}),state:presentation.spatial,correct:answer?.correct,score}}
    })
  })
  app.post<{ Params: { id: string } }>('/attempts/:id/answers', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const { id } = params.parse(request.params);
    const body = answerBody.parse(request.body);
    const attempt = await loadAttempt(id, request.user.id);
    if (!attempt) return reply.code(404).send({ error: 'Attempt not found' });
    if (!attempt.classroomAssignmentId) await assertIndependentGameTime(attempt.studentId);
    if (attempt.status !== 'IN_PROGRESS' || attempt.pausedAt) return reply.code(409).send({ error: 'Attempt is paused or complete' });
    const content = parseGameContent(attempt.version.content, attempt.version.game.type);

    if('board' in content)throw httpError(400,'Checkpoint action required')
    return prisma.$transaction(async tx=>{
      const current=await lockParticipation(tx,attempt);
      if(current.status!=='IN_PROGRESS'||current.pausedAt)throw httpError(409,'Attempt is paused or complete');
      if(!attempt.classroomAssignmentId)await recordIndependentGameActivity(tx,id);
    let evaluation: ReturnType<typeof validatePresentedAnswer>;
    try { evaluation = validatePresentedAnswer(content, parsePresentation(current.presentation), body.itemId, body.response); }
    catch { throw httpError(400,'Invalid answer choice'); }
    const inserted = await tx.educationalGameAnswer.createMany({ data: { attemptId: id, itemId: evaluation.answerKey, response: evaluation.response, correct: evaluation.correct, points: evaluation.points }, skipDuplicates: true });
    const saved = inserted.count ? evaluation : await tx.educationalGameAnswer.findUniqueOrThrow({ where: { attemptId_itemId: { attemptId: id, itemId: evaluation.answerKey } } });
    if (content.type === 'MEMORY_MATCHING') { const presentation = parsePresentation(current.presentation); const view = presentation.items[body.itemId]; if (view?.kind === 'match') { view.openTokens = []; await tx.educationalGameAttempt.update({ where: { id }, data: { presentation: presentation as unknown as Prisma.InputJsonValue } }); } }
    const aggregate = await tx.educationalGameAnswer.aggregate({ where: { attemptId: id, ...(content.type === 'MEMORY_MATCHING' ? { correct: true } : {}) }, _sum: { points: true }, _count: { itemId: true } });
    const score = aggregate._sum.points ?? 0;
    await tx.educationalGameAttempt.updateMany({ where: { id, status: 'IN_PROGRESS' }, data: { score } });
    const authored = content.items.find((item) => item.id === body.itemId);
    return { data: { itemId: evaluation.answerKey, correct: saved.correct, points: saved.points, score, answered: aggregate._count.itemId, total: expectedAnswerCount(content), ...(saved.correct && authored && 'options' in authored ? { feedbackMessage: authored.correctFeedback ?? null, replayLabel: authored.replayLabel ?? null } : {}) } };
    });
  });
  app.post<{ Params: { id: string } }>('/attempts/:id/complete', { preHandler: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== 'STUDENT') return reply.code(403).send({ error: 'Student access required' });
    const { id } = params.parse(request.params);
    z.object({}).strict().parse(request.body ?? {});
    const attempt = await loadAttempt(id, request.user.id);
    if (!attempt) return reply.code(404).send({ error: 'Attempt not found' });
    const content = parseGameContent(attempt.version.content, attempt.version.game.type);
    const answered = await prisma.educationalGameAnswer.count({ where: { attemptId: id, ...(content.type === 'MEMORY_MATCHING' ? { correct: true } : {}) } });
    if (attempt.pausedAt || (!('board' in content)&&answered !== expectedAnswerCount(content))) return reply.code(409).send({ error: 'Resume and answer every item before completing' });
    const result = await prisma.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "EducationalGameAttempt" WHERE id = ${id} FOR UPDATE`;
      if(!await canParticipate(tx,attempt.studentId,attempt.courseId))throw httpError(403,'Game unavailable');
      if(attempt.stageId){
        await lockWorld(tx,attempt.version.game.worldId)
        const stage=await tx.adventureStage.findUniqueOrThrow({where:{id:attempt.stageId}})
        await allowedStage(tx,attempt.version.game.worldId,attempt.studentId,stage.key)
      }
      const locked=await tx.educationalGameAttempt.findUniqueOrThrow({where:{id}})
      if(locked.pausedAt)throw httpError(409,'Resume first')
      if('board' in content){
        const state=readState(locked.presentation)
        if('scenes' in content.board){
 if(!content.board.scenes[state.at].ending||!cleared(content.board,state)||answered!==content.items.length)throw httpError(409,'Complete the scene first')
 }else if(content.board.rows.join('')[state.at]!=='E'||!ready(content.board,state))throw httpError(409,'Finish the course first')
      }
      const finished=await completeGameAttempt(tx,id);
      if(attempt.stageId&&finished.newlyCompleted){
        const worldId=attempt.version.game.worldId;
        await recordProgress(tx,worldId,attempt.studentId)
      }
      return finished;
    });
    return { data: { attemptId: id, status: 'COMPLETE', score: result.score, maxScore: attempt.maxScore, earned: result.newlyCompleted ? { xp: result.earnedXp, coins: result.earnedCoins, coursePoints: result.earnedCoursePoints } : { xp: 0, coins: 0, coursePoints: 0 } } };
  });
}
