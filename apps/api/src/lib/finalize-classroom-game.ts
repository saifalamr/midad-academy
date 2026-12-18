import type { Prisma } from '@prisma/client';
import { parseGameContent } from './educational-games';
import { expectedAnswerCount } from './game-play';
import { completeGameAttempt } from './complete-game-attempt';

// A run may end with partial work. Only fully answered, verified attempts earn
// the existing game-complete award; the rest remain recorded as abandoned.
export async function finalizeClassroomGames(tx: Prisma.TransactionClient, assignmentIds: string[]) {
  for (const assignmentId of assignmentIds) {
    const attempts = await tx.educationalGameAttempt.findMany({
      where: { classroomAssignmentId: assignmentId, status: 'IN_PROGRESS' },
      include: { version: { include: { game: true } } },
    });
    for (const attempt of attempts) {
      const content = parseGameContent(attempt.version.content, attempt.version.game.type);
      const answered = await tx.educationalGameAnswer.count({ where: {
        attemptId: attempt.id,
        ...(content.type === 'MEMORY_MATCHING' ? { correct: true } : {}),
      } });
      if (answered >= expectedAnswerCount(content)) await completeGameAttempt(tx, attempt.id);
      else await tx.educationalGameAttempt.update({ where: { id: attempt.id }, data: { status: 'ABANDONED' } });
    }
  }
}
