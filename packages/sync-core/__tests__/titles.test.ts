import {
  TABLET_TITLE_MAX,
  UNTITLED,
  createTodoistProvider,
  cutText,
  fromTodoist,
  parentLabel,
  readTabletTitle,
  sameName,
  serviceName,
  syncTasks,
  tabletTitle,
  toTodoistBody,
  updateBody,
} from '../src';
import type {DeviceTask, DeviceTaskStore, RemoteTask, TaskContent, TaskProvider} from '../src';

const parts = {name: 'Pagar com milhas', priority: 1};

describe('the tablet title (#680)', () => {
  test("shows the owner's example", () => {
    expect(tabletTitle({name: 'Pagar com milhas', priority: 4, parent: 'Comprar passagem', recurring: true, comments: 1, attachments: 2}))
      .toBe('!!! Comprar passagem ❯ Pagar com milhas 🔁 💬1 📎2');
  });

  test('priority: P1 to P3 as 3 to 1 marks, P4 as nothing', () => {
    expect([4, 3, 2, 1].map(priority => tabletTitle({...parts, priority}))).toEqual([
      '!!! Pagar com milhas',
      '!! Pagar com milhas',
      '! Pagar com milhas',
      'Pagar com milhas',
    ]);
  });

  test('parent: whole words until 8 characters, never past 16', () => {
    expect(parentLabel('Comprar passagem aérea')).toBe('Comprar passagem');
    expect(parentLabel('Organizar a casa')).toBe('Organizar');
    expect(parentLabel('Ir ao mercado amanhã')).toBe('Ir ao mercado');
    expect(parentLabel('Desenvolvimentalmente')).toBe('Desenvolvimenta…');
    expect(parentLabel('Pé Desenvolvimentalmente')).toBe('Pé Desenvolvime…');
    expect(Array.from(parentLabel('Desenvolvimentalmente'))).toHaveLength(16);
  });

  test('a long title is cut in its name, within 199 units, marks kept and no character split', () => {
    const title = tabletTitle({name: `${'a'.repeat(190)}😀😀😀`, priority: 4, recurring: true});
    expect(title.length).toBeLessThanOrEqual(TABLET_TITLE_MAX);
    expect(title.startsWith('!!! ')).toBe(true);
    expect(title.endsWith('… 🔁')).toBe(true);
    expect(cutText('ab😀', 3)).toBe('ab…');
    expect(cutText('abc', 3)).toBe('abc');
  });
});

describe('reading a tablet title back (#680)', () => {
  test('text after the last separator is the name', () => {
    expect(readTabletTitle('!!! Comprar passagem ❯ Pagar com milhas 🔁 💬1 📎2', true)).toEqual({priority: 4, name: 'Pagar com milhas'});
  });

  test('only a group of 1 to 3 marks and a space at the very start is a priority', () => {
    expect(readTabletTitle('!Atenção', false)).toEqual({priority: 1, name: '!Atenção'});
    expect(readTabletTitle('!!!! x', false)).toEqual({priority: 1, name: '!!!! x'});
    expect(readTabletTitle('! Atenção', false)).toEqual({priority: 2, name: 'Atenção'});
    expect(readTabletTitle('Ligar já !', false)).toEqual({priority: 1, name: 'Ligar já !'});
  });

  test('a removed parent or mark is ignored', () => {
    expect(readTabletTitle('Pagar com milhas', true).name).toBe('Pagar com milhas');
    expect(readTabletTitle('Pagar com milhas 💬', false).name).toBe('Pagar com milhas 💬');
    expect(readTabletTitle('Pagar 💬3 com milhas', false).name).toBe('Pagar 💬3 com milhas');
  });

  test('a cut name, the start of the service name, is the same name', () => {
    expect(sameName('Pagar com…', 'Pagar com milhas')).toBe(true);
    expect(sameName('Pagar com', 'Pagar com milhas')).toBe(true);
    expect(sameName('Pagar sem', 'Pagar com milhas')).toBe(false);
    expect(sameName('', 'Pagar')).toBe(false);
  });

  test('an empty name goes as (untitled); past 500 the rest goes to the description', () => {
    expect(serviceName('', 500)).toEqual({name: UNTITLED, overflow: ''});
    const long = serviceName(`${'a'.repeat(499)}😀b`, 500);
    expect(long.name).toBe('a'.repeat(499));
    expect(long.overflow).toBe('😀b');
  });
});

describe('Todoist bodies with the marks stripped (#680)', () => {
  const raw = {id: '7', content: 'Pagar com milhas', description: '', checked: false, due: null, priority: 1, parent_id: 'p'};
  const c = (title: string): TaskContent => ({title, detail: '', due: null, completed: false});

  test('a new tablet task is a plain task, its priority read', () => {
    expect(toTodoistBody(c('!! Ligar 🔁'))).toEqual({content: 'Ligar', description: '', priority: 3, due_string: 'no date'});
    expect(toTodoistBody(c(''))).toMatchObject({content: UNTITLED});
  });

  test('marks, parent and a cut name send nothing; a new name or priority is sent', () => {
    expect(updateBody(raw, c('Outro ❯ Pagar com… 🔁'))).toEqual({});
    expect(updateBody(raw, c('!!! Comprar ❯ Pagar no cartão'))).toEqual({content: 'Pagar no cartão', priority: 4});
    expect(updateBody({...raw, priority: 4}, c('Comprar ❯ Pagar com milhas'))).toEqual({priority: 1});
    expect(updateBody(raw, c('Comprar ❯ '))).toEqual({content: UNTITLED});
  });

  test('the provider names a subtask by its parent, listed or read alone', async () => {
    const tasks = [
      {id: 'p', content: 'Comprar passagem', priority: 1},
      {id: '7', content: 'Pagar com milhas', priority: 4, parent_id: 'p', due: {date: '2026-12-01', is_recurring: true}},
    ];
    const provider = createTodoistProvider({
      token: 't',
      fetch: async url => {
        const body = url.endsWith('/projects') ? {results: []} : url.endsWith('/tasks') ? {results: tasks} : tasks.find(t => url.endsWith(`/tasks/${t.id}`));
        return {ok: true, status: 200, json: async () => body, text: async () => ''};
      },
    });
    expect((await provider.list()).map(t => t.title)).toEqual(['Comprar passagem', '!!! Comprar passagem ❯ Pagar com milhas 🔁']);
    expect((await provider.get('7'))?.title).toBe('!!! Comprar passagem ❯ Pagar com milhas 🔁');
    expect(fromTodoist({id: '8', content: 'x'}).title).toBe('x');
  });
});

test('a mark the tablet removed comes back on the same pass, and nothing is sent for it (#680)', async () => {
  const shown = '!!! Pagar com milhas 🔁';
  const remote: RemoteTask = {remoteId: 'r', title: shown, detail: '', due: null, completed: false, modified: 1};
  let device: DeviceTask = {localId: 'l', title: 'Pagar com milhas', detail: '', due: null, completed: false, modified: 5, deleted: false};
  const sent: TaskContent[] = [];
  const provider: TaskProvider = {
    list: async () => [remote],
    get: async () => remote,
    create: async () => remote,
    update: async (_id, c) => {
      sent.push(c);
      return remote; // the service kept its marks: the name was the same
    },
    remove: async () => undefined,
  };
  const store: DeviceTaskStore = {
    list: async () => [device],
    create: async () => device,
    update: async (_id, c) => (device = {...device, ...c}),
    remove: async () => undefined,
  };
  const link = {remoteId: 'r', localId: 'l', fingerprint: JSON.stringify([shown, '', null, false])};
  const result = await syncTasks(provider, store, [link]);
  expect(sent).toHaveLength(1);
  expect(device.title).toBe(shown);
  expect(result.links[0].fingerprint).toBe(JSON.stringify([shown, '', null, false]));
});
