'use client';
import { useState } from 'react';
import { useStudentLanguage } from '../student-stitch/localization';
import type { Catalog, Game } from './data';
import { GameCityShell } from './GameCityShell';

const tones = [
  { head: 'bg-pastel-mint', text: 'text-on-pastel-mint' },
  { head: 'bg-pastel-butter', text: 'text-on-pastel-butter' },
  { head: 'bg-pastel-peach', text: 'text-on-pastel-peach' },
  { head: 'bg-soft-blue', text: 'text-primary-navy' },
  { head: 'bg-pastel-lavender', text: 'text-on-pastel-lavender' },
];
type Filter = 'ALL' | 'LETTERS' | 'LISTENING' | 'WORDS';
const matches = (game: Game, filter: Filter) => filter === 'ALL' || (filter === 'LETTERS' && game.type === 'LETTER_RECOGNITION') || (filter === 'LISTENING' && ['LISTENING_SOUND', 'VOWEL_MADD'].includes(game.type)) || (filter === 'WORDS' && ['WORD_MATCHING', 'SENTENCE_BUILDING'].includes(game.type));
export default function GameLibraryStitch({ data, worldId }: { data: Catalog; worldId?: string }) {
  const english = useStudentLanguage();
  const [filter, setFilter] = useState<Filter>('ALL');
  const games = data.worlds.filter((world) => !worldId || world.id === worldId).flatMap((world) => world.games.map((game) => ({ ...game, world })));
  const visible = games.filter((game) => matches(game, filter));
  const filters: { id: Filter; ar: string; en: string }[] = [{ id: 'ALL', ar: `الكل (${games.length})`, en: `All (${games.length})` }, { id: 'LETTERS', ar: 'الحروف', en: 'Letters' }, { id: 'LISTENING', ar: 'الاستماع', en: 'Listening' }, { id: 'WORDS', ar: 'الكلمات والجمل', en: 'Words & sentences' }];
  return <GameCityShell catalog={data}><main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-xl">
    <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md"><div><h1 data-design-text-token="headline-lg" className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface">{english ? 'Game Library' : 'مكتبة الألعاب'}</h1><p className="font-body text-body-md text-light-on-surface-variant">{english ? 'Choose a game by skill or level.' : 'اختر لعبتك المفضلة حسب المهارة أو المستوى.'}</p></div><div className="flex flex-wrap items-center gap-gutter-xs">{filters.map((item) => <button key={item.id} type="button" onClick={() => setFilter(item.id)} aria-pressed={filter === item.id} className={`min-h-11 px-gutter-lg rounded-full font-label text-label-sm ${filter === item.id ? 'bg-primary-navy text-light-on-primary' : 'bg-soft-blue text-primary-navy'}`}>{english ? item.en : item.ar}</button>)}</div></section>
    <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">{visible.map((game, index) => { const tone = tones[index % tones.length]; return <article key={game.id} className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-xl overflow-hidden border border-light-outline-variant/50 flex flex-col justify-between h-full"><div><div className={`${tone.head} p-gutter-md flex flex-col gap-gutter-xs`}>{(game.imageUrl || game.world.imageUrl) ? <img src={game.imageUrl || game.world.imageUrl || ''} alt={game.title} className="w-full h-40 object-cover rounded-md" /> : <div className="w-full h-40 rounded-md bg-light-surface-container-lowest flex items-center justify-center"><span className="material-symbols-outlined text-[48px]" aria-hidden="true">sports_esports</span></div>}<div className="flex items-center justify-between"><span className={`px-gutter-sm py-0.5 rounded-full bg-light-surface-container-lowest ${tone.text} font-label text-label-sm`}>{game.unlocked ? game.difficulty || (english ? 'Available' : 'متاحة') : (english ? 'Locked' : 'مقفلة')}</span>{(game.reward ?? data.configuredReward)?.xp ? <span className={`font-label text-label-sm ${tone.text} tabular-nums`}>+{(game.reward ?? data.configuredReward)?.xp} XP</span> : null}</div></div><div className="p-gutter-lg flex flex-col gap-1"><h2 className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">{game.title}</h2><p className="font-body text-label-sm text-light-on-surface-variant">{game.description}</p></div></div><div className="px-gutter-lg pb-gutter-lg"><a href={game.unlocked ? `/student/games/${game.id}` : `/student/games/worlds?world=${encodeURIComponent(game.worldId)}`} className={`w-full min-h-12 rounded-full font-label text-label-lg inline-flex items-center justify-center ${game.unlocked ? 'bg-primary-gold text-deep-navy shadow-[0_3px_0_#C9810B]' : 'bg-light-surface-container-highest text-light-on-surface-variant'}`}>{game.unlocked ? (english ? 'View game' : 'عرض اللعبة') : (english ? 'Unlock requirements' : 'متطلبات الفتح')}</a></div></article>; })}{!visible.length && <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-xl p-gutter-xl border border-light-outline-variant/50"><p className="font-body text-body-md">{english ? 'No published games in this category yet.' : 'لا توجد ألعاب منشورة في هذا التصنيف بعد.'}</p></div>}</section>
  </main></GameCityShell>;
}
