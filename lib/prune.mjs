import 'dotenv/config';
import * as store from './lib/store.mjs';

const KEEP_DEAD_DAYS = 7;
const LIMIT = 400;

const entries = store.readCaptures();
if (!entries.length) { console.log('nothing to prune'); process.exit(0); }

const batch = entries.slice(-LIMIT);
let live = 0, dead = 0, unknown = 0, newlyDead = 0;

for (let i = 0; i < batch.length; i += 4) {
  const before = store.readState();
  const out = await Promise.all(batch.slice(i, i + 4).map((e) => store.applyCheck(e)));
  for (let j = 0; j < out.length; j++) {
    const r = out[j];
    if (r.state === 'live') live++;
    else if (r.state === 'dead') { dead++; if (before[batch[i + j].id]?.state !== 'dead') newlyDead++; }
    else unknown++;
  }
  await new Promise((r) => setTimeout(r, 500));
}

const cutoff = Date.now() - KEEP_DEAD_DAYS * 864e5;
const fresh = store.readState();
const dropped = [];

const keep = entries.filter((e) => {
  const s = fresh[e.id] || {};
  if (s.state !== 'dead') return true;
  if (new Date(s.deadSince || 0).getTime() < cutoff) { dropped.push(e.id); return false; }
  return true;
});

store.writeCaptures(keep);
store.dropState(dropped);

console.log(`${new Date().toISOString()} checked=${batch.length} live=${live} dead=${dead} unknown=${unknown} newly_dead=${newlyDead} purged=${dropped.length} remaining=${keep.length}`);
