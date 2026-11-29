/** App.tsx only routes between the views, each in its own file under src/ (#626). */
import {readFileSync} from 'fs';
import {join} from 'path';

/** The root's size after the split; a view added back to it fails here. */
const ROOT_MAX_LINES = 160;

const root = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');

test('App.tsx stays a router: its one function is App, within its line cap', () => {
  expect(root.split('\n').length).toBeLessThanOrEqual(ROOT_MAX_LINES);
  expect(root.match(/^(?:export )?(?:default )?function \w+/gm)).toEqual(['export default function App']);
});
