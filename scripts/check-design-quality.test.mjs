/** DASH-021/022: the design check finds each kind of drift from the design system and lets ordinary code through. */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ALLOWED,
  findDesignIssues,
  RULES,
  scanRepository,
  staleExceptions,
} from "./check-design-quality.mjs";

const rule = (text, path) => findDesignIssues(text, path).map((s) => s.rule);

test("finds each kind of drift", () => {
  const cases = {
    "raw-colour": [
      '<Bar fill="#38bdf8" />',
      "stroke: '#fff',",
      "const c = `#a78bfa80`;",
      "fill: 'rgba(14,165,233,0.08)'",
      "color: `hsl(${h} 70% 50%)`",
      "className='text-[#050a18]'",
    ],
    "off-scale-type": [
      '<p className="text-[11px] text-fg-faint">',
      'className="text-[0.7rem]"',
    ],
    glass: [
      '<div className="bg-surface/70 backdrop-blur">',
      "style={{ backdropFilter: 'blur(4px)' }} backdrop-filter: blur(4px)",
    ],
    "endless-motion": [
      '<span className="animate-ping" />',
      'className="animate-bounce"',
      "'.dash { animation: flow 1s linear infinite; }'",
    ],
    "gradient-text": ['<h1 className="bg-clip-text text-transparent">'],
    "physical-side": [
      '<Td className="text-right">',
      '<span className="ml-2">',
      'className="absolute left-0 top-0"',
      '<ul className="list-disc pl-5">',
      '<div className="border-r border-line">',
      'className="md:pr-4"',
    ],
  };
  assert.deepEqual(Object.keys(cases).sort(), RULES.map((r) => r.id).sort());
  for (const [id, lines] of Object.entries(cases))
    for (const l of lines) assert.ok(rule(l).includes(id), `${id}: ${l}`);
});

test("lets tokens, scale sizes, anchors and comments through", () => {
  for (const ok of [
    '<Td className="text-end">',
    '<span className="ms-2 ps-5 inset-s-0 border-e rounded-s-md text-start">',
    "// keep the amounts right-aligned",
    "margin={{ top: 8, right: 8, left: 0, bottom: 0 }}",
    "import { categorical } from '@talk2tax/design-system';",
    "<Bar fill={categorical.sky} />",
    'className="bg-[var(--t2t-accent)] text-[var(--t2t-on-accent)]"',
    '<p className="text-caption text-fg-faint">',
    '<code className="font-mono text-[0.85em]">',
    '<a href="#main">Skip to content</a>',
    "router.push(`/orgs/${id}#bad-debts`)",
    "const issue = `#${n}`;",
    "// A comment may say #38bdf8 or backdrop-blur.",
    '<Loader className="animate-spin" />',
    "const label = 'infinite scroll is off';",
  ])
    assert.deepEqual(rule(ok), [], ok);
});

test("an exception covers only its own file and rule", () => {
  const a = ALLOWED.find((x) => x.rule === "glass");
  assert.deepEqual(rule('<div className="backdrop-blur" />', a.path), []);
  assert.deepEqual(
    rule(
      '<div className="backdrop-blur" />',
      "apps/web/src/components/other.tsx",
    ),
    ["glass"],
  );
  assert.deepEqual(rule('<div className="animate-bounce" />', a.path), [
    "endless-motion",
  ]);
  for (const x of ALLOWED)
    assert.ok(x.why && x.why.length > 10, `${x.path} gives a reason`);
});

test("the repository passes, with no stale exceptions", () => {
  assert.deepEqual(scanRepository(), []);
  assert.deepEqual(staleExceptions(), []);
});
