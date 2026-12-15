// Run after changing the JS registry. Only wire-safe entries reach the database.
import { commands } from '../pack-commands/registry.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
const path = new URL('../supabase/pack-commands.sql', import.meta.url);
const source = readFileSync(path, 'utf8');
const rules = [...commands.values()]
  .filter((c) => !['solo', 'local'].includes(c.kind) && c.id !== 'surprise')
  .map((c) => "  ('" + c.id + "','" + c.kind + "','" + c.rule + "'," + (c.category === 'Belmont') + ')')
  .join(',\n');
const updated = source.replace(
  /-- begin registry[\s\S]*?-- end registry/,
  '-- begin registry\n' + rules + '\n-- end registry',
);
if (process.argv.includes('--check')) {
  if (source !== updated) throw Error('Regenerate Pack command rules');
} else writeFileSync(path, updated);
