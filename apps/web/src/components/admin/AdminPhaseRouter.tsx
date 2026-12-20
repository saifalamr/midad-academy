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
const batchD = new Set(['finance', 'payments', 'subscriptions', 'coupons']);
export function AdminPhaseRouter({
  BatchA,
  BatchB,
  BatchC,
  BatchD,
}: {
  BatchA: React.ComponentType;
  BatchB: React.ComponentType;
  BatchC: React.ComponentType;
  BatchD: React.ComponentType;
}) {
  const screen = useSearchParams().get('screen') || '';
  return batchD.has(screen) ? <BatchD /> : batchC.has(screen) ? <BatchC /> : batchB.has(screen) ? <BatchB /> : <BatchA />;
}
