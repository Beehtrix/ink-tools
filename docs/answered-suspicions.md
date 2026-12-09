# Answered suspicions

Suspected defects that were measured and found not to be one. Read this register before
investigating or reporting a suspected defect; a suspicion a row answers is not reported again
unless its reopening condition is met, and then the row's status becomes «reopened» with the issue
link. Add a row in the same change as the measurement.

| Date | Suspicion | Measurement | Why it is not a defect | Reopens when | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-12-09 | Two different To-Do tasks show the same title on the tablet. | Read-only comparison of Todoist and the tablet: 264 of 264 tasks matched, the titles cut at 199 characters included. | The tablet's title input stops at 199 UTF-16 units, so two long titles that share their first 199 units look alike. Known limit: `TABLET_TITLE_MAX` in `packages/sync-core/src/titles.ts`; Todoist keeps the whole title. | The tablet shows a title cut below 199 units, or two titles that differ within their first 199 units look alike. | Answered |
| 2026-12-09 | A long task description is shortened on the tablet. | Same comparison, 264 of 264 tasks matched, the descriptions cut at 255 characters included. | The tablet's cloud rejects a detail over 255 code points, so the tablet side keeps the cut form and Todoist keeps the whole text. Known limit: `textMax` in `registry/items/todo.json`, applied by `tabletProvider` in `packages/sync-core/src/tasks.ts`. | A description under 255 code points is cut, or Todoist's whole text changes because of the cut. | Answered |
