import { z } from 'zod';
import { httpError } from './access';
import type { EducationalGameContent } from './educational-games';
import { parsePresentation, validatePresentedAnswer } from './game-play';
import { type action, coast, move, spatialState } from './spatial';

export const readState = (data: unknown) => z.object({ spatial: spatialState }).parse(data).spatial;
export function transition(
  content: Extract<EducationalGameContent, { board: unknown }>,
  raw: unknown,
  body: z.infer<typeof action>
) {
  const state = readState(raw);
  const view = parsePresentation(raw);
  if (body.revision !== state.revision) throw httpError(409, 'Restore progress / استعد التقدم');
  const { board } = content;
  let answer: ReturnType<typeof validatePresentedAnswer> | undefined;
  if (body.kind === 'move') move(board, state, body.steps, content.type === 'WORD_RACING');
  else {
    if (
      !board.checks.some((c) => c.at === state.at && c.id === body.itemId) ||
      state.solved.includes(body.itemId)
    )
      throw httpError(409, 'Unavailable checkpoint / محطة غير متاحة');
    try {
      answer = validatePresentedAnswer(content, view, body.itemId, body.response);
    } catch {
      throw httpError(400, 'Invalid answer / إجابة غير صالحة');
    }
    if (answer.correct) {
      state.solved.push(body.itemId);
      if (content.type === 'WORD_RACING') coast(board, state);
    } else state.misses++;
  }
  state.revision++;
  return { presentation: { ...view, spatial: state }, answer };
}
