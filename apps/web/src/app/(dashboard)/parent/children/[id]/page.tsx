import ChildOverviewStitch from '@/components/parent-stitch/ChildOverviewStitch';
export default async function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; return <ChildOverviewStitch id={id} />; }
