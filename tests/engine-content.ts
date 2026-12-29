import type { EducationalGameType } from '@prisma/client';
const sun = '/stitch/lesson_sun_3d.png',
  book = '/stitch/placement_book.png';
const base = { points: 3, prompt: 'بَ', id: 'first' };
export const content = (type: EducationalGameType) => {
  if (type === 'MEMORY_MATCHING')
    return {
      ...base,
      pairs: [
        { id: 'a', front: 'شَمْس', back: 'شَمْس', imageUrl: sun },
        { id: 'b', front: 'كِتَاب', back: 'كِتَاب', imageUrl: book },
      ],
    };
  if (type === 'WORD_MATCHING')
    return {
      ...base,
      pairs: [
        { id: 'a', word: 'شَمْس', imageUrl: sun },
        { id: 'b', word: 'كِتَاب', imageUrl: book },
      ],
    };
  if (type === 'SENTENCE_BUILDING')
    return {
      ...base,
      imageUrl: sun,
      tokens: [
        { id: 'a', text: 'هَذِهِ' },
        { id: 'b', text: 'شَمْسٌ' },
      ],
      correctOrder: ['a', 'b'],
    };
  return {
    ...base,
    ...(type === 'LISTENING_SOUND' || type === 'VOWEL_MADD'
      ? { promptAudioUrl: '/stitch/test-only.wav' }
      : {}),
    options: [
      { id: 'a', label: 'بَ' },
      { id: 'b', label: 'بُ' },
    ],
    answerId: 'a',
  };
};

export function spatialFixture(type: 'LANGUAGE_MAZE' | 'WORD_RACING', variant = 0) {
  const race = type === 'WORD_RACING';
  const rows =
    variant === 0
      ? race
        ? ['S...E', '.#...', '...#.']
        : ['S...E', '##.##', '.....']
      : variant === 1
        ? race
          ? ['S.#..', '....E', '.#...']
          : ['S.#..', '....E', '.#...']
        : race
          ? ['..#..', 'S...E', '.#.#.']
          : ['.#...', 'S...E', '..#..'];
  const start = rows.join('').indexOf('S');
  const item = content(
    variant === 1 ? 'SENTENCE_BUILDING' : variant === 2 ? 'VOWEL_MADD' : 'LETTER_RECOGNITION'
  );
  return {
    type,
    items: [item],
    board: {
      rows,
      theme: 'oasis',
      checks: [{ at: start + 1, id: 'first', required: true }],
      gates: [{ at: variant === 1 ? 7 : start + 2, id: 'first' }],
      objects: [{ at: variant === 1 ? 8 : start + 3, label: 'ب', required: true }],
    },
  };
}

export function sceneFixture(type: 'INTERACTIVE_STORY' | 'TREASURE_HUNT', variant = 0) {
  const hunt = type === 'TREASURE_HUNT';
  const route = (to: string) => ({
    to,
    label: to === 'sea' ? 'الشاطئ' : 'الحديقة',
    en: to === 'sea' ? 'Beach' : 'Garden',
  });
  const make = (id: string, ending = true) => ({
    id,
    label: id === 'home' ? 'المرفأ' : route(id).label,
    en: id === 'home' ? 'Harbor' : route(id).en,
    chapter: 'الفصل ' + (id === 'home' ? '١' : '٢'),
    chapterEn: id === 'home' ? 'Departure' : 'Arrival',
    passage:
      id === 'home'
        ? 'وَجَدَتْ نُورٌ رِسَالَةً عِنْدَ الْمَاءِ.'
        : id === 'sea'
          ? 'وَصَلْنَا إِلَى الشَّاطِئِ.'
          : 'تَفَتَّحَتِ الأَزْهَارُ.',
    speaker: 'نور',
    review: true,
    ending,
    objects: [] as {
      id: string;
      label: string;
      en: string;
      clue: string;
      x: number;
      y: number;
      size: number;
      required: boolean;
      hidden?: boolean;
      item?: string;
      after?: string;
    }[],
    routes: [] as ReturnType<typeof route>[],
  });
  const single = hunt && variant === 0;
  const entry = make('home', single);
  entry.objects.push({
    id: 'note',
    label: 'رسالة',
    en: 'Letter',
    clue: 'مِفْتَاحُ البَابِ حَرْفٌ.',
    x: 19,
    y: 55,
    size: 18,
    required: true,
    item: 'first',
  });
  entry.objects.push({
    id: 'shell',
    label: 'صدفة',
    en: 'Shell',
    clue: 'بَحْر',
    x: 69,
    y: 51,
    size: 16,
    required: hunt,
    hidden: hunt,
    after: 'note',
  });
  const scenes = [entry],
    items = [content('LETTER_RECOGNITION')];
  if (!single) {
    entry.routes.push(route('garden'));
    const garden = make('garden');
    scenes.push(garden);
    if (variant === 1 && !hunt) {
      entry.routes.push(route('sea'));
      scenes.push(make('sea'));
    }
    if (variant === 2) {
      garden.objects.push({
        ...entry.objects[0],
        id: 'sun',
        item: 'second',
        label: 'شمس',
        en: 'Sun',
        clue: 'رَتِّبْ',
      });
      items.push({ ...content('SENTENCE_BUILDING'), id: 'second' });
      garden.ending = false;
      garden.routes.push(route('sea'));
      scenes.push(make('sea'));
    }
  }
  return { type, board: { entry: 'home', scenes }, items };
}
