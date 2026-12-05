'use client';
import { useParams } from 'next/navigation';
import GamePlayStitch from '@/components/game-city/GamePlayStitch';
export default function GamePlayPage() {
  const { id } = useParams<{ id: string }>();
  return <GamePlayStitch gameId={id} />;
}
