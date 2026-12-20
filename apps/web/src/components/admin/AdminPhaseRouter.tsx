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
const batchE = new Set(['requests', 'communication', 'notifications', 'reports', 'audit', 'academy-settings']);
export function AdminPhaseRouter({
  BatchA,
  BatchB,
  BatchC,
  BatchD,
  BatchE,
}: {
  BatchA: React.ComponentType;
  BatchB: React.ComponentType;
  BatchC: React.ComponentType;
  BatchD: React.ComponentType;
  BatchE: React.ComponentType;
}) {
  const params = useSearchParams();
  const screen = params.get('screen') || (params.get('section') === 'courses' ? 'courses' : '');
  return batchE.has(screen) ? <BatchE /> : batchD.has(screen) ? <BatchD /> : batchC.has(screen) ? <BatchC /> : batchB.has(screen) ? <BatchB /> : <BatchA />;
}
