#!/usr/bin/env node
/**
 * Design quality (DASH-021, DASH-022): screens take their colours, type sizes and effects from the
 * design system, and keep decoration quiet. Each rule below is a pattern that adds visual noise or
 * drifts from the system when used freely; a place where it is right goes in ALLOWED with the
 * reason, so the exception is reviewed like any other change.
 *
 *   node scripts/check-design-quality.mjs       exits 1 and lists each finding
 *
 * The scan covers apps/web/src and packages/ui/src (tests excluded). packages/design-system is the
 * source of the tokens, so it is not scanned.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

export const RULES = [
  {
    id: "raw-colour",
    why: "a colour written into a screen; use a token from @talk2tax/design-system or a --t2t-* variable",
    re: /(?:^|[\s'"`(,[:=])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z_-])|\b(?:rgba?|hsla?)\(\s*[\d$]/,
  },
  {
    id: "off-scale-type",
    why: "a font size outside the type scale; use text-micro, text-caption or a Tailwind size",
    re: /\btext-\[\d+(?:\.\d+)?(?:px|rem)\]/,
  },
  {
    id: "physical-side",
    why: "a left or right class does not mirror in right-to-left languages (I18N-012); use ms-/me-, ps-/pe-, inset-s-/inset-e-, border-s/border-e, rounded-s/rounded-e or text-start/text-end",
    re: /(?:^|[\s'"`{:!(])-?(?:ml|mr|pl|pr|left|right)-(?:\d|px\b|full\b|auto\b|\[)|(?:^|[\s'"`{:!(])(?:text-(?:left|right)|border-[lr]|rounded-[lr])(?![a-z-])/,
  },
  {
    id: "glass",
    why: "a blurred glass surface; kept to the fixed chrome (header, navigation, dialog backdrop)",
    re: /\bbackdrop-blur\b|backdrop-filter\s*:/,
  },
  {
    id: "endless-motion",
    why: 'motion that never stops; only a live "working" sign may pulse, and nothing bounces',
    re: /\banimate-(?:pulse|bounce|ping)\b|animation(?:-iteration-count)?\s*:[^;\n]*\binfinite\b|animationIterationCount\s*:\s*['"]infinite/,
  },
  {
    id: "gradient-text",
    why: "gradient-filled text is hard to read; kept to the brand name",
    re: /\bbg-clip-text\b/,
  },
];

/** Justified exceptions: `path` and rule id, with the reason. */
export const ALLOWED = [
  {
    path: "apps/web/src/app/layout.tsx",
    rule: "raw-colour",
    why: "the browser theme colour is metadata and cannot read a CSS variable",
  },
  {
    path: "apps/web/src/app/manifest.ts",
    rule: "raw-colour",
    why: "the install manifest needs literal colours",
  },
  {
    path: "apps/web/src/components/invoice-templates/pickers.tsx",
    rule: "raw-colour",
    why: "a preview of a printed page, which is always white paper and dark ink",
  },
  {
    path: "apps/web/src/app/orgs/[orgId]/settings/signature/page.tsx",
    rule: "raw-colour",
    why: "the default ink of a drawn signature, saved into the image",
  },
  {
    path: "apps/web/src/lib/photo.ts",
    rule: "raw-colour",
    why: "a white background painted under a photo before it is saved as JPEG",
  },
  {
    path: "apps/web/src/lib/surface-3d.ts",
    rule: "raw-colour",
    why: "shading computed per point of a 3D surface",
  },
  {
    path: "apps/web/src/components/reports/revenue-globe.tsx",
    rule: "raw-colour",
    why: "shading computed for the globe",
  },
  {
    path: "apps/web/src/components/reports/financial-landscape.tsx",
    rule: "raw-colour",
    why: "shading computed per column of the landscape",
  },
  {
    path: "apps/web/src/components/shell.tsx",
    rule: "glass",
    why: "the fixed header and mobile navigation over scrolling content",
  },
  {
    path: "apps/web/src/app/admin/layout.tsx",
    rule: "glass",
    why: "the fixed admin header over scrolling content",
  },
  {
    path: "packages/ui/src/dialog.tsx",
    rule: "glass",
    why: "the dialog backdrop dims the page behind a dialog",
  },
  {
    path: "apps/web/src/app/orgs/[orgId]/copilot/page.tsx",
    rule: "endless-motion",
    why: "the live sign while the assistant is listening",
  },
  {
    path: "apps/web/src/app/orgs/[orgId]/automations/[workflowId]/page.tsx",
    rule: "endless-motion",
    why: "the live sign on a workflow step that is waiting to run",
  },
  {
    path: "packages/ui/src/ai.tsx",
    rule: "endless-motion",
    why: "the live sign while an AI agent is working; it stops when the agent is idle",
  },
  {
    path: "apps/web/src/app/(auth)/layout.tsx",
    rule: "gradient-text",
    why: "the Talk2Tax name on the sign-in pages, in the logo gradient",
  },
];

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SOURCES = ["apps/web/src", "packages/ui/src"];
const TEST_FILE = /\.(?:test|spec|e2e)\.[cm]?[jt]sx?$/;

/** Each finding in one file's text: line, rule and the line itself. A line that is only a comment is skipped. */
export function findDesignIssues(text, path = "") {
  const found = [];
  text.split("\n").forEach((line, i) => {
    const code = line.trim();
    if (code.startsWith("//") || code.startsWith("*") || code.startsWith("/*"))
      return;
    for (const r of RULES) {
      if (!r.re.test(line)) continue;
      if (ALLOWED.some((a) => a.path === path && a.rule === r.id)) continue;
      found.push({
        line: i + 1,
        rule: r.id,
        why: r.why,
        text: code.slice(0, 160),
      });
    }
  });
  return found;
}

function* files(path) {
  const st = statSync(join(ROOT, path), { throwIfNoEntry: false });
  if (!st) return;
  if (st.isFile()) {
    if (/\.(?:[cm]?[jt]sx?)$/.test(path) && !TEST_FILE.test(path)) yield path;
    return;
  }
  for (const name of readdirSync(join(ROOT, path))) {
    if (name === "node_modules" || name === "dist" || name.startsWith(".next"))
      continue;
    yield* files(join(path, name));
  }
}

export function scanRepository() {
  const out = [];
  for (const src of SOURCES)
    for (const f of files(src)) {
      const path = relative(ROOT, join(ROOT, f));
      for (const s of findDesignIssues(
        readFileSync(join(ROOT, f), "utf8"),
        path,
      ))
        out.push({ file: path, ...s });
    }
  return out;
}

/** Exceptions that no longer match anything, so the list does not outlive the code it excuses. */
export function staleExceptions() {
  return ALLOWED.filter((a) => {
    const text = readFileSync(join(ROOT, a.path), {
      encoding: "utf8",
      flag: "r",
    });
    const rule = RULES.find((r) => r.id === a.rule);
    return !rule || !text.split("\n").some((l) => rule.re.test(l));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const found = scanRepository();
  const stale = staleExceptions();
  if (found.length || stale.length) {
    if (found.length)
      console.error(
        "Design quality findings (DASH-021/022). Use the design system, or add a reviewed exception to ALLOWED in scripts/check-design-quality.mjs:",
      );
    for (const s of found)
      console.error(`  ${s.file}:${s.line}  [${s.rule}: ${s.why}] ${s.text}`);
    for (const a of stale)
      console.error(`  Exception no longer needed: ${a.path} [${a.rule}]`);
    process.exit(1);
  }
  console.log(
    "Design quality: colours, type and effects come from the design system.",
  );
}
