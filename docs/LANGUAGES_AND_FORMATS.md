# Languages and regional formats (M8, slice 1)

Each person chooses the language of the interface and how numbers, dates and times are shown to them. Each organisation has a time zone, which also sets its business day (below). A person's choices are **display choices only**:

* amounts stay exact decimal strings;
* dates stay calendar dates;
* tax and legal behaviour follows the organisation's country and settings, never the interface language.

Tax terms and the names of returns and documents (GST, TDS, GSTR-3B, e-way bill) are written as the law writes them, in every language.

* **Engine:** `packages/accounting-engine/src/locale.ts`.
  * Holds the lists of languages, number formats, date formats and common time zones.
  * Formats exact decimal strings (`displayMoney`, `displayNumber`), dates (`displayDate`) and moments (`displayDateTime`).
  * Also has `timeZoneLabel`, `isTimeZone` and `checkPreferences`.
* **API:**
  * `GET /v1/auth/me` returns `preferences`.
  * `PUT /v1/auth/me/preferences` saves them.
  * `PUT /v1/orgs/:orgId/time-zone` sets the organisation's zone.
* **Web:**
  * `lib/i18n.tsx` holds the translation layer and the provider. `lib/messages/hi.ts` is the Hindi catalogue.
  * `lib/format.ts` holds the shared formatters, which follow the preferences.
  * **Account and preferences** (the "Account" link in the header) has the **Language and formats** card and the **Organisation time zone** card.

## Choices

| Choice | Options | Default |
|---|---|---|
| Language | English, हिन्दी (Hindi), العربية (Arabic, right to left) | English |
| Number format | Follow the currency (Indian grouping for INR, international otherwise); Indian 12,34,567.89; international 1,234,567.89; European 1.234.567,89; spaces 1 234 567,89 | Follow the currency |
| Date format | 06 Nov 2026; 06/11/2026; 11/06/2026; 2026-11-06. Month names follow the language. | 06 Nov 2026 |
| My time zone | The organisation's, or any IANA zone (common ones are listed) | The organisation's |
| Organisation time zone | Any IANA zone; owners and admins change it (`org.manage`) | Asia/Kolkata |

* **Where the choices apply.** Amounts, dates and moments shown through the shared formatters (`Money`, `money`, `date`, `dateTime`) follow the choices, which covers most of the app. The page previews a sample amount, date and time before saving.
* **Saving** redraws the app in the new language and formats.
* **Time zones.** A time zone changes how *moments* are shown: when something was created, signed, sent or checked.
* **The business day follows the organisation's time zone** (I18N-008). "Today" for future-date checks, due and overdue, ageing, alerts, tasks, the cash forecast, the close checklist and copilot answers is the date in the organisation's zone, in the API (`todayIso()`, from the request's organisation) and in the web app (`today()`). Scheduled automations run at their time in that zone, following daylight-saving changes, and say so ("Every day at 09:00 Europe/London time"). A person's own time zone never moves the business day, so everyone in the organisation sees the same "today". India time is the default, and work outside an organisation (sign-up, the platform's own billing and usage months) stays in India time. E-way bill dates stay India time by law.
* **Background work** (schedulers, runners) learns every organisation's zone at start-up and on each request; a change made on another API process reaches a runner on its next request or restart.

## How translation works

* **English text is the key.** A catalogue maps English text to another language.
* **Missing text falls back to English.** Any text a catalogue lacks is shown in English, so a page is never blank or broken by a missing translation.
* **Placeholders** such as `{zone}` are filled in after translating.
* **Language and direction.** The page's `lang` and `dir` attributes follow the language, and direction comes from the language's metadata (`LANGUAGES` in the accounting engine). Arabic is right to left.
* **Mirrored layout (I18N-012).** Screens use logical sides, never left or right: `ms-`/`me-` margins, `ps-`/`pe-` padding, `inset-s-`/`inset-e-` positions, `border-s`/`border-e`, `rounded-s`/`rounded-e` and `text-start`/`text-end`. In Arabic the navigation moves to the right, content reads from the right, and amount columns line up at the end of the line, which is the left. In English and Hindi nothing moves. The design check (`scripts/check-design-quality.mjs`, rule `physical-side`) refuses a left or right class in new code. Charts keep time running left to right, and figures keep Latin digits, as accounts in the Gulf usually do.
* **Adding a language** takes three changes:
  1. a catalogue in `apps/web/src/lib/messages/`;
  2. its code in the engine's `LANGUAGES`;
  3. its code in the `users_language_check` constraint.

## What is translated

The Hindi catalogue covers the list below. The Arabic catalogue (`messages/ar.ts`) covers the navigation, header, roles, the **Account and preferences** page, the feature guide and about 130 common headings, labels and buttons; other text stays in English until translated. Month names in dates follow the language (مارس).

The Hindi catalogue covers:

* the navigation;
* the header (organisation, account, sign out);
* role names;
* the **Account and preferences** page;
* on every page, the shared components' plain text: page titles and descriptions, table headings, field labels and hints, buttons, dialog titles, card titles, alerts and empty states. The app hands its catalogue to `@talk2tax/ui` through `UiTextContext`; text the catalogue does not have stays in English.

Text put together with numbers or names ("New invoice", "Match 3 suggested"), status badges and tabs are still in English. Neither the Hindi nor the Arabic has **been reviewed by a professional translator** yet.

## Database

* **`users`:** `language`, `number_format`, `date_format` and `time_zone` (null means the organisation's zone), each with a CHECK constraint.
* **`organizations`:** `time_zone`, default `Asia/Kolkata`, with a CHECK constraint.
* **Audit:** changing the organisation's zone is audited as `org.time_zone_changed`, with before and after. A person's own display preferences are not audited, because they change nothing anyone else sees.

## Not supported yet (do not rely on these)

* **Hindi coverage:** page titles, headings, labels and buttons follow the catalogue (about 180 common words); longer page text, badges, tabs and messages built with values are in English.
* **Arabic coverage** is narrower than Hindi's: page titles, descriptions and most card titles are still English.
* **No other languages.** No language other than English, Hindi and Arabic.
* **Not every format follows the choices.** A few pages format some values themselves:
  * the alert dialog's times;
  * some chart axes;
  * printed and PDF documents, which use the invoice template's own date style.
* **Server output is not translated:** emails, exports and AI answers.

## Tests

* `packages/accounting-engine/test/locale.test.ts` (4 tests):
  * every number format, with 17 significant digits kept;
  * every date format, in English, Hindi and Arabic;
  * Arabic offered right to left;
  * moments across midnight in different zones;
  * refused time zones and preferences;
  * business dates in several zones, and an unknown zone falling back to India time.
* `packages/accounting-engine/test/workflows.test.ts`: schedules in New York across the end of daylight saving, and in Kiribati (UTC+14).
* `apps/api/test/business-day.e2e.test.ts` (3 tests): India time by default; "today" follows the organisation's zone once set (Kiribati or Samoa, whichever is on another date from India at the time); a person's own zone does not move it.
* `apps/api/test/display-preferences.e2e.test.ts` (4 tests):
  * defaults;
  * saving for oneself only;
  * refused values at the API and in the database;
  * sign-in required;
  * the organisation zone's permission, check and audit.
* `apps/web/test/format.test.ts` and `apps/web/test/i18n.test.ts` (4 tests here):
  * the formatters follow the person's choices and zone over the organisation's;
  * every navigation label has Hindi;
  * no two labels share a translation;
  * placeholders are kept.
* `apps/web/e2e/display-preferences-flow.test.mjs` (1 test), in the browser:
  * switching to Hindi with international numbers, ISO dates and London time;
  * the navigation, header and invoice list changing;
  * the organisation zone being set;
  * switching back to English.
