import { CollectibleCardDetails } from '@/components/rewards/CollectionStitch';
export default async function Page({ params }: { params: Promise<{ cardId: string }> }) { const { cardId } = await params; return <CollectibleCardDetails cardId={cardId} />; }
