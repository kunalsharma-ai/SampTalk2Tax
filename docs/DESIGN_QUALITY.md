# Design quality (DASH-021, DASH-022)

Screens take their colours, type sizes and effects from the design system, and keep decoration quiet. A check in CI holds the line.

## Where the visual language lives

* **Colours**: `packages/design-system/src/tokens.ts` and `tokens.css`. Charts use `categorical` (twelve series colours, each at least 3:1 against the page background, tested in `packages/design-system/test/contrast.test.mjs`), `chartCursor` for the band under the pointer, and the semantic colours (`--t2t-positive`, `--t2t-warning`, `--t2t-negative`, `--t2t-violet`). Text on the accent colours and the action gradient uses `--t2t-on-accent`; the primary button's glow is `--t2t-action-glow`.
* **Gradients**: the brand gradient (`--t2t-gradient-brand`) decorates; the action gradient (`--t2t-gradient-action`) sits behind dark text on primary buttons and stops before the deep blue so the label keeps its contrast.
* **Type**: Tailwind's sizes from `text-xs` up, plus two smaller steps defined in `apps/web/src/app/globals.css`: `text-caption` (11px: table headers, chart notes, hints) and `text-micro` (10px: badges and keyboard hints). `cn()` in `packages/ui` knows they are sizes, so a colour class next to them never removes them.
* **Depth**: `--t2t-shadow` on cards and raised surfaces; glass (backdrop blur) only on the fixed chrome that content scrolls under: the header, the mobile navigation, the admin header and the dialog backdrop.
* **Motion**: see [MOTION.md](MOTION.md). Nothing loops for ever except a live "working" sign; the cash-flow network's moving dashes run four times and rest.

## The check

`scripts/check-design-quality.mjs` scans `apps/web/src` and `packages/ui/src` (tests excluded) for:

| Rule | Finds | Why |
| --- | --- | --- |
| `raw-colour` | a hex, `rgb()` or `hsl()` colour in a screen | colours drift from the system and can miss contrast |
| `off-scale-type` | `text-[11px]`-style sizes | sizes outside the scale make pages look uneven |
| `glass` | `backdrop-blur` or `backdrop-filter` | blur costs paint time and lowers text contrast |
| `endless-motion` | `animate-pulse`, `animate-bounce`, `animate-ping`, infinite CSS animations | constant movement pulls the eye from the figures |
| `gradient-text` | `bg-clip-text` | gradient text is hard to read |

A place where a rule is right goes in `ALLOWED` with the reason (for example the printed-page preview of invoice templates, which is always white paper, or the shading computed per point of the 3D charts). The check also fails when an exception no longer matches anything, so the list does not outlive the code it excuses.

CI runs `node --test scripts/check-design-quality.test.mjs && node scripts/check-design-quality.mjs`.

## What is verified, and what is judgement

The check proves the rules above hold everywhere; the visual-regression screenshots (`apps/web/e2e/visual`) prove the change to tokens left the screens as they were; the accessibility suite checks contrast with axe. Whether a screen *feels* refined is a judgement the check cannot make: it only stops the common ways a screen drifts into noise.
