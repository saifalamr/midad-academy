'use client';
import { useSearchParams } from 'next/navigation';
const batchB = new Set([
  'curricula',
  'curriculum-builder',
  'content',
  'courses',
  'course-builder',
  'applications',
  'scheduling',
  'classrooms',
  'placement',
  'placement-builder',
]);
export function AdminPhaseRouter({
  BatchA,
  BatchB,
}: {
  BatchA: React.ComponentType;
  BatchB: React.ComponentType;
}) {
  const screen = useSearchParams().get('screen') || '';
  return batchB.has(screen) ? <BatchB /> : <BatchA />;
}
