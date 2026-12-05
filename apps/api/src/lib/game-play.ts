import { randomInt, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { parseGameContent, scoreGameAnswer, type EducationalGameContent } from './educational-games';

type ChoicePresentation = { kind: 'choice'; options: { token: string; optionId: string }[] };
type MatchPresentation = { kind: 'match'; pairs: { wordToken: string; imageToken: string; pairId: string }[]; wordOrder: string[]; imageOrder: string[] };
export type GamePresentation = { items: Record<string, ChoicePresentation | MatchPresentation> };

function shuffle<T>(values: T[]): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function createPresentation(content: EducationalGameContent): GamePresentation {
  const items: GamePresentation['items'] = {};
  for (const item of content.items) {
    if ('options' in item) {
      items[item.id] = { kind: 'choice', options: shuffle(item.options.map((option) => ({ token: randomUUID(), optionId: option.id }))) };
    } else if ('pairs' in item) {
      const pairs = item.pairs.map((pair) => ({ wordToken: randomUUID(), imageToken: randomUUID(), pairId: pair.id }));
      items[item.id] = { kind: 'match', pairs, wordOrder: shuffle(pairs.map((pair) => pair.wordToken)), imageOrder: shuffle(pairs.map((pair) => pair.imageToken)) };
    }
  }
  return { items };
}

export function parsePresentation(value: unknown): GamePresentation {
  return z.object({ items: z.record(z.string(), z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('choice'), options: z.array(z.object({ token: z.string(), optionId: z.string() })) }),
    z.object({ kind: z.literal('match'), pairs: z.array(z.object({ wordToken: z.string(), imageToken: z.string(), pairId: z.string() })), wordOrder: z.array(z.string()), imageOrder: z.array(z.string()) }),
  ])) }).parse(value) as GamePresentation;
}

export function presentGame(content: EducationalGameContent, presentation: GamePresentation) {
  return { type: content.type, items: content.items.map((item) => {
    const view = presentation.items[item.id];
    if ('options' in item && view?.kind === 'choice') {
      return { id: item.id, prompt: item.prompt, promptAudioUrl: item.promptAudioUrl ?? null, options: view.options.map(({ token, optionId }) => {
        const option = item.options.find((candidate) => candidate.id === optionId);
        if (!option) throw new Error('Invalid game presentation');
        return { token, label: option.label, imageUrl: option.imageUrl ?? null, audioUrl: option.audioUrl ?? null };
      }) };
    }
    if ('pairs' in item && view?.kind === 'match') {
      return { id: item.id, prompt: item.prompt, words: view.wordOrder.map((token) => {
        const pair = view.pairs.find((candidate) => candidate.wordToken === token);
        const source = item.pairs.find((candidate) => candidate.id === pair?.pairId);
        if (!source) throw new Error('Invalid game presentation');
        return { token, label: 'word' in source ? source.word : source.front, audioUrl: 'audioUrl' in source ? source.audioUrl ?? null : null };
      }), images: view.imageOrder.map((token) => {
        const pair = view.pairs.find((candidate) => candidate.imageToken === token);
        const source = item.pairs.find((candidate) => candidate.id === pair?.pairId);
        if (!source) throw new Error('Invalid game presentation');
        return { token, imageUrl: 'imageUrl' in source ? source.imageUrl : null };
      }) };
    }
    throw new Error('Invalid game presentation');
  }) };
}

export function expectedAnswerCount(content: EducationalGameContent) {
  return content.items.reduce((total, item) => total + ('pairs' in item && content.type === 'WORD_MATCHING' ? item.pairs.length : 1), 0);
}

export function maxGameScore(content: EducationalGameContent) {
  return content.items.reduce((total, item) => total + item.points * ('pairs' in item && content.type === 'WORD_MATCHING' ? item.pairs.length : 1), 0);
}

export function validatePresentedAnswer(content: EducationalGameContent, presentation: GamePresentation, itemId: string, response: unknown) {
  const item = content.items.find((candidate) => candidate.id === itemId);
  const view = presentation.items[itemId];
  if (!item || !view) throw new Error('Unknown game item');
  if ('options' in item && view.kind === 'choice') {
    const token = z.string().uuid().parse(response);
    const original = view.options.find((option) => option.token === token);
    if (!original) throw new Error('Unknown answer choice');
    const result = scoreGameAnswer(content, itemId, original.optionId);
    return { answerKey: itemId, response: { token }, ...result };
  }
  if ('pairs' in item && view.kind === 'match' && content.type === 'WORD_MATCHING') {
    const pairResponse = z.object({ wordToken: z.string().uuid(), imageToken: z.string().uuid() }).strict().parse(response);
    const word = view.pairs.find((pair) => pair.wordToken === pairResponse.wordToken);
    const image = view.pairs.find((pair) => pair.imageToken === pairResponse.imageToken);
    if (!word || !image) throw new Error('Unknown match choice');
    return { answerKey: `${itemId}:${pairResponse.wordToken}`, response: pairResponse, correct: word.pairId === image.pairId, points: word.pairId === image.pairId ? item.points : 0 };
  }
  throw new Error('Unsupported game answer');
}
