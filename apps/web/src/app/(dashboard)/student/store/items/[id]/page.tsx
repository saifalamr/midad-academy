import RewardDetails from '@/components/rewards/RewardDetails';
export default async function RewardDetailsPage({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; return <RewardDetails itemId={id} />; }
