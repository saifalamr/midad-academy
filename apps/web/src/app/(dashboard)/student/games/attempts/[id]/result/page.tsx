'use client';
import { useParams } from 'next/navigation';
import GameCompletionStitch from '@/components/game-city/GameCompletionStitch';
export default function GameResultPage() { const { id } = useParams<{ id: string }>(); return <GameCompletionStitch attemptId={id} />; }
