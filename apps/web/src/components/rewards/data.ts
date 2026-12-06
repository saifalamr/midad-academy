'use client';
import { API_URL } from '@/lib/config';
export type StoreKind = 'AVATAR' | 'FRAME' | 'TITLE' | 'BACKGROUND' | 'NAME_EFFECT' | 'CELEBRATION' | 'PET' | 'PET_ACCESSORY' | 'CARD';
export type StoreItem = { id: string; kind: StoreKind; name: string; description: string; imageUrl: string | null; priceCoins: number | null; cosmeticItemId: string | null; allowedLevels: string[]; owned: boolean; locked: boolean };
export type Purchase = { id: string; itemId: string; priceCoins: number; refundedAt: string | null; item: StoreItem };
export type Hub = { student: { name: string; avatarUrl: string | null; level: string }; balances: { lifetimeXp: number; coins: number; coursePoints: number }; owned: { item: StoreItem }[]; history: { id: string; event: string; coins: number; xp: number; coursePoints: number }[] };
export async function rewardFetch(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem('token') ?? sessionStorage.getItem('token');
  return fetch(`${API_URL}/api/reward-store${path}`, { ...options, credentials: 'include', headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(token && token !== 'cookie' ? { Authorization: `Bearer ${token}` } : {}), ...options.headers } });
}
export async function rewardData<T>(path: string): Promise<T> { const response = await rewardFetch(path); const body = await response.json(); if (!response.ok) throw new Error(body.error || 'تعذر تحميل البيانات'); return body.data as T; }
export const asset = (url: string | null | undefined) => url || '/stitch/hero_mascot_art.png';
