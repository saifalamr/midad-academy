import { prisma } from './prisma';

/** The first ordered lesson is open; subsequent lessons require the previous
 * completion when sequencing is enabled. Explicit approvals gate marked items. */
export async function getLessonAccess(studentId: string, contentId: string) {
  const content = await prisma.courseContent.findUnique({
    where: { id: contentId },
    include: { course: { select: { sequentialLessons: true } } },
  });
  if (!content) return false;
  const ownState = await prisma.learningState.findUnique({ where: { studentId_contentId: { studentId, contentId } }, select: { completedAt: true } });
  if (ownState?.completedAt) return true;
  if (content.requiresApproval) {
    const grant = await prisma.lessonUnlock.findUnique({ where: { studentId_contentId: { studentId, contentId } } });
    if (!grant) return false;
  }
  if (!content.course.sequentialLessons) return true;
  const previous = await prisma.courseContent.findFirst({
    where: { courseId: content.courseId, OR: [{ order: { lt: content.order } }, { order: content.order, id: { lt: content.id } }] },
    orderBy: [{ order: 'desc' }, { id: 'desc' }],
    select: { id: true },
  });
  if (!previous) return true;
  const state = await prisma.learningState.findUnique({ where: { studentId_contentId: { studentId, contentId: previous.id } } });
  return Boolean(state?.completedAt);
}
