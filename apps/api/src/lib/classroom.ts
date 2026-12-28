import {forSession} from '../lib/communication';
import type { Prisma } from '@prisma/client';
import { closeWhiteboardRoom, setDrawingPermission } from '../ws-server';
import { finalizeClassroomGames } from './finalize-classroom-game';

// The caller holds the course lock. Only the session actually completed may
// clear grants; a duplicate/delayed webhook must not affect the next classroom.
export async function completeClassroom(
  tx: Prisma.TransactionClient,
  courseId: string,
  sessionIds: string[]
) {
  const endedAt = new Date();
  const completed = await tx.classSession.updateMany({
    where: { id: { in: sessionIds }, courseId, status: 'LIVE' },
    data: { status: 'COMPLETED', endedAt },
  });
  if (!completed.count) return;
  const assignments=await tx.sessionHomework.findMany({where:{sessionId:{in:sessionIds},publishedAt:{not:null},session:{courseId,endedAt}}});
  for(const work of assignments)await forSession(tx,work.sessionId,'HOMEWORK',{date:work.dueAt?.toISOString()});
  const activeGames = await tx.teacherGameAssignment.findMany({ where: { sessionId: { in: sessionIds }, launchedAt: { not: null }, endedAt: null }, select: { id: true } });
  await finalizeClassroomGames(tx, activeGames.map(game => game.id));
  await tx.teacherGameAssignment.updateMany({
    where: { sessionId: { in: sessionIds }, launchedAt: { not: null }, endedAt: null },
    data: { endedAt },
  });
  await tx.classroomVisit.updateMany({
    where: { sessionId: { in: sessionIds }, leftAt: null },
    data: { leftAt: endedAt, exitSource: 'SESSION_END' },
  });
  await tx.sessionSpeakingPermission.deleteMany({ where: { sessionId: { in: sessionIds } } });
  await tx.sessionCameraRestriction.deleteMany({ where: { sessionId: { in: sessionIds } } });
  const grants = await tx.drawingPermission.findMany({ where: { courseId } });
  await tx.drawingPermission.deleteMany({ where: { courseId } });
  grants.forEach((grant) => setDrawingPermission(courseId, grant.userId, false));
  closeWhiteboardRoom(courseId);
}
