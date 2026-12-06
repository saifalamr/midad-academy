'use client';
import { useParams } from 'next/navigation';
import GamePauseStitch from '@/components/game-city/GamePauseStitch';
export default function GamePausePage() { const { id } = useParams<{ id: string }>(); return <GamePauseStitch attemptId={id} />; }
