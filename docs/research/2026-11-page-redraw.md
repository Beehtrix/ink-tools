# Page redraw after a plugin's batch update

Status: research for [#612](https://github.com/martonpaulo/ink-tools/issues/612), 2026-11-29. One
agent-driven device round on the owner's Manta (firmware `Chauvet.E103.2610191001.2559_release`),
and the owner's pen round of 2026-12-03 for the reload on pen down.
A throwaway Ink Tools Probe build was used. It was built from `main` `a123db04` and never landed.
It ran each route as a list of steps from `inkctl plugin action ink-tools-probe run-probe`, on the
test note `Note/Tests/Redraw 612 2026-11-29.note`. Smart Pen's Real-Time Text was replayed with
`inkctl ink replay`.

Marks, as in [`../supernote.md`](../supernote.md): **[measured]** on the tablet in this round;
**[source]** device data from the note app, with the class name; **[inference]** reasoned, not run.

## Answer in short

- **Use:** `reloadFile` stays the default, as Smart Pen does today
  ([#296](https://github.com/martonpaulo/ink-tools/issues/296)). The note app's flash-screen
  broadcast is a lighter route (about 190 ms, no file read), but only a plugin with native code can
  send it. Try it in the follow-up only after the owner's eyes confirm it on the panel.
- **A batch alone redraws the page when no pen event is running.** The note app draws the page
  again about 100 ms after the call answers. The skipped redraw that the owner saw happened during
  Real-Time Text, while the pen was writing ([#206](https://github.com/martonpaulo/ink-tools/issues/206),
  card A27) [measured].
- The batch answers `{"result": true}` both when it redraws and when it only updates the cache. So
  a plugin cannot tell from the answer whether the page was drawn [source: the note app's batch
  handler maps both internal codes 0 and 1 to `true`; only code 0 calls the redraw].

## Routes measured

Timings are from the Probe's own clock and the note app's log. «Draws» counts the note app's
`refreshBitmap` lines, which mark a draw of the page bitmap. A screen capture shows the app's
surface. Whether the e-ink panel itself flashes needs the owner's eyes; this round could not see it.

| Route | Works | Time | What the log and the capture show |
| --- | --- | --- | --- |
| `batchUpdatePageElements` alone, no pen event | yes | answer 167-293 ms; draw about 100 ms after | 1 draw; the capture 2 s later shows the new text box and the deleted word gone [measured] |
| `reloadFile` | yes | 341 ms (479 ms right after a batch) | the page is read again from the file (`loadNoteSinglePage` 224 ms), 2 draws [measured] |
| `jumpToPage` to another page and back | yes | answers in 5-7 ms; the two page loads take 227 ms and 346 ms | 2 page loads, 2 draws; the person sees the page change twice, and the undo arrows show afterwards [measured] |
| `saveCurrentNote` | no | 78 ms | no draw [measured] |
| `clearElementCache` | no | 2 ms, answers `undefined` | no call reaches the note app [measured] |
| Broadcast `com.ratta.supernote.launcher.flashscreen`, sent by the plugin's native code | yes | 8 ms to send; draw about 190 ms after | the note app reloads its layers from its cache (`forcedToLoadLayer getFlashScreen`), 1 draw, no file read [measured] |
| The same broadcast from `adb shell am broadcast` | no | — | refused: `Permission Denial: not allowed to send broadcast … uid=2000`; only the system uid may send it, and the plugin host has that uid [measured] |
| `am broadcast` run as a shell command from the plugin | no | — | `am` and `cmd activity` end with exit 255 in the plugin's process [measured] |
| Reload on pen down | yes | answers `true` in 550 ms | owner pen round, 2026-12-03 (card C72): Smart Pen's reload ran on the real pen and the note app reloaded the page's layers (`reloadCurrentNotePage`, `isReloadLayersFinish true`); what the panel shows during those 550 ms was not recorded. A replayed tape skips the reload by Smart Pen's own pen-down guard (`reload: not run: pen down`) [measured] |

## Notes for the follow-up

- During a Real-Time Text replay, a reload that starts between two words split the next word into
  one-letter conversions, or into strokes «not in the page read» (two runs; logs `w2`, `w4` of the
  round). A reload must wait until the pen has been idle, not only until the pen is up [measured].
  [#631](https://github.com/martonpaulo/ink-tools/issues/631) (`0feedb04`) now holds the reload
  until no word is open; a device run of that build is still to come.
- The flash-screen broadcast reads the note app's cache, and the batch updates that cache. So it
  should show a batch made while the pen was down [inference]. A device run with the owner's pen
  decides it.
- A plugin built on the JavaScript API alone cannot send the broadcast. It needs a native module
  like Probe's `ProbeProviders`.
