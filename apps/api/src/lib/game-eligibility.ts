type CourseLink = { courseId: string };
type GameLinks = {
  assignments: CourseLink[];
  teacherAssignments?: {
    studentId: string | null;
    session: CourseLink & { individualStudentId: string | null };
  }[];
};

// Every grant must match the same entitled world course. Stage paths
// use explicit game assignments; academic links never create a path grant.
export function eligibleGameCourses(
  game: GameLinks,
  links: CourseLink[],
  held: Set<string>,
  studentId?: string
) {
  const mapped = new Set(links.map((l) => l.courseId));
  const grants = game.assignments.map((l) => l.courseId);
  for (const { studentId: target, session } of game.teacherAssignments ?? []) {
    if (
      studentId &&
      (target === studentId || (!target && !session.individualStudentId)) &&
      (!session.individualStudentId || session.individualStudentId === studentId)
    )
      grants.push(session.courseId);
  }
  return [...new Set(grants.filter((id) => mapped.has(id) && held.has(id)))];
}
