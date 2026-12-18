import { randomInt, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { parseGameContent, scoreGameAnswer, type EducationalGameContent } from './educational-games';

type ChoicePresentation = { kind: 'choice'; options: { token: string; optionId: string }[] };
type MatchPresentation = { kind: 'match'; pairs: { wordToken: string; imageToken: string; pairId: string }[]; wordOrder: string[]; imageOrder: string[]; cardOrder?: string[]; openTokens?: string[] };
type OrderPresentation = { kind: 'order'; tokens: { token: string; sourceId: string }[] };
export type GamePresentation = { items: Record<string, ChoicePresentation | MatchPresentation | OrderPresentation> };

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
    } else if ('tokens' in item) {
      items[item.id] = { kind: 'order', tokens: shuffle(item.tokens.map((token) => ({ token: randomUUID(), sourceId: token.id }))) };
    } else if ('pairs' in item) {
      const pairs = item.pairs.map((pair) => ({ wordToken: randomUUID(), imageToken: randomUUID(), pairId: pair.id }));
      items[item.id] = { kind: 'match', pairs, wordOrder: shuffle(pairs.map((pair) => pair.wordToken)), imageOrder: shuffle(pairs.map((pair) => pair.imageToken)), ...(content.type === 'MEMORY_MATCHING' ? { cardOrder: shuffle(pairs.flatMap((pair) => [pair.wordToken, pair.imageToken])), openTokens: [] } : {}) };
    }
  }
  return { items };
}

export function parsePresentation(value: unknown): GamePresentation {
  return z.object({ items: z.record(z.string(), z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('choice'), options: z.array(z.object({ token: z.string(), optionId: z.string() })) }),
    z.object({ kind: z.literal('match'), pairs: z.array(z.object({ wordToken: z.string(), imageToken: z.string(), pairId: z.string() })), wordOrder: z.array(z.string()), imageOrder: z.array(z.string()), cardOrder: z.array(z.string()).optional(), openTokens: z.array(z.string()).optional() }),
    z.object({ kind: z.literal('order'), tokens: z.array(z.object({ token: z.string(), sourceId: z.string() })) }),
  ])) }).parse(value) as GamePresentation;
}

export function presentGame(content: EducationalGameContent, presentation: GamePresentation, matchedTokens: Set<string> = new Set()) {
  return { type: content.type, items: content.items.map((item) => {
    const view = presentation.items[item.id];
    if ('options' in item && view?.kind === 'choice') {
      return { id: item.id, prompt: item.prompt, imageUrl: item.imageUrl ?? null, promptAudioUrl: item.promptAudioUrl ?? null, options: view.options.map(({ token, optionId }) => {
        const option = item.options.find((candidate) => candidate.id === optionId);
        if (!option) throw new Error('Invalid game presentation');
        return { token, label: option.label, description: option.description ?? null, imageUrl: option.imageUrl ?? null, audioUrl: option.audioUrl ?? null };
      }) };
    }
    if ('tokens' in item && view?.kind === 'order') {
      return { id: item.id, prompt: item.prompt, imageUrl: item.imageUrl ?? null, audioUrl: item.audioUrl ?? null, hint: item.hint ?? null, tokens: view.tokens.map(({ token, sourceId }) => {
        const source = item.tokens.find((candidate) => candidate.id === sourceId);
        if (!source) throw new Error('Invalid game presentation');
        return { token, text: source.text };
      }) };
    }
    if ('pairs' in item && view?.kind === 'match') {
      if (content.type === 'MEMORY_MATCHING' && 'front' in item.pairs[0]) {
        return { id: item.id, prompt: item.prompt, cards: (view.cardOrder ?? []).map((token) => {
          const pair = view.pairs.find((candidate) => candidate.wordToken === token || candidate.imageToken === token);
          const source = item.pairs.find((candidate) => candidate.id === pair?.pairId);
          if (!pair || !source || !('front' in source)) throw new Error('Invalid memory presentation');
          if (!view.openTokens?.includes(token) && !matchedTokens.has(token)) return { token, kind: null, label: null, imageUrl: null };
          return pair.wordToken === token ? { token, kind: 'word', label: source.front, imageUrl: null } : { token, kind: 'image', label: source.back, imageUrl: source.imageUrl ?? null };
        }) };
      }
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
  return content.items.reduce((total, item) => total + ('pairs' in item && (content.type === 'WORD_MATCHING' || content.type === 'MEMORY_MATCHING') ? item.pairs.length : 1), 0);
}

export function maxGameScore(content: EducationalGameContent) {
  return content.items.reduce((total, item) => total + item.points * ('pairs' in item && (content.type === 'WORD_MATCHING' || content.type === 'MEMORY_MATCHING') ? item.pairs.length : 1), 0);
}

export function revealMemoryCard(content: EducationalGameContent, presentation: GamePresentation, itemId: string, token: string) {
  if (content.type !== 'MEMORY_MATCHING') throw new Error('Not a memory game');
  const item = content.items.find((candidate) => candidate.id === itemId);
  const view = presentation.items[itemId];
  if (!item || view?.kind !== 'match' || !view.cardOrder?.includes(token)) throw new Error('Unknown memory card');
  const pair = view.pairs.find((candidate) => candidate.wordToken === token || candidate.imageToken === token);
  const source = item.pairs.find((candidate) => candidate.id === pair?.pairId);
  if (!pair || !source) throw new Error('Unknown memory card');
  const kind = pair.wordToken === token ? 'word' : 'image';
  const open = view.openTokens ?? [];
  const first = view.pairs.find((candidate) => candidate.wordToken === open[0] || candidate.imageToken === open[0]);
  const firstKind = first?.wordToken === open[0] ? 'word' : 'image';
  if (open.length >= 2 && !open.includes(token)) throw new Error('Resolve the open pair first');
  const openTokens = open.includes(token) ? open : open.length === 1 && firstKind === kind ? [token] : [...open, token];
  const next = { items: { ...presentation.items, [itemId]: { ...view, openTokens } } };
  return { presentation: next, card: { token, kind, label: kind === 'word' ? source.front : source.back, imageUrl: kind === 'image' ? source.imageUrl ?? null : null }, openTokens };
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
  if ('tokens' in item && view.kind === 'order' && content.type === 'SENTENCE_BUILDING') {
    const tokens = z.array(z.string().uuid()).parse(response);
    if (tokens.length !== view.tokens.length || new Set(tokens).size !== tokens.length) throw new Error('Incomplete sentence');
    const original = tokens.map((token) => view.tokens.find((candidate) => candidate.token === token)?.sourceId);
    if (original.some((sourceId) => !sourceId)) throw new Error('Unknown sentence token');
    const result = scoreGameAnswer(content, itemId, original);
    return { answerKey: itemId, response: { tokens }, ...result };
  }
  if ('pairs' in item && view.kind === 'match' && (content.type === 'WORD_MATCHING' || content.type === 'MEMORY_MATCHING')) {
    const pairResponse = z.object({ wordToken: z.string().uuid(), imageToken: z.string().uuid() }).strict().parse(response);
    const word = view.pairs.find((pair) => pair.wordToken === pairResponse.wordToken);
    const image = view.pairs.find((pair) => pair.imageToken === pairResponse.imageToken);
    if (!word || !image) throw new Error('Unknown match choice');
    if (content.type === 'MEMORY_MATCHING' && (view.openTokens?.length !== 2 || !view.openTokens.includes(pairResponse.wordToken) || !view.openTokens.includes(pairResponse.imageToken))) throw new Error('Flip both cards before matching');
    const correct = word.pairId === image.pairId;
    return { answerKey: content.type === 'MEMORY_MATCHING' && !correct ? `${itemId}:miss:${randomUUID()}` : `${itemId}:${pairResponse.wordToken}`, response: pairResponse, correct, points: correct ? item.points : 0 };
  }
  throw new Error('Unsupported game answer');
}
