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
