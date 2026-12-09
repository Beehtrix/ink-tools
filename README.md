<div align="center">

<img src="design/icon.svg" width="96" height="96" alt="">

# Ink Tools

Independent tools for Supernote e-ink tablets: device plugins, a tablet app, a Mac control tool and a Mac notebook editor.

</div>

A monorepo of independent subprojects. Each keeps its own `AGENTS.md`, versioning and releases.
The plugins and the tablet apps use SemVer with a numbered beta. The home page, with the privacy policy, is
[inktools.martonpaulo.com](https://inktools.martonpaulo.com/).

<!-- tools:start: written by scripts/readme_figures.py from docs/tools.json -->

## Tools

For people who use the tablet.

<table>
  <tr><th>Name</th><th>What it does</th></tr>
  <tr><td align="center"><br><p align="center"><img src="design/icons/readme/smart-pen.png" width="48" height="48" alt=""></p><b>Smart Pen</b><br><a href="https://github.com/martonpaulo/ink-tools/releases?q=smart-pen&amp;expanded=true">plugin</a><br><br></td><td><br><sub><sup>🟢</sup></sub>&nbsp;<b>Smart Shapes</b>: draw a triangle, circle, square, rectangle or arrow, then hold the pen still. It becomes a clean shape. Letters stay handwriting.<br><sub><sup>🟢</sup></sub>&nbsp;<b>Real-Time Text</b>: while it is on, each word you write becomes typed text in its place. Drawings stay handwriting.<br><sub><sup>🟢</sup></sub>&nbsp;<b>Undo Conversion</b>: brings the last converted word back as handwriting.<br><sub><sup>⚪</sup></sub>&nbsp;<b>Gestures</b>: double or triple tap with a finger to pick a pen, the eraser or the lasso.<br><br></td></tr>
  <tr><td align="center"><br><p align="center"><img src="design/icons/readme/lasso-actions.png" width="48" height="48" alt=""></p><b>Lasso Actions</b><br><a href="https://github.com/martonpaulo/ink-tools/releases?q=lasso-actions&amp;expanded=true">plugin</a><br><br></td><td><br><sub><sup>🟡</sup></sub>&nbsp;<b>Lookup</b>: lasso a handwritten word, then add a sticker, a photo, a definition or a short Wikipedia summary, or translate it.<br><sub><sup>🟡</sup></sub>&nbsp;<b>Headings</b>: turn a lassoed handwritten line into a typed heading, from level 1 to 4.<br><sub><sup>⚪</sup></sub>&nbsp;<b>To Hanzi and To Pinyin</b>: turn lassoed Chinese handwriting into Hanzi or Pinyin text.<br><sub><sup>⚪</sup></sub>&nbsp;<b>To Handwriting</b>: turn a lassoed picture or text box into handwriting strokes in its place.<br><sub><sup>⚪</sup></sub>&nbsp;<b>Merge into Picture</b>: turn a lassoed mix of strokes, shapes, text and pictures into one picture in its place.<br><sub><sup>⚪</sup></sub>&nbsp;<b>Daily Review</b>: review looked-up words and handwritten questions on a daily page.<br><sub><sup>⚪</sup></sub>&nbsp;<b>Calculate</b>: write the result of a lassoed handwritten calculation beside it.<br><br></td></tr>
  <tr><td align="center"><br><p align="center"><img src="design/icons/readme/image-editing.png" width="48" height="48" alt=""></p><b>Image Editing</b><br><a href="https://github.com/martonpaulo/ink-tools/releases?q=image-editing&amp;expanded=true">plugin</a><br><br></td><td><br><sub><sup>🟡</sup></sub>&nbsp;<b>Enhance</b>: make a lassoed image clear on e-ink with one tap. Lighter and Darker adjust it.<br><sub><sup>🟡</sup></sub>&nbsp;<b>Crop</b>: draw a rectangle around the part to keep.<br><sub><sup>🟡</sup></sub>&nbsp;<b>Erase</b>: draw over the part to erase.<br><sub><sup>🟡</sup></sub>&nbsp;<b>Remove Background</b>: keep the subject and drop what is behind it.<br><sub><sup>🟡</sup></sub>&nbsp;<b>Make Sticker</b>: turn the image into a sticker.<br><sub><sup>🟡</sup></sub>&nbsp;<b>Document</b>: straighten a photo of a page.<br><br></td></tr>
  <tr><td align="center"><br><p align="center"><img src="design/icons/readme/device-link.png" width="48" height="48" alt=""></p><b>Import &amp; Export</b><br><a href="https://github.com/martonpaulo/ink-tools/releases?q=device-link&amp;expanded=true">plugin</a><br><br></td><td><br><sub><sup>🟢</sup></sub>&nbsp;<b>Send Page</b>: send the open page to an iPhone or a Mac with the LocalSend app.<br><sub><sup>🟢</sup></sub>&nbsp;<b>Send Selection</b>: send a lassoed part as typed text or as an image.<br><sub><sup>🟢</sup></sub>&nbsp;<b>Receive</b>: receive text, an image or a PDF into the open note.<br><sub><sup>🟢</sup></sub>&nbsp;<b>Editor helper</b>: brings your Note Editor changes from the Mac to the tablet.<br><sub><sup>⚪</sup></sub>&nbsp;<b>Share Sheet</b>: send any file to the tablet from the Share menu of an iPhone or a Mac.<br><sub><sup>⚪</sup></sub>&nbsp;<b>Send Note</b>: send a whole note or document in any format, and insert tablet files into a note.<br><br></td></tr>
  <tr><td align="center"><br><p align="center"><img src="design/icons/readme/account-sync.png" width="48" height="48" alt=""></p><b>Account Sync</b><br><a href="https://github.com/martonpaulo/ink-tools/releases?q=account-sync&amp;expanded=true">plugin</a><br><br></td><td><br><sub><sup>🟡</sup></sub>&nbsp;<b>To-Do</b>: sync the tablet&#x27;s to-dos with Todoist.<br><sub><sup>🟡</sup></sub>&nbsp;<b>To-Do both ways</b>: sync Todoist and To-Do both ways, with projects and subtasks.<br><sub><sup>🔵</sup></sub>&nbsp;<b>Background To-Do sync</b>: read Todoist every few minutes with the plugin closed.<br><sub><sup>🟡</sup></sub>&nbsp;<b>Calendar</b>: sync Google and iCloud calendars, or any calendar link, with the tablet&#x27;s calendar.<br><sub><sup>⚪</sup></sub>&nbsp;<b>Digest</b>: sync the Digest both ways with your Telegram «Saved Messages».<br><br></td></tr>
  <tr><td align="center"><br><p align="center"><img src="design/icons/readme/puzzles.png" width="48" height="48" alt=""></p><b>Puzzles</b><br><a href="plugins/puzzles/">plugin</a><br><br></td><td><br><sub><sup>🔵</sup></sub>&nbsp;<b>New game</b>: pick a game, a language and a level. The game opens as a new page, and erasing never removes its grid.<br><sub><sup>🔵</sup></sub>&nbsp;<b>Show solution</b>: shows the answer over the plugin, never on your page.<br><sub><sup>🔵</sup></sub>&nbsp;<b>Check</b>: reads what you wrote and marks the wrong cells.<br><br></td></tr>
  <tr><td align="center"><br><p align="center"><img src="design/icons/readme/handwriting-language.png" width="48" height="48" alt=""></p><b>Handwriting Language</b><br><a href="apps/handwriting-language/">app</a><br><br></td><td><br><sub><sup>🟡</sup></sub>&nbsp;<b>Switch Language</b>: switch the tablet&#x27;s handwriting language with one tap.<br><br></td></tr>
  <tr><td align="center"><br><p align="center"><img src="design/icons/apps/note-editor.png" width="48" height="48" alt=""></p><b>Note Editor</b><br><a href="https://github.com/martonpaulo/ink-tools/releases?q=note-editor&amp;expanded=true">Mac app</a><br><br></td><td><br><sub><sup>🟡</sup></sub>&nbsp;<b>Open a note</b>: open a <code>.note</code> notebook on the Mac and page through it.<br><sub><sup>🟡</sup></sub>&nbsp;<b>Open from Tablet</b>: copy a note from the tablet over the USB cable and open it.<br><sub><sup>🟡</sup></sub>&nbsp;<b>Edit</b>: edit a note on the Mac and send the changes back with Import &amp; Export.<br><sub><sup>⚪</sup></sub>&nbsp;<b>Draw and Erase</b>: draw with the tablet&#x27;s pens and erase with its eraser options on the Mac.<br><sub><sup>⚪</sup></sub>&nbsp;<b>Type in Place</b>: type a text box on the page, with no dialog.<br><sub><sup>⚪</sup></sub>&nbsp;<b>Search All Notes</b>: search every note at once, not only the open one.<br><sub><sup>⚪</sup></sub>&nbsp;<b>Quick Look and Spotlight</b>: preview a note in Finder and find it by its handwritten words.<br><sub><sup>⚪</sup></sub>&nbsp;<b>Page History</b>: keep a version history of each page and restore what the eraser or a sync removed.<br><br></td></tr>
</table>

Status: <sub><sup>🟢</sup></sub>&nbsp;Working&emsp;<sub><sup>🟡</sup></sub>&nbsp;Beta&emsp;<sub><sup>🔵</sup></sub>&nbsp;In progress&emsp;<sub><sup>⚪</sup></sub>&nbsp;Planned&emsp;<sub><sup>🟣</sup></sub>&nbsp;Internal&emsp;<sub><sup>🔴</sup></sub>&nbsp;Broken

## Developer tools

For people who build or test Ink Tools. With [Homebrew](https://brew.sh), `brew install --cask martonpaulo/tap/note-editor` installs the same signed Note Editor, and `brew upgrade` updates it.

<table>
  <tr><th>Name</th><th>What it does</th></tr>
  <tr><td align="center"><br><p align="center"><img src="design/icons/readme/inkctl.png" width="48" height="48" alt=""></p><b>Ink Tools Control</b><br><a href="cli/inkctl/">CLI</a><br><br></td><td><br><sub><sup>🟢</sup></sub>&nbsp;<b>Control</b>: <code>inkctl</code> controls the tablet over Wi-Fi ADB or USB with direct calls, JSON answers and stable exit codes, without root.<br><sub><sup>🟢</sup></sub>&nbsp;<b>Plugins</b>: install, enable, permit and uninstall plugins with no screen.<br><sub><sup>🟢</sup></sub>&nbsp;<b>Notes and ink</b>: open notes, write synthetic ink, lasso and read the screen for tests.<br><sub><sup>🟢</sup></sub>&nbsp;<b>Firmware watch</b>: on connect, check every device dependency and report what a firmware update broke.<br><br></td></tr>
  <tr><td align="center"><br><p align="center"><img src="design/icons/readme/ink-tools-helper.png" width="48" height="48" alt=""></p><b>Ink Tools Helper</b><br><a href="https://github.com/martonpaulo/ink-tools/releases?q=ink-tools-helper&amp;expanded=true">app</a><br><br></td><td><br><sub><sup>🟣</sup></sub>&nbsp;<b>Plugin settings</b>: the tablet side of the Plugins commands of <code>inkctl</code>.<br><sub><sup>🟣</sup></sub>&nbsp;<b>Firmware watch</b>: runs the Firmware watch of <code>inkctl</code> at boot after a firmware change.<br><br></td></tr>
  <tr><td align="center"><br><p align="center"><img src="design/icons/readme/ink-tools-probe.png" width="48" height="48" alt=""></p><b>Ink Tools Probe</b><br><a href="https://github.com/martonpaulo/ink-tools/releases?q=ink-tools-probe&amp;expanded=true">plugin</a><br><br></td><td><br><sub><sup>🟣</sup></sub>&nbsp;<b>Run Command</b>: the sidebar button <code>inkctl</code> presses to write ink and lasso with no pen.<br><sub><sup>🟣</sup></sub>&nbsp;<b>Probes</b>: quick on-device experiments for our tests. Never released.<br><br></td></tr>
</table>

<!-- tools:end -->

## How it fits together

Each row is one tool: where its data comes from, the adapter it enters through, and where it lands
on the tablet. Outside services always enter through an adapter of ours, so replacing one is a new
adapter, not a change to the tool. On the tablet side, every tool goes through one Supernote
adapter per language, and all of them read the same registry of device dependencies.

<!-- tool-map:start: written by scripts/readme_figures.py from docs/tools.json and registry/items -->

```mermaid
flowchart TB
  accTitle: Tool map: where each tool's data comes from and where it lands
  accDescr: Top to bottom: the outside services, the service adapters they enter through, the tools grouped by where they run (tablet plugins, tablet apps, Mac), the Supernote adapter of each runtime, the one registry of device dependencies they all read, and the tablet. Tools: Smart Pen; Lasso Actions; Image Editing; Import & Export; Account Sync; Puzzles; Handwriting Language; Note Editor; Ink Tools Control; Ink Tools Helper.
  subgraph outside["Outside world"]
    o_wiktionary["Wiktionary<br/>Wikipedia"]
    o_wikimedia_commons["Wikimedia Commons<br/>Wikidata<br/>Openclipart<br/>OpenMoji"]
    o_apertium["Apertium"]
    o_localsend_app["LocalSend app<br/>on an iPhone or a Mac"]
    o_todoist["Todoist"]
    o_google_calendar["Google Calendar<br/>iCloud (CalDAV)<br/>ICS links"]
    o_telegram_saved_messages["Telegram Saved Messages"]
    o_note_files_on_the_mac["note files on the Mac"]
  end
  subgraph services["Service adapters"]
    s_dictionaryprovider["DictionaryProvider"]
    s_image_sources["image sources"]
    s_translator["translator"]
    s_localsend_v2_protocol["LocalSend v2 protocol"]
    s_taskprovider["TaskProvider"]
    s_calendarprovider["CalendarProvider"]
    s_digest_source["Digest source"]
  end
  subgraph g_plugins["Tablet plugins"]
    t_smart_pen["<b>Smart Pen</b><br/>ink-core: shapes and conversion"]
    t_lasso_actions["<b>Lasso Actions</b><br/>ink-core: write, recognise, insert<br/>picture-search: rank"]
    t_image_editing["<b>Image Editing</b><br/>picture-search: pixel measures"]
    t_import_export["<b>Import & Export</b><br/>ink-core: page to PNG, receive and insert"]
    t_account_sync["<b>Account Sync</b><br/>sync-core: compare and decide"]
    t_puzzles["<b>Puzzles</b><br/>puzzle generator and word lists"]
  end
  subgraph g_apps["Tablet apps"]
    t_handwriting_language["<b>Handwriting Language</b><br/>the language cycle"]
    t_ink_tools_helper["<b>Ink Tools Helper</b><br/>the plugin settings calls"]
  end
  subgraph g_mac["Mac"]
    t_note_editor["<b>Note Editor</b><br/>NoteFormat: read and draw a note"]
    t_ink_tools_control["<b>Ink Tools Control</b><br/>inkctl<br/>over USB or Wi-Fi ADB"]
  end
  subgraph adapters["Supernote adapters"]
    a_ts["<b>sn-adapter</b><br/>TypeScript"]
    a_java["<b>Java reader</b>"]
    a_swift["<b>Swift reader</b>"]
    a_python["<b>Python reader</b>"]
  end
  registry["<b>Registry</b><br/>of device dependencies"]
  tablet["<b>Supernote tablet</b>"]
  o_wiktionary --> s_dictionaryprovider
  s_dictionaryprovider --> t_lasso_actions
  o_wikimedia_commons --> s_image_sources
  s_image_sources --> t_lasso_actions
  o_apertium --> s_translator
  s_translator --> t_lasso_actions
  o_localsend_app --> s_localsend_v2_protocol
  s_localsend_v2_protocol --> t_import_export
  o_todoist --> s_taskprovider
  s_taskprovider --> t_account_sync
  o_google_calendar --> s_calendarprovider
  s_calendarprovider --> t_account_sync
  o_telegram_saved_messages -.-> s_digest_source
  s_digest_source -.-> t_account_sync
  o_note_files_on_the_mac --> t_note_editor
  g_plugins --> a_ts
  g_apps --> a_java
  t_note_editor --> a_swift
  t_ink_tools_control --> a_python
  a_ts --> registry
  a_java --> registry
  a_swift --> registry
  a_python --> registry
  registry --> tablet
  classDef planned stroke-dasharray: 5 5
  class o_telegram_saved_messages,s_digest_source planned
```

| Tool | Source | Adapter | On the tablet | Levels |
| :--- | :--- | :--- | :--- | :--- |
| Smart Pen | nothing from outside | sn-adapter | the page<br>strokes<br>shapes<br>text boxes | 1️⃣ 5️⃣ |
| Lasso Actions | Wiktionary<br>Wikipedia<br>Wikimedia Commons<br>Wikidata<br>Openclipart<br>OpenMoji<br>Apertium | DictionaryProvider<br>image sources<br>translator<br>sn-adapter | the page<br>lasso<br>image<br>sticker<br>text | 1️⃣ 2️⃣ 5️⃣ |
| Image Editing | nothing from outside | sn-adapter | the page<br>a lassoed image | 1️⃣ 2️⃣ 5️⃣ |
| Import & Export | LocalSend app<br>on an iPhone or a Mac | LocalSend v2 protocol<br>sn-adapter | the page<br>notes<br>files | 1️⃣ 5️⃣ |
| Account Sync | Todoist<br>Google Calendar<br>iCloud (CalDAV)<br>ICS links<br>Telegram Saved Messages (planned) | TaskProvider<br>CalendarProvider<br>Digest source (planned)<br>sn-adapter | the tablet's own apps<br>To-Do<br>Calendar<br>Digest (planned) | 1️⃣ 2️⃣ 5️⃣ |
| Puzzles | nothing from outside | sn-adapter | a new page<br>the grid as its background | 1️⃣ |
| Handwriting Language | nothing from outside | Java reader | the handwriting language | 1️⃣ 2️⃣ 3️⃣ |
| Note Editor | note files on the Mac | Swift reader | notes<br>through inkctl | 1️⃣ 2️⃣ 5️⃣ |
| Ink Tools Control | nothing from outside | Python reader | screens<br>settings<br>notes<br>for tests and setup | 1️⃣ 2️⃣ 3️⃣ 4️⃣ 5️⃣ |
| Ink Tools Helper | nothing from outside | Java reader | plugin settings | 1️⃣ 2️⃣ 3️⃣ 5️⃣ |

<!-- tool-map:end -->

The levels in the last column are dependency levels. Each level is as fragile as the part of the
tablet it depends on. Below level 1, each part a tool depends on has a written reason. It also has a
check that runs after a firmware update, so it never breaks with no error.

<!-- levels:start: written by scripts/readme_figures.py from docs/architecture.md and registry/items -->

Use the highest level that delivers the outcome at acceptable cost and quality.

| Level | Examples | When it breaks | Where it is tested | Registry items |
| :--- | :--- | :--- | :--- | ---: |
| 1️⃣ Official plugin API | lasso, insert an image, pages, files, buttons, dialogs | rarely, with Ratta's notice; affects the person | Mac tests, with the simulated adapter | 8 |
| 2️⃣ Device data | Calendar, To-Do and Digest entries; the handwriting language; the note file format | any firmware update; the probe sees it; affects the person | a tablet probe of fields, paths and versions | 14 |
| 3️⃣ System screens and components | native switches and bars, the helper app, Settings shortcuts | any firmware update; a call fails; affects the person | a tablet probe that loads and checks each one | 7 |
| 4️⃣ Screen automation | find buttons by their text in Settings and in notes | any interface change; a step fails; affects only our tests | `inkctl doctor` before each test round | 3 |
| 5️⃣ Observed device behaviour | the Back key, pen units, how Calendar and To-Do read entries | **silently**; affects the person | an effect test: write, read back, compare | 23 |

Level 1 is the highest and the most stable. Level 5 is the lowest and changes with no error.

<!-- levels:end -->

`scripts/readme_figures.py` writes the tool tables, the tool map and the level table. It reads
[`docs/tools.json`](docs/tools.json), the level table of [`docs/architecture.md`](docs/architecture.md#layer-rules)
and the [registry](registry/). A check fails when the README differs from them.

## Before you install

<!-- risk-notice:start: written by scripts/risk_notice.py from docs/risk-notice.md -->
<p><strong>Ink Tools is independent.</strong> It is not made, affiliated with, endorsed or reviewed by Ratta. «Supernote» is a trademark of its owner and names the device only.</p>
<p>Some tools use parts of the tablet's software that Ratta does not document. A firmware update can change those parts and break a feature until we fix it. Each tool on the tablet checks for that when it starts. It then says which of its features an update turned off.</p>
<p>No tool needs root or modified firmware. Use these tools at your own risk, and keep a backup of your notes before you install or update one.</p>
<!-- risk-notice:end -->

The [install guide](docs/install.md) says how to install, update and remove a plugin, and which tools have a stable release.

<!-- credits:start: written by scripts/readme_figures.py from docs/tools.json -->

## Credits

A special thank-you to the authors of these Supernote projects. Some of their code runs inside Ink Tools, and some of their ideas shaped it.

- [jya-dev/supernote-tool](https://github.com/jya-dev/supernote-tool): the `.note` reader and RLE decoder, ported to Swift.
- [CharlesCheval/supernote-snap](https://github.com/CharlesCheval/supernote-snap): the Smart Shapes recognizer, hold detection and stroke guard.
- [Keplex/supernote-pic2note](https://github.com/Keplex/supernote-pic2note): the native build pipeline without Gradle.
- [AgP42/SuperFun](https://github.com/AgP42/SuperFun): the word-search theme word banks and a set of games inside one plugin.
- [wolfsolver/Supernote-InkGames](https://github.com/wolfsolver/Supernote-InkGames): puzzles generated for the page, solved with the pen.
- [Laumss/Inkling](https://github.com/Laumss/Inkling): write an image file, then insert it on the page.
- [Laumss/sn-plugins](https://github.com/Laumss/sn-plugins): the Settings screen conventions in `ui-kit`.
- [ridget/supernote-mcp](https://github.com/ridget/supernote-mcp): Ink Tools Control touches the tablet only when it is called.
- [CRSiegfried/inkbridge](https://github.com/CRSiegfried/inkbridge): Ink Tools Control leaves transcription to whoever calls it.

Each project's license, and what Ink Tools took from it, is in the `NOTICE.md` of the part that uses it.

<!-- credits:end -->

## License

[CC BY-NC-SA 4.0](LICENSE) © 2026 Marton Paulo. Each subproject preserves its own `NOTICE.md` and third-party
notices.
