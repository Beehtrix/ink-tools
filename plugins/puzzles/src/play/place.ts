/**
 * Where a new puzzle goes (#662): on a new page after the current one, or on the current page when
 * it is empty. It is one more choice of every game's view, kept with the game's last choices (#569).
 */
import {playCopy} from './copy';
import type {Place} from './pages';
import type {Choices, PuzzleOption} from './puzzle';

/** The choice's id among a game's choices; no game option uses it. */
export const PLACE_ID = 'place';

/** The placement choice, with «This page» held back unless the current page is `empty`. */
export function placeOption(empty: boolean): PuzzleOption {
  return {
    id: PLACE_ID,
    title: playCopy['place.title'],
    initial: 'after',
    choices: [
      {value: 'after', label: playCopy['place.after']},
      {value: 'this', label: playCopy['place.this'], unavailable: empty ? undefined : playCopy['place.notEmpty']},
    ],
  };
}

/** The place `choices` hold, «New page after» unless they hold «This page». */
export const placeOf = (choices: Choices): Place => (choices[PLACE_ID] === 'this' ? 'this' : 'after');
