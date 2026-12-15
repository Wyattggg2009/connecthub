// Run after changing the JS registry. Only wire-safe entries reach the database.
import { commands } from '../pack-commands/registry.mjs';
import { readFileSync } from 'node:fs';
const path = new URL('../supabase/migrations/20261215152801_pack_commands.sql', import.meta.url);
const source = readFileSync(path, 'utf8');
const rules = [...commands.values()]
  .filter((c) => !['solo', 'local'].includes(c.kind) && c.id !== 'surprise')
  .map((c) => "  ('" + c.id + "','" + c.kind + "','" + c.rule + "'," + (c.category === 'Belmont') + ')')
  .join(',\n');
if (process.argv.includes('--check')) {
  if (!source.includes('-- begin registry\n' + rules + '\n-- end registry')) {
    throw Error('Command rules differ. Add a new migration and update this check.');
  }
} else {
  // Print the VALUES list for a new migration. Never rewrite an applied one.
  console.log(rules);
}
