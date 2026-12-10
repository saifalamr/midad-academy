import { PetEvolutionCelebration } from '@/components/rewards/CollectionStitch';
export default async function Page({ params }: { params: Promise<{ evolutionId: string }> }) { const { evolutionId } = await params; return <PetEvolutionCelebration evolutionId={evolutionId} />; }
