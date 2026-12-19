import { Suspense } from 'react';
import { AdminBatchA } from '@/components/admin/AdminBatchA';
export default function AdminPage() { return <Suspense fallback={null}><AdminBatchA /></Suspense>; }
