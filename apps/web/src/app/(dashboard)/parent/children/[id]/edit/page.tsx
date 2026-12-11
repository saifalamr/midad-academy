import ChildFormStitch from '@/components/parent-stitch/ChildFormStitch';
export default async function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; return <ChildFormStitch id={id} />; }
