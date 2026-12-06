import PurchaseCelebration from '@/components/rewards/PurchaseCelebration';
export default async function PurchaseCelebrationPage({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; return <PurchaseCelebration purchaseId={id} />; }
