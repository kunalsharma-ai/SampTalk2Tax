import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Financial chart transitions (DS-030): every animated chart series (bars, lines, areas, pies and the
 * rest) decides its animation from the person's motion setting, so charts grow into their new values
 * when figures change and stand still when motion is reduced. A series without `isAnimationActive`
 * would animate even for people who asked for less motion.
 */
const SERIES = /<(Bar|Line|Area|Pie|Scatter|Radar|Funnel|Treemap|RadialBar)\b/g;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.tsx') ? [p] : [];
  });
}

describe('chart transitions', () => {
  it('every chart series follows the motion setting', () => {
    const missing: string[] = [];
    let seen = 0;
    for (const file of files(join(__dirname, '../src'))) {
      const text = readFileSync(file, 'utf8');
      if (!text.includes('recharts')) continue;
      for (const m of text.matchAll(SERIES)) {
        seen++;
        const end = text.indexOf('/>', m.index!);
        const tag = text.slice(m.index!, end === -1 ? undefined : end);
        if (!tag.includes('isAnimationActive')) missing.push(`${file.split('/src/')[1]}: ${tag.slice(0, 60)}`);
      }
    }
    expect(seen).toBeGreaterThan(40);
    expect(missing).toEqual([]);
  });
});
