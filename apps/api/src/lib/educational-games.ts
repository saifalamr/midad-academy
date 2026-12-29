import {book,validateBook} from './scenes'
import { boardSchema,validateBoard } from './spatial';
import { z } from 'zod';

const mediaUrl = z.string().max(2048).refine((url) => url.startsWith('https://') || url.startsWith('/stitch/'), 'Approved HTTPS or local media required');
const id = z.string().trim().min(1).max(80);
const prompt = z.string().trim().min(1).max(1000);
const choice = z.object({ id, label: prompt, description: prompt.optional(), imageUrl: mediaUrl.optional(), audioUrl: mediaUrl.optional() }).strict();
const common = { id, prompt, points: z.number().int().min(1).max(1000) };
const choiceItem = z.object({ ...common, imageUrl: mediaUrl.optional(), options: z.array(choice).min(2).max(8), answerId: id, promptAudioUrl: mediaUrl.optional(), correctFeedback: prompt.optional(), replayLabel: prompt.optional() }).strict().refine((item) =>
  new Set(item.options.map((option) => option.id)).size === item.options.length && item.options.some((option) => option.id === item.answerId),
  'Answers must reference a distinct option');
const matchingItem = z.object({ ...common, pairs: z.array(z.object({ id, word: prompt, imageUrl: mediaUrl, audioUrl: mediaUrl.optional() }).strict()).min(2).max(8) }).strict().refine((item) => new Set(item.pairs.map((pair) => pair.id)).size === item.pairs.length, 'Match pair IDs must be unique');
const sentenceItem = z.object({ ...common, imageUrl: mediaUrl, audioUrl: mediaUrl.optional(), hint: prompt.optional(), tokens: z.array(z.object({ id, text: prompt }).strict()).min(2).max(12), correctOrder: z.array(id).min(2).max(12), acceptedOrders: z.array(z.array(id).min(2).max(12)).optional() }).strict().refine((item) =>
  item.tokens.length === item.correctOrder.length && new Set(item.tokens.map((token) => token.id)).size === item.tokens.length &&
  [item.correctOrder, ...(item.acceptedOrders ?? [])].every(order =>
    order.length === item.tokens.length && new Set(order).size === order.length &&
    order.every(tokenId => item.tokens.some(token => token.id === tokenId))),
  'The correct order must include each token exactly once');
const memoryItem = z.object({ ...common, pairs: z.array(z.object({ id, front: prompt, back: prompt, imageUrl: mediaUrl }).strict()).min(2).max(12) }).strict().refine((item) => new Set(item.pairs.map((pair) => pair.id)).size === item.pairs.length, 'Memory pair IDs must be unique');
const checkpointChoice=z.object({...choiceItem.innerType().shape,activity:z.enum(['LISTENING_SOUND','VOWEL_MADD']).optional()}).strict().refine(i=>!i.activity||!!i.promptAudioUrl,'Audio required').refine(({activity:_activity,...value})=>choiceItem.safeParse(value).success,'Invalid option')
const activities=z.array(z.union([checkpointChoice,sentenceItem])).min(1).max(40)
const content = z.discriminatedUnion('type', [
  z.object({type:z.literal('INTERACTIVE_STORY'),items:activities,board:book}).strict(),z.object({type:z.literal('TREASURE_HUNT'),items:activities,board:book}).strict(),
  z.object({type:z.literal('LANGUAGE_MAZE'),items:activities,board:boardSchema}).strict(),
  z.object({type:z.literal('WORD_RACING'),items:activities,board:boardSchema}).strict(),
  z.object({ type: z.literal('LETTER_RECOGNITION'), items: z.array(choiceItem).min(1).max(100) }).strict(),
  z.object({ type: z.literal('LISTENING_SOUND'), items: z.array(choiceItem.refine((item) => Boolean(item.promptAudioUrl), 'Verified prompt audio required')).min(1).max(100) }).strict(),
  z.object({ type: z.literal('WORD_MATCHING'), items: z.array(matchingItem).min(1).max(100) }).strict(),
  z.object({ type: z.literal('SENTENCE_BUILDING'), items: z.array(sentenceItem).min(1).max(100) }).strict(),
  z.object({ type: z.literal('VOWEL_MADD'), items: z.array(choiceItem.refine((item) => Boolean(item.promptAudioUrl), 'Verified prompt audio required')).min(1).max(100) }).strict(),
  z.object({ type: z.literal('MEMORY_MATCHING'), items: z.array(memoryItem).min(1).max(100) }).strict(),
]);
export type EducationalGameContent = z.infer<typeof content>;
export function parseGameContent(value: unknown, expectedType: EducationalGameContent['type']) {
  const parsed = content.parse(value);
  if (parsed.type !== expectedType) throw new Error('Game type does not match its content');
  if (new Set(parsed.items.map((item) => item.id)).size !== parsed.items.length) throw new Error('Game item IDs must be unique');
  if ('board' in parsed&&'scenes' in parsed.board) validateBook(parsed.board,parsed.items.map(i=>i.id),parsed.type==='TREASURE_HUNT')
  else if ('board' in parsed&&'rows' in parsed.board) validateBoard(parsed.board,parsed.items.map(item=>item.id),parsed.type==='WORD_RACING')
  return parsed;
}
// Answer validation stays on the server; clients never submit scores or correct answers.
export function scoreGameAnswer(game: EducationalGameContent, itemId: string, response: unknown) {
  const item = game.items.find((entry) => entry.id === itemId);
  if (!item) throw new Error('Unknown game item');
  let correct = false;
  if ('tokens' in item) {
    const answer = z.array(id).parse(response);
    const sentence = item as z.infer<typeof sentenceItem>;
    correct = [sentence.correctOrder, ...(sentence.acceptedOrders ?? [])].some(
      order => order.length === answer.length && order.every((token, i) => token === answer[i])
    );
  } else if (game.type === 'WORD_MATCHING' || game.type === 'MEMORY_MATCHING') {
    const answer = z.record(id, id).parse(response);
    const pairs = (item as z.infer<typeof matchingItem> | z.infer<typeof memoryItem>).pairs;
    correct = Object.keys(answer).length === pairs.length && pairs.every((pair) => answer[pair.id] === pair.id);
  } else {
    correct = id.parse(response) === (item as z.infer<typeof choiceItem>).answerId;
  }
  return { correct, points: correct ? item.points : 0 };
}
