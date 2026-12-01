/**
 * The tablet title as a view of a service task (#680). The tablet's To-Do shows a title and a date
 * only, so the fields it cannot show go into the title as marks, in the owner's final set:
 *
 *   `!!! Comprar passagem ❯ Pagar com milhas 🔁 💬1 📎2`
 *
 * - priority: `!!!`, `!!`, `!` and a space at the start (the API's priority 4, 3 and 2; 1 shows
 *   nothing); editable on the tablet;
 * - the parent task's name and ` ❯ ` before the name; never editable;
 * - ` 🔁` repeats, ` 💬N` comments, ` 📎N` attachments at the end; never editable.
 *
 * None of `❯ 🔁 💬 📎` is on a Supernote keyboard layout, so a person cannot type a mark by mistake.
 */

/** The tablet's title input stops at 199 UTF-16 units; its database has no cap. */
export const TABLET_TITLE_MAX = 199;
export const PARENT_SEPARATOR = ' ❯ ';
/** The title a task with an empty name gets on the service. */
export const UNTITLED = '(untitled)';
const ELLIPSIS = '…';
const PARENT_MIN = 8;
const PARENT_MAX = 16;
const END_MARKS = /(?: (?:🔁|💬\d+|📎\d+))+$/u;

export interface TitleParts {
  name: string;
  /** The service's priority, 4 the highest (Todoist's P1) and 1 the lowest. */
  priority: number;
  /** The parent task's name, for a subtask. */
  parent?: string;
  recurring?: boolean;
  comments?: number;
  attachments?: number;
}

/** The text cut to at most `max` UTF-16 units, the cut marked with `…`, never inside a character. */
export function cutText(text: string, max: number): string {
  if (text.length <= max) return text;
  let out = '';
  for (const char of text) {
    if (out.length + char.length + ELLIPSIS.length > max) break;
    out += char;
  }
  return out.trimEnd() + ELLIPSIS;
}

const chars = (text: string) => Array.from(text).length;

/**
 * The parent's name as the title shows it: whole words until at least 8 characters, never more
 * than 16; a word that would pass 16 is cut with `…` at 16.
 */
export function parentLabel(name: string): string {
  let out = '';
  for (const word of name.trim().split(/\s+/).filter(Boolean)) {
    const next = out ? `${out} ${word}` : word;
    if (chars(next) > PARENT_MAX) {
      if (chars(out) >= PARENT_MIN) break;
      return Array.from(next).slice(0, PARENT_MAX - 1).join('').trimEnd() + ELLIPSIS;
    }
    out = next;
    if (chars(out) >= PARENT_MIN) break;
  }
  return out;
}

const PRIORITY_MARKS: Record<number, string> = {4: '!!!', 3: '!!', 2: '!'};

/** The title the tablet shows, within `TABLET_TITLE_MAX`: the name is cut, the marks kept. */
export function tabletTitle(parts: TitleParts): string {
  const mark = PRIORITY_MARKS[parts.priority];
  const parent = parts.parent?.trim() ? parentLabel(parts.parent) : '';
  const head = (mark ? `${mark} ` : '') + (parent ? parent + PARENT_SEPARATOR : '');
  const tail =
    (parts.recurring ? ' 🔁' : '') +
    (parts.comments ? ` 💬${parts.comments}` : '') +
    (parts.attachments ? ` 📎${parts.attachments}` : '');
  return head + cutText(parts.name, TABLET_TITLE_MAX - head.length - tail.length) + tail;
}

/** What the tablet title says that the service may take: the priority and the name. */
export interface TabletTitle {
  priority: number;
  name: string;
}

/**
 * Read a tablet title back. Only a group of 1-3 `!` and a space at the very start is a priority
 * (`!Atenção` is text); only the trailing run of marks is marks; for a subtask, the text up to the
 * first ` ❯ ` is its parent. A changed or removed mark or parent is ignored: the caller restores it.
 */
export function readTabletTitle(title: string, subtask: boolean): TabletTitle {
  const group = /^(!{1,3}) /.exec(title);
  let rest = (group ? title.slice(group[0].length) : title).replace(END_MARKS, '');
  if (subtask) {
    const at = rest.indexOf(PARENT_SEPARATOR);
    if (at >= 0) rest = rest.slice(at + PARENT_SEPARATOR.length);
  }
  return {priority: group ? 1 + group[1].length : 1, name: rest.trim()};
}

/**
 * Whether a name read from the tablet leaves the service's name as it is: the same text, or its
 * start, as the 199-unit cut leaves it (#680).
 */
export function sameName(tablet: string, service: string): boolean {
  if (!tablet) return !service;
  const start = tablet.endsWith(ELLIPSIS) ? tablet.slice(0, -ELLIPSIS.length).trimEnd() : tablet;
  return service.startsWith(start);
}

/** The service's name for a tablet name, and the rest past its `max` units for the description. */
export function serviceName(name: string, max: number): {name: string; overflow: string} {
  if (!name) return {name: UNTITLED, overflow: ''};
  if (name.length <= max) return {name, overflow: ''};
  let head = '';
  for (const char of name) {
    if (head.length + char.length > max) break;
    head += char;
  }
  return {name: head, overflow: name.slice(head.length)};
}

/**
 * A tablet list's name for a service list: a subproject shows its parent's name as a task does,
 * `Casa ❯ Cozinha`, the parent cut by the same rule; only the parent, never the levels above (#680).
 */
export function listPath(name: string, parent?: string): string {
  const head = parent?.trim() ? parentLabel(parent) + PARENT_SEPARATOR : '';
  return head + name.trim();
}

/**
 * The service name a tablet list name says: for a subproject only the text past the first ` ❯ `,
 * since the parent part is a view; a changed parent part is ignored and restored (#680).
 */
export function readListPath(path: string, subproject: boolean): string {
  const at = subproject ? path.indexOf(PARENT_SEPARATOR) : -1;
  return (at >= 0 ? path.slice(at + PARENT_SEPARATOR.length) : path).trim();
}
