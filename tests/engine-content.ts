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
