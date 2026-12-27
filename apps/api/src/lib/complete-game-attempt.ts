import {checkAttempt} from './academic';
import type { Prisma } from '@prisma/client';

// Both independent and classroom play use the same one-time completion award.
export async function completeGameAttempt(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT id FROM "EducationalGameAttempt" WHERE id = ${id} FOR UPDATE`;
  const attempt = await tx.educationalGameAttempt.findUniqueOrThrow({
    where: { id }, include: { version: true },
  });
  if (attempt.status !== 'IN_PROGRESS') return { ...attempt, newlyCompleted: false };
  const score = (await tx.educationalGameAnswer.aggregate({ where: { attemptId: id }, _sum: { points: true } }))._sum.points ?? 0;
  const assignmentId=attempt.classroomAssignmentId;
  if(assignmentId)await tx.$queryRaw`SELECT id FROM "TeacherGameAssignment" WHERE id=${assignmentId} FOR UPDATE`;
  const row=assignmentId?await tx.teacherGameAssignment.findUniqueOrThrow({where:{id:assignmentId}}):null;
  const completedAt = new Date();
  const timing=assignmentId&&row?.mode==='HOMEWORK'?await checkAttempt(tx,{assignmentId},row,attempt.studentId,attempt.courseId,attempt.attemptNo,completedAt):{};
  await tx.educationalGameAttempt.update({ where: { id }, data: { status: 'COMPLETE', score, completedAt,...timing } });
  await tx.studentGameTimeInterval.updateMany({ where: { attemptId: id, endedAt: null }, data: { endedAt: completedAt } });
  const rule = await tx.rewardRule.findUnique({ where: { event: 'game_complete' } });
  const reward = attempt.version.rewardXp !== null
    ? { xp: attempt.version.rewardXp, coins: attempt.version.rewardCoins ?? 0, coursePoints: attempt.version.rewardCoursePoints ?? 0 }
    : rule?.enabled ? { xp: rule.xp, coins: rule.coins, coursePoints: rule.coursePoints } : null;
  let earned = { xp: 0, coins: 0, coursePoints: 0 };
  if (attempt.attemptNo===1 && reward && (reward.xp || reward.coins || reward.coursePoints)) {
    const inserted = await tx.studentRewardEvent.createMany({ data: {
      studentId: attempt.studentId, courseId: attempt.courseId, event: 'game_complete',
      sourceKey: `game_complete:${attempt.studentId}:${attempt.version.gameId}`, ...reward,
    }, skipDuplicates: true });
    if (inserted.count) {
      if (reward.xp) await tx.studentProfile.update({ where: { id: attempt.studentId }, data: { totalPoints: { increment: reward.xp } } });
      earned = reward;
    }
  }
  const completed = await tx.educationalGameAttempt.update({ where: { id }, data: {
    earnedXp: earned.xp, earnedCoins: earned.coins, earnedCoursePoints: earned.coursePoints,
  } });
  return { ...completed, newlyCompleted: true };
}
