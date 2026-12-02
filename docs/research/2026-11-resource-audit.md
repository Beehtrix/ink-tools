# Disk, memory and data traffic audit

Status: research for [#486](https://github.com/martonpaulo/ink-tools/issues/486), 2026-11-30, its
cloud task: every plugin, app and inkctl, read from the code paths that write files, hold data or
fetch it. It feeds the disclosure rule of [#485](https://github.com/martonpaulo/ink-tools/issues/485)
([`product.md` › Constraints](../product.md#constraints)). The disk sizes are the Manta and Mac
measurements of 2026-11-29 in [`storage.md`](../storage.md); the bytes per online action were
measured on the Manta on 2026-12-02, its Mac task, and each place still marked «not measured» says
why under [Not measured](#not-measured).

Marks: **[measured]** read on the tablet or the Mac; **[code]** read from the code in this audit;
**[not measured]** with its reason.

## Contents

- [Answer in short](#answer-in-short)
- [Every tool](#every-tool)
- [Memory](#memory)
- [Findings](#findings)
- [Not measured](#not-measured)

## Answer in short

- Each place a tool keeps data, and each online action, is one row of
  [`storage.md`](../storage.md): its places on the tablet and the Mac, and since this audit its
  [Data traffic](../storage.md#data-traffic) [code].
- Only the language pack download shows its size before it uses disk or data
  ([#503](https://github.com/martonpaulo/ink-tools/issues/503)). Every other tablet store waits for
  [#645](https://github.com/martonpaulo/ink-tools/issues/645), every Note Editor store for
  [#523](https://github.com/martonpaulo/ink-tools/issues/523) [code].
- Two places grow with no bound: Note Editor's backups, one per save (263.8 MB for 5 notes), and the
  plugin host's picture copies (28.7 MB) [measured]. Account Sync's traffic also has no daily bound:
  each pass reads each ICS feed whole [code].
- The audit fixed four gaps at once, listed under [Findings](#findings).

## Every tool

| Tool | Disk | Memory | Network | Grows without bound | Told today | Disclosure it needs under [#485](https://github.com/martonpaulo/ink-tools/issues/485) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Lasso Actions | pictures it keeps, picks, the shared folder, the pack store, picture search files ([tablet rows](../storage.md#on-the-tablet)) | the 3.4 MB pinyin index once a ZH button is used, the emoji index (384 KB) [code] | picture search, inserts, definitions, translations, summaries, pack downloads ([traffic rows](../storage.md#data-traffic)) | its kept pictures: one file per picture, no cap [code] | the pack download only | size and Free per store in Settings ([#645](https://github.com/martonpaulo/ink-tools/issues/645)); data per search ([Data traffic](../storage.md#data-traffic)) |
| Image Editing | working folder and debug files, 153 KB [measured] | the lassoed picture while it is edited [code] | none | no: previews deleted after use; debug files only while the switch is on [code] | no | size and Free in Settings ([#645](https://github.com/martonpaulo/ink-tools/issues/645)) |
| Account Sync | settings, secrets, sign-in drop folder, 4 KB [measured] | the run history of the session, in memory [code] | a pass at start, every 30 minutes and on «Sync now» | traffic: each ICS feed read whole each pass [code] | no | data per pass ([Data traffic](../storage.md#data-traffic)) |
| Device Link | identity, settings, received files and pending items, 7 KB in `.data/plugin/` [measured] | a received file of at most 30 MB while it is placed [code] | the local network only | no: a received file's size limit [code] | no | size and Free in Settings ([#645](https://github.com/martonpaulo/ink-tools/issues/645)) |
| Puzzles | page pictures and kept choices, 9 KB [measured] | the bundled word lists, 1.2 MB of JSON [code] | none | page pictures: one PNG per new page [code] | no | size and Free in Settings ([#645](https://github.com/martonpaulo/ink-tools/issues/645)) |
| Smart Pen | pen tapes, its Gestures request file, picture search settings and log, 4 KB [measured] | small [code] | none | tapes: one per recording, a developer action [code] | no | size and Free in Settings ([#645](https://github.com/martonpaulo/ink-tools/issues/645)) |
| Handwriting Language | its preferences [code] | small [code] | none | no | not needed | none: a few settings, removed with the app |
| Ink Tools Helper | its watch fingerprint [code] | small [code] | none | no | not needed | none: a developer tool |
| Ink Tools Probe | its channel and pages, 8 KB [measured] | small [code] | none | no | not needed | none: a developer tool |
| Every plugin, through the plugin host | the host's picture copies, 28.7 MB [measured] | the host process, 295 MB PSS [measured] | none | yes, outside Image Editing's own reads ([#641](https://github.com/martonpaulo/ink-tools/issues/641)) | no | the size and one Free action ([#645](https://github.com/martonpaulo/ink-tools/issues/645)) |
| Note Editor | Backups 263.8 MB, From Tablet 97.1 MB, the OCR index 1.2 MB, preferences ([Mac rows](../storage.md#on-the-mac)) [measured] | not measured ([#523](https://github.com/martonpaulo/ink-tools/issues/523)) | none: the tablet over USB or the local network | Backups: one per save [measured] | no | sizes, a bound and Free space in Settings ([#523](https://github.com/martonpaulo/ink-tools/issues/523)) |
| inkctl | its cache, 836 KB [measured]; a firmware file on the tablet | small [code] | Ratta's firmware page and file, the Google sign-in | no: the history keeps its newest half past 1 MB [code] | in part: the firmware size after the copy | the firmware size before `--download` ([Data traffic](../storage.md#data-traffic)) |

## Memory

The plugin host runs every plugin's code in one process: 295 MB PSS, 170 MB of it native heap, with
a note open and no plugin view open, on a tablet with 3.9 GB [measured, 2026-11-29]. The largest
data a plugin holds is bundled, not downloaded: Lasso Actions' pinyin index (3.4 MB of JSON, built
into a lookup on first use and kept) and Puzzles' word lists (1.2 MB) [code]. Neither grows, so
neither needs a disclosure under [#485](https://github.com/martonpaulo/ink-tools/issues/485); the Mac task measures each plugin's share. Note Editor's
memory budget is [#523](https://github.com/martonpaulo/ink-tools/issues/523).

## Findings

Fixed in this audit:

1. Lasso Actions sends the lassoed word to Wiktionary, Wikipedia and Apertium, but its network list
   in `docs/tools.json`, which its release notes print, named neither: both are added.
2. The privacy page said the emoji set needs no network; the emoji pictures download from GitHub
   (`raw.githubusercontent.com`), with the emoji's code. The page now says so.
3. The inventory check did not see Android or Mac preferences, so Handwriting Language, Ink Tools
   Helper and Note Editor kept preferences in no row. `storage_inventory.py` now marks
   `getSharedPreferences(` and `UserDefaults`, with a test, and the rows are added.
4. Two inventory rows named Image Editing as a picture search user; it is Smart Pen that reads
   picture search's settings and log. The rows now name the right tools.

Recorded as inventory rows, waiting for their issue:

5. Account Sync reads each ICS feed whole on every pass, about 48 passes a day while the plugin host
   runs, with no request for changes only, and a feed of up to 8 MiB is read before the limit is
   checked ([Data traffic](../storage.md#data-traffic)). An issue waits until the open issues fall
   under the findings limit.
6. A picture search shows no data size; Data saver, off by default, is the only control
   ([Data traffic](../storage.md#data-traffic)).
7. `inkctl firmware --download` says the firmware's size only after the copy, and does not say when
   `EXPORT/update.zip` can be removed ([tablet rows](../storage.md#on-the-tablet)).

Already tracked: every tablet store without a size ([#645](https://github.com/martonpaulo/ink-tools/issues/645)),
Note Editor's stores and memory ([#523](https://github.com/martonpaulo/ink-tools/issues/523)).

## Not measured

- The Choose Image view's page of thumbnails, the To-Do's share of an Account Sync pass and an ICS
  feed's: the view needs a person to open and close it, and only the Calendar module was on. The
  other online actions were measured on the Manta on 2026-12-02 from the tablet's Wi-Fi counters, the
  idle rate taken off: a Calendar-only pass with no change 39 to 46 KB down and 8 to 10 KB up, a
  definition or a translation 17 KB down and 5 KB up, Insert Image 653 KB down and 35 KB up
  ([Data traffic](../storage.md#data-traffic)).
- The stores in the plugin host's private folder: the shell cannot read it (`Permission denied`,
  `run-as` refused); [#645](https://github.com/martonpaulo/ink-tools/issues/645) measures them from
  the plugins.
- Each plugin's share of the host's memory: the plugin host runs every plugin in one process as the
  system user, so the tablet reports only the host's total (295 MB PSS). Note Editor's memory:
  [#523](https://github.com/martonpaulo/ink-tools/issues/523).
- The firmware file: no firmware was downloaded in this audit.
