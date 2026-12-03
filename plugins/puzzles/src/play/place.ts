/**
 * Where a new puzzle goes (#662): on a new page after the current one, or on the current page when
 * it is empty. It is one more choice of every game's view, kept with the game's last choices (#569).
 */
import {playCopy} from './copy';
import type {Place} from './pages';
import type {Choices, PuzzleOption} from './puzzle';

/** The choice's id among a game's choices; no game option uses it. */
export const PLACE_ID = 'place';

/** What the view knows of the current page: empty, holding something, or not read (#662). */
export type PageFill = 'empty' | 'full' | 'unread';

/** The placement choice, with «This Page» held back, with its reason, unless the current page is empty. */
export function placeOption(page: PageFill): PuzzleOption {
  return {
    id: PLACE_ID,
    title: playCopy['place.title'],
    initial: 'after',
    choices: [
      {value: 'after', label: playCopy['place.after']},
      {value: 'this', label: playCopy['place.this'], unavailable: page === 'empty' ? undefined : page === 'full' ? playCopy['place.notEmpty'] : playCopy['place.unread']},
    ],
  };
}

/** The place `choices` hold, «New Page After» unless they hold «This Page». */
export const placeOf = (choices: Choices): Place => (choices[PLACE_ID] === 'this' ? 'this' : 'after');
