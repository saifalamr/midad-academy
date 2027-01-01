'use client';
import { API_URL } from '@/lib/config';
export type StoreKind = 'AVATAR' | 'FRAME' | 'TITLE' | 'BACKGROUND' | 'NAME_EFFECT' | 'CELEBRATION' | 'PET' | 'PET_ACCESSORY' | 'CARD';
export type StoreItem = { roomSlot?:string; updatedAt?: string; incompatible?:boolean; id: string; kind: StoreKind; name: string; description: string; imageUrl: string | null; priceCoins: number | null; cosmeticItemId: string | null; allowedLevels: string[]; owned: boolean; locked: boolean };
export type Purchase = { id: string; itemId: string; priceCoins: number; refundedAt: string | null; item: StoreItem };
export type Hub = { student: { name: string; avatarUrl: string | null; level: string }; balances: { lifetimeXp: number; coins: number; coursePoints: number }; owned: { item: StoreItem }[]; history: { id: string; event: string; coins: number; xp: number; coursePoints: number }[] };
export async function rewardFetch(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem('token') ?? sessionStorage.getItem('token');
  return fetch(`${API_URL}/api/reward-store${path}`, { ...options, credentials: 'include', headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(token && token !== 'cookie' ? { Authorization: `Bearer ${token}` } : {}), ...options.headers } });
}
export async function rewardData<T>(path: string): Promise<T> { const response = await rewardFetch(path); const body = await response.json(); if (!response.ok) throw new Error(body.error || 'تعذر تحميل البيانات'); return body.data as T; }
export const asset = (url: string | null | undefined) => url || '/stitch/hero_mascot_art.png';

export const categories: { kind: StoreKind | 'ALL'; ar: string; en: string }[] = [
  { kind: 'ALL', ar: 'الكل', en: 'All' }, { kind: 'AVATAR', ar: 'الشخصيات', en: 'Avatars' }, { kind: 'FRAME', ar: 'الإطارات', en: 'Frames' }, { kind: 'BACKGROUND', ar: 'الخلفيات', en: 'Backgrounds' }, { kind: 'NAME_EFFECT', ar: 'تأثيرات الاسم', en: 'Name effects' }, { kind: 'TITLE', ar: 'الألقاب', en: 'Titles' }, { kind: 'CELEBRATION', ar: 'الاحتفالات', en: 'Celebrations' }, { kind: 'PET', ar: 'الرفقاء', en: 'Pets' }, { kind: 'PET_ACCESSORY', ar: 'إكسسوارات الرفيق', en: 'Pet accessories' }, { kind: 'CARD', ar: 'البطاقات', en: 'Cards' },
];
