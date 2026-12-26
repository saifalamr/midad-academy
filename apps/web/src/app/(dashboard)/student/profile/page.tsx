import StudentProfileStitch from '@/components/student-stitch/StudentProfileStitch';
export default async function StudentProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ settings?: string }>;
}) {
  const security = (await searchParams).settings === 'security';
  return <StudentProfileStitch key={String(security)} security={security} />;
}
