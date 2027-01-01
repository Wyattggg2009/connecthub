const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync(require('node:path').join(__dirname, '..', 'pack-call-stability.js'), 'utf8');

const start = source.indexOf('function stableStage(');
assert.notEqual(start, -1, 'stage helper exists');
let depth = 0;
let end = -1;
for (let i = source.indexOf('{', start); i < source.length; i++) {
  if (source[i] === '{') depth++;
  else if (source[i] === '}' && --depth === 0) {
    end = i + 1;
    break;
  }
}
assert.ok(end > start, 'stage helper can be isolated');
const stageSource = source.slice(start, end);

function harness({ connected = false, phase = 'recovering' } = {}) {
  const element = {
    dataset: {},
    attributes: {},
    textContent: '',
    setAttribute(name, value) { this.attributes[name] = value; }
  };
  const call = {
    phase,
    recovery: { closed: false, stage: 'idle' },
    pc: {
      connectionState: connected ? 'connected' : 'disconnected',
      iceConnectionState: connected ? 'connected' : 'disconnected'
    }
  };
  const live = candidate => candidate === call && !candidate.recovery.closed;
  const isConnected = candidate => live(candidate) && connected;
  const getElement = () => element;
  const recordHistory = () => {};
  const createStage = new Function(
    'stableLive',
    'stableConnected',
    'stable$',
    'stableHistoryRecord',
    stageSource + '; return stableStage;'
  );
  return {
    call,
    element,
    stage: createStage(live, isConnected, getElement, recordHistory)
  };
}

const pending = harness();
assert.equal(pending.stage(pending.call, 'diagnosing', 'Checking connection'), true);
assert.equal(pending.element.dataset.stage, 'diagnosing');
assert.equal(pending.element.textContent, 'Checking connection');
assert.equal(pending.stage(pending.call, 'optimizing', 'Adjusting media'), true);
assert.equal(pending.element.dataset.stage, 'optimizing');
assert.equal(pending.stage(pending.call, 'reconnecting', 'Reconnecting'), true);
assert.equal(pending.element.dataset.stage, 'reconnecting');
assert.equal(pending.stage(pending.call, 'restored', 'Restored'), false, 'cannot claim restored while disconnected');

const healthy = harness({ connected: true, phase: 'connected' });
assert.equal(healthy.stage(healthy.call, 'restored', 'Connection restored'), true);
assert.equal(healthy.element.dataset.stage, 'restored');
assert.equal(healthy.stage(healthy.call, 'waiting', 'Offline'), true);
assert.equal(healthy.element.dataset.stage, 'waiting');
healthy.call.recovery.closed = true;
assert.equal(healthy.stage(healthy.call, 'diagnosing', 'stale'), false, 'teardown blocks stale updates');
assert.equal(healthy.element.textContent, 'Offline');

assert.equal(pending.stage(pending.call, 'reconnecting', 'wrong phase'), true);
pending.call.phase = 'ended';
assert.equal(pending.stage(pending.call, 'reconnecting', 'stale'), false, 'ended call cannot update');

console.log('Nova recovery stage tests passed: diagnosing, optimizing, reconnecting, waiting, connected-only restored, teardown guard');
