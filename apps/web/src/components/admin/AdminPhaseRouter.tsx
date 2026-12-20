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
const batchC = new Set(['game-city', 'game-builder', 'gamification', 'store', 'pets']);
export function AdminPhaseRouter({
  BatchA,
  BatchB,
  BatchC,
}: {
  BatchA: React.ComponentType;
  BatchB: React.ComponentType;
  BatchC: React.ComponentType;
}) {
  const screen = useSearchParams().get('screen') || '';
  return batchC.has(screen) ? <BatchC /> : batchB.has(screen) ? <BatchB /> : <BatchA />;
}
