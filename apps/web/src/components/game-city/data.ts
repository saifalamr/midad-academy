'use client';
import { useEffect, useState } from 'react';
import { API_URL } from '@/lib/config';

export type Game = { id: string; worldId: string; type: 'LETTER_RECOGNITION' | 'LISTENING_SOUND' | 'WORD_MATCHING' | 'SENTENCE_BUILDING' | 'VOWEL_MADD' | 'MEMORY_MATCHING'; title: string; description: string; imageUrl: string | null; difficulty: string | null; version: number; reward: ConfiguredReward | null; unlocked: boolean; assignedCourseId: string | null };
export type World = { id: string; slug: string; title: string; description: string; imageUrl: string | null; sortOrder: number; unlocked: boolean; lockReason: 'LEVEL' | 'COURSE' | null; requiredLevels: string[]; eligibleCourses: { id: string; title: string }[]; games: Game[] };
export type ConfiguredReward = { xp: number; coins: number; coursePoints: number };
export type Catalog = { student: { name: string; avatarUrl: string | null; level: string; lifetimeXp: number; coins: number }; worlds: World[]; challenges: { id: string; title: string; description: string; cadence: 'DAILY' | 'WEEKLY'; metric: string; target: number; progress: number; reward: ConfiguredReward | null; activeUntil: string }[]; leaderboard: { consented: boolean; entries: { studentId: string; firstName: string; xp: number }[] }; configuredReward: ConfiguredReward | null; academyTimeZone: string | null };
export type GameDetail = { id: string; worldId: string; worldTitle: string; type: Game['type']; title: string; description: string; imageUrl: string | null; difficulty: string | null; instructions: string; instructionAudioUrl: string | null; version: number; unlocked: boolean; configuredReward: ConfiguredReward | null };
export function gameFetch(path: string) {
  const token = localStorage.getItem('token') ?? sessionStorage.getItem('token');
  return fetch(`${API_URL}/api/game-city${path}`, { credentials: 'include', headers: token ? { Authorization: `Bearer ${token}` } : undefined });
}
export function useGameCatalog() {
  const [data, setData] = useState<Catalog | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { gameFetch('/catalog').then(async (response) => { const json = await response.json(); if (!response.ok) throw new Error(json.error || 'تعذر تحميل الألعاب'); setData(json.data); }).catch((reason) => setError(reason.message)); }, []);
  return { data, error };
}
export function useGameDetail(id: string) {
  const [data, setData] = useState<GameDetail | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { gameFetch(`/games/${encodeURIComponent(id)}`).then(async (response) => { const json = await response.json(); if (!response.ok) throw new Error(json.error || 'تعذر تحميل اللعبة'); setData(json.data); }).catch((reason) => setError(reason.message)); }, [id]);
  return { data, error };
}
