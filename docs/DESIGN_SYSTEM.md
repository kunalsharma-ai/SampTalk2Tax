# Design system

Talk2Tax's screens are built from two shared packages:

- `packages/design-system`: the tokens (`tokens.css`: colours, radii, shadows, motion) and the
  Tailwind preset that maps them to class names, so light and dark themes and reduced motion apply
  everywhere at once.
- `packages/ui`: the React components every page uses. Text in them goes through `tx()` /
  `UiTextContext`, so the reader's language (English or Hindi today) applies to shared labels too.

## Components

| Component | File | What it is for |
| --- | --- | --- |
| `Button` | `button.tsx` | Primary, secondary, ghost and danger actions, with a loading state |
| `Input`, `Textarea`, `Select`, `Field` | `form.tsx` | Form controls; `Field` wires the label, hint and error to the control for screen readers |
| `Card`, `CardHeader`, `Badge`, `Alert`, `Stat` | `surface.tsx` | Panels with titled headers (each title gets its help (i)), status badges, messages and figures |
| `Table`, `Th`, `Td`, `Tr`, `SortableTh` | `table.tsx` | Data tables; wide tables scroll with the keyboard; `SortableTh` sorts and announces the order with `aria-sort` (DS-007) |
| `FilterBar`, `DateRangeField` | `filters.tsx` | Advanced filters: a search box, further fields, a chip per filter in force and Clear all (DS-008); a date selector with presets that follow the organisation's financial year (DS-011) |
| `presetRange`, `presetFor`, `DATE_PRESETS` | `date-range.ts` | The pure date arithmetic behind the date selector |
| `EmptyState`, `LoadingState`, `ErrorState` | `surface.tsx`, `states.tsx` | What a list shows when it has nothing (DS-025), while it loads (placeholder rows, `role="status"`, still under reduced motion, DS-026) and when loading failed (the server's reason and Try again, `role="alert"`, DS-027) |
| `Dialog` | `dialog.tsx` | Modal dialogs on Radix, focus-trapped |
| `NotificationCenter` (apps/web) | `components/notification-center.tsx` | The bell in the header: unread count (red when something is critical) and a panel of the person's tasks, approvals they can give and active alerts, from `GET /v1/orgs/:orgId/notifications`; Mark all as seen is kept per person (DS-019/020) |
| `SectionHelpContext`, `SectionHelpSlot` | `help.tsx` | The (i) help beside page and card titles |

## Rules

- Money is shown with `Money` (apps/web) from decimal strings; components never do money arithmetic.
- Every chart has `role="img"` (or `group` when interactive) with an `aria-label` that names its
  table, and its figures in a table (checked by `apps/web/test/charts.test.ts`).
- Card titles are unique across the app, because help is looked up by title.
- Animation explains a change and never delays work; the person's motion choice (or the device's)
  turns it off (DASH-038).

## Where they are used

The invoice and bill lists (`apps/web/src/components/ledger/documents-list.tsx`) use the filter
bar, the date selector, sortable headings and the three states; the API's document list accepts
`search`, `from`, `to`, `minTotal`, `maxTotal` and `sort` for them. Tests:
`apps/api/test/document-filters.e2e.test.ts`, `apps/web/test/date-range.test.ts`,
`apps/web/e2e/document-filters-flow.test.mjs`, and the accessibility and visual-regression suites.
