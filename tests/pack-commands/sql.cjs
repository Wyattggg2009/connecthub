const assert = require('node:assert/strict');
const { fixture } = require('./db.cjs');
(async () => {
  const { commands, valid } = await import('../../pack-commands/registry.mjs');
  const { prepare } = await import('../../pack-commands/cards.mjs');
  const { db, a, b, c, d, g, h, call } = await fixture();
  try {
    const age = () => db.exec("update ch_internal.pack_cards set created_at=created_at-interval '2 seconds'");
    const post = async (command, arg = '', dest = b) => {
      await age();
      return (
        await call(a, dest, dest === g || dest === h, 'post', prepare(commands.get(command), arg))
      ).items.at(-1);
    };
    const act = async (user, card, value, group = false) => {
      const dest = group ? g : user === a ? b : a;
      return (await call(user, dest, group, 'act', { id: card.id, version: card.version, value })).items.find(
        (r) => r.id === card.id,
      );
    };
    const bunny = { command: 'bunny', arg: '' };
    assert.equal((await call(a, b, false, 'access')).beta, 'owner');
    assert.equal((await call(c, a, false, 'access')).beta, 'viewer'); // Other admin.
    const before = await call(b, a, false);
    assert.equal(before.beta, 'viewer');
    await assert.rejects(call(b, a, false, 'post', bunny), /beta testing/);
    await assert.rejects(call(c, g, true, 'post', bunny), /beta testing/);
    await assert.rejects(call(b, b, false, 'allow', {}, a));
    await assert.rejects(call(c, a, false, 'allow'));
    await assert.rejects(call(a, g, true, 'allow'));
    await assert.rejects(call(a, a, false, 'allow'));
    await assert.rejects(call(a, d, false, 'allow'));
    await assert.rejects(call(a, b, false, 'allow', { user_id: c }));
    for (const sql of [
      'select * from ch_internal.pack_command_testers',
      `insert into ch_internal.pack_command_testers(user_id,granted_by) values('${b}','${a}')`,
      `select ch_internal.pack_commands_core('${b}','${a}',false,'post','{"command":"bunny","arg":""}')`,
    ]) {
      await assert.rejects(
        db.transaction(async (tx) => {
          await tx.query("select set_config('mock.uid',$1,true)", [b]);
          await tx.exec('set local role authenticated;' + sql);
        }),
        /permission denied/,
      );
    }
    assert.equal((await call(a, b, false, 'allow')).allowed, true);
    const after = await call(b, a, false, 'list', { fingerprint: before.fingerprint });
    assert(after.unchanged && after.beta === 'tester');
    assert.equal((await call(c, g, true, 'access')).beta, 'viewer');
    await assert.rejects(call(b, c, false, 'allow'));
    await assert.rejects(call(b, a, false, 'revoke'));
    await db.exec(`insert into ch_hidden_pairs values('${a}','${b}')`);
    await assert.rejects(call(b, g, true, 'post', bunny), /beta testing/);
    await assert.rejects(call(a, b, false, 'allow'));
    await db.exec(`delete from ch_hidden_pairs;update ch_accounts set active=false where id='${b}'`);
    await assert.rejects(call(b, g, true, 'access'));
    await assert.rejects(call(a, b, false, 'allow'));
    await db.exec(`update ch_accounts set active=true where id='${b}'`);
    assert.equal((await call(b, a, false, 'post', bunny)).items.at(-1).author, b);
    await age();
    assert.equal((await call(b, g, true, 'post', bunny)).items.at(-1).author, b);
    assert.equal((await call(a, b, false, 'revoke')).allowed, false);
    assert.equal((await call(b, a, false, 'access')).beta, 'viewer');
    await age();
    await assert.rejects(call(b, g, true, 'post', bunny), /beta testing/);
    await assert.rejects(call(b, a, false, 'post', bunny), /beta testing/);
    await db.exec('delete from ch_internal.pack_cards');
    console.log(
      'Owner-only grants, tester scope, viewer restrictions, blocked accounts and revocation passed.',
    );
    for (const def of commands.values()) {
      assert(valid(def, def.sample), def.id);
      if (!['solo', 'local'].includes(def.kind) && def.id !== 'surprise') {
        const row = await post(def.id, def.sample, def.category === 'Belmont' ? h : b);
        assert.equal(row.command, def.id);
      }
    }
    await assert.rejects(call(a, b, false, 'post', { command: 'snow', arg: '' }));
    await assert.rejects(call(a, b, false, 'list', {}, d));
    await assert.rejects(call(a, d, false));
    await assert.rejects(call(d, g, true));
    await assert.rejects(post('spar', 'debate', g));
    await assert.rejects(post('round', 'Room | Noon', b));
    for (const [command, arg] of [
      ['x', ''],
      ['bunny', 'oops'],
      ['chameleon', 'url(x)'],
      ['linkcard', 'javascript:alert(1)'],
      ['poll', 'Question | Option'],
    ]) {
      await age();
      await assert.rejects(call(a, b, false, 'post', { command, arg }));
    }
    await assert.rejects(
      db.transaction(async (tx) => {
        await tx.exec('set local role authenticated;select * from ch_internal.pack_cards');
      }),
    );
    const effect = await post('bunny');
    const first = await call(b, a, false);
    assert(first.items.some((r) => r.id === effect.id));
    const cached = await call(b, a, false, 'list', { fingerprint: first.fingerprint });
    assert.equal(cached.unchanged, true);
    assert(!cached.items);
    await db.exec(`insert into mock_archive values ('${b}',clock_timestamp())`);
    const archived = await call(b, a, false, 'list', { fingerprint: first.fingerprint });
    assert.deepEqual(archived.items, []);
    await db.exec('delete from mock_archive');
    await db.exec(`insert into mock_block_writes values ('${a}')`);
    await assert.rejects(post('duck'), /Rate limit/);
    assert.equal((await call(b, a, false)).items.at(-1).id, effect.id);
    await db.exec('delete from mock_block_writes');
    assert(!(await call(a, c, false)).items.length);
    assert(!(await call(a, g, true)).items.length);
    await assert.rejects(call(a, c, false, 'remove', { id: effect.id }));
    await assert.rejects(call(b, a, false, 'remove', { id: effect.id }));
    await call(a, b, false, 'remove', { id: effect.id });
    let r = await post('poll', 'Meal | Pizza | Soup', g);
    r = await act(b, r, '0', true);
    assert.deepEqual(r.state.counts, [1, 0]);
    r = await act(b, r, '1', true);
    assert.deepEqual(r.state.counts, [0, 1]);
    r = await act(a, r, '1', true);
    assert.deepEqual(r.state.counts, [0, 2]);
    await db.exec(`insert into ch_hidden_pairs values('${a}','${b}')`);
    await assert.rejects(call(b, a, false));
    assert.equal((await call(b, g, true)).items.length, 0);
    await assert.rejects(act(b, r, '0', true));
    await db.exec('delete from ch_hidden_pairs;update ch_groups set announcement_only=true');
    await assert.rejects(act(b, r, '0', true));
    await assert.rejects(call(b, g, true, 'post', { command: 'bunny', arg: '' }));
    await db.exec('update ch_groups set announcement_only=false');
    r = await post('checklist', 'One | Two');
    r = await act(a, r, '0');
    assert.deepEqual(r.state.marks, [0]);
    r = await act(b, r, '0');
    assert.deepEqual(r.state.marks, []);
    r = await post('rps', '', g);
    await assert.rejects(act(a, r, 'Accept', true));
    await assert.rejects(act(b, r, 'Rock', true));
    r = await act(b, r, 'Accept', true);
    await assert.rejects(act(c, r, 'Paper', true));
    const prev = r;
    r = await act(a, r, 'Rock', true);
    await assert.rejects(act(b, prev, 'Paper', true));
    const snapshot = await call(b, g, true);
    assert(!JSON.stringify(snapshot).includes('Rock'));
    r = await act(b, r, 'Paper', true);
    assert.equal(r.state.winner, 2);
    assert.deepEqual(r.state.answers, ['Rock', 'Paper']);
    await assert.rejects(act(a, r, 'Scissors', true));
    for (const [command, moves] of [
      ['tictactoe', '03142'],
      ['connect4', '0101010'],
    ]) {
      r = await act(b, await post(command), 'Accept');
      await assert.rejects(act(b, r, '2'));
      for (const [i, v] of [...moves].entries()) r = await act(i % 2 ? b : a, r, v);
      assert.equal(r.state.winner, 1);
    }
    r = await act(b, await post('guess', '1 10'), 'Accept');
    assert(!JSON.stringify(r).includes('answer'));
    r = await act(a, r, '1');
    assert(r.state.done || r.state.hint);
    r = await post('scramble', 'bunny');
    assert(!JSON.stringify(r).includes('bunny'));
    r = await act(b, r, 'Accept');
    assert.notEqual(r.arg, 'bunny');
    r = await act(b, r, 'bunny');
    assert.equal(r.state.winner, 2);
    r = await act(b, await post('wordchain'), 'Accept');
    r = await act(a, r, 'duck');
    await assert.rejects(act(b, r, 'lion'));
    r = await act(b, r, 'kitten');
    assert.equal(r.state.words.length, 2);
    r = await act(b, await post('cooppuzzle'), 'Accept');
    const mine = (await call(a, b, false)).items.at(-1).mine;
    assert.notEqual(mine, r.mine);
    r = await act(a, r, String(mine + r.mine));
    assert(r.state.done);
    r = await act(b, await post('minigolf'), 'Accept');
    for (let i = 0; i < 22 && !r.state.done; i++) {
      const seat = r.state.turn;
      r = await act(seat === 1 ? a : b, r, String(Math.min(5, r.state.left[seat - 1])));
    }
    assert.equal(r.state.hole, 3);
    assert.equal(r.state.done, 'Tie');
    await db.exec(`delete from ch_group_members where user_id='${b}'`);
    await assert.rejects(call(b, g, true));
    console.log(
      'Registry examples, RPC restrictions, isolation, votes, invites, hidden picks, turns and wins passed.',
    );
  } finally {
    await db.close();
  }
})().catch((e) => {
  console.error(e.message, e.where || e.stack);
  process.exitCode = 1;
});
