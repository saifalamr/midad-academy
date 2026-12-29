'use client';
import type {Page} from './ScenePlay';
import type {Board,Position} from './SpatialBoard';
import { useEffect, useState } from 'react';
import { API_URL } from '@/lib/config';

export type Game = {timeLimited?:boolean; id: string; worldId: string; type: 'LETTER_RECOGNITION' | 'LISTENING_SOUND' | 'WORD_MATCHING' | 'SENTENCE_BUILDING' | 'VOWEL_MADD' | 'MEMORY_MATCHING' | 'LANGUAGE_MAZE' | 'WORD_RACING'|'INTERACTIVE_STORY'|'TREASURE_HUNT'; title: string; description: string; imageUrl: string | null; difficulty: string | null; version: number; reward: ConfiguredReward | null; unlocked: boolean; assignedCourseId: string | null };
export type World = {path?:{title:string;titleEn:string;description:string;descriptionEn:string;image:string}; id: string; slug: string; title: string; description: string; imageUrl: string | null; sortOrder: number; unlocked: boolean; levelAllowed: boolean; courseAllowed: boolean; lockReason: 'LEVEL' | 'COURSE' | null; requiredLevels: string[]; eligibleCourses: { id: string; title: string }[]; games: Game[] };
export type ConfiguredReward = { xp: number; coins: number; coursePoints: number };
export type Catalog = { student: { name: string; avatarUrl: string | null; level: string; lifetimeXp: number; coins: number }; worlds: World[]; challenges: { id: string; title: string; description: string; cadence: 'DAILY' | 'WEEKLY'; metric: string; target: number; progress: number; reward: ConfiguredReward | null; activeUntil: string }[]; leaderboard: { consented: boolean; entries: { isSelf: boolean; firstName: string; xp: number }[] }; configuredReward: ConfiguredReward | null; academyTimeZone: string | null };
export type GameDetail = { timeLimited?: boolean; id: string; worldId: string; worldTitle: string; type: Game['type']; title: string; description: string; imageUrl: string | null; difficulty: string | null; instructions: string; instructionAudioUrl: string | null; version: number; unlocked: boolean; configuredReward: ConfiguredReward | null };
export type PresentedChoice = { token: string; label: string; description?: string | null; imageUrl: string | null; audioUrl: string | null };
export type PresentedItem = { id: string; prompt: string; promptAudioUrl?: string | null; options?: PresentedChoice[]; words?: { token: string; label: string; audioUrl?: string | null }[]; images?: { token: string; imageUrl: string | null }[]; imageUrl?: string | null; audioUrl?: string | null; hint?: string | null; tokens?: { token: string; text: string }[]; cards?: { token: string; kind: 'word' | 'image' | null; label: string | null; imageUrl: string | null }[] };
export type GameAttempt = { scene?:Page;board?:Board;state?:Position;stageKey?:string; assignmentId?: string | null; attemptId: string; status: 'IN_PROGRESS' | 'COMPLETE' | 'ABANDONED'; pausedAt?: string | null; gameId: string; gameTitle: string; gameType: Game['type']; score: number; maxScore: number; content: { type: Game['type']; items: PresentedItem[] }; answers: { itemId: string; response: { token?: string; tokens?: string[]; wordToken?: string; imageToken?: string }; correct: boolean; points: number }[] };
export function gameFetch(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem('token') ?? sessionStorage.getItem('token');
  return fetch(`${API_URL}/api/game-city${path}`, { ...options, credentials: 'include', headers: { ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers } });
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

export type Challenge = { id: string; title: string; description: string; cadence: 'DAILY' | 'WEEKLY'; metric: 'GAMES_COMPLETED' | 'EARNED_XP'; worldId: string | null; eligibleCourseIds: string[]; target: number; progress: number; claimed: boolean; claimable: boolean; reward: { xp: number; coins: number; coursePoints: number } | null; endsAt: string };
export async function activeChallenges(signal?: AbortSignal): Promise<{
  timeZone: string | null;
  challenges: Challenge[];
}> {
  const response = await gameFetch('/challenges/active', { signal, cache: 'no-store' });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'تعذر تحميل التحديات');
  return body.data;
}
