import { Suspense } from 'react';
import { AdminBatchA } from '@/components/admin/AdminBatchA';
import { AdminBatchB } from '@/components/admin/AdminBatchB';
import { AdminBatchC } from '@/components/admin/AdminBatchC';
import { AdminBatchD } from '@/components/admin/AdminBatchD';
import { AdminBatchE } from '@/components/admin/AdminBatchE';
import { AdminPhaseRouter } from '@/components/admin/AdminPhaseRouter';
export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <AdminPhaseRouter BatchA={AdminBatchA} BatchB={AdminBatchB} BatchC={AdminBatchC} BatchD={AdminBatchD} BatchE={AdminBatchE} />
    </Suspense>
  );
}
