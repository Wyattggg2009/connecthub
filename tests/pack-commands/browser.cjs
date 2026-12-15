const assert = require('node:assert/strict'),
  { chromium } = require('playwright'),
  { start } = require('./preview.cjs');
(async () => {
  const server = await start(),
    { origin, accounts: f } = server;
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.PACK_TEST_CHROMIUM ? { executablePath: process.env.PACK_TEST_CHROMIUM } : {}),
  });
  const errors = [];
  try {
    const visit = async (path, width, height, motion = 'no-preference') => {
      const p = await browser.newPage({
        viewport: { width, height },
        reducedMotion: motion,
        hasTouch: true,
        serviceWorkers: 'block',
      });
      p.on('pageerror', (e) => errors.push(e.message));
      p.setDefaultTimeout(6000);
      await p.route('**/*', (r) =>
        r
          .request()
          .url()
          .startsWith(origin + '/')
          ? r.continue()
          : r.abort(),
      );
      await p.goto(origin + '/' + path);
      const field = p.locator('#message,#groupText');
      const run = async (draft) => {
        await field.fill(draft);
        await field.press('Enter');
      };
      return { p, field, run };
    };
    const { p, field, run } = await visit('', 1180, 760);
    await field.fill('/');
    await p.waitForSelector('.pc-option');
    assert((await p.locator('.pc-option').count()) > 130);
    assert.equal(await p.locator('.pc-option').filter({ hasText: '/crossfire' }).count(), 0);
    await field.press('ArrowDown');
    await field.press('ArrowUp');
    await field.press('Tab');
    assert.equal(await field.inputValue(), '/bunny');
    await field.press('Enter');
    await p.waitForSelector('.pc-rabbit img');
    assert.equal(await p.evaluate(() => sent.length), 0);
    await field.press('Escape');
    assert.equal(await p.locator('.pc-stage').count(), 0);
    await run('/bunny');
    await p.getByText('Give it a moment before playing another effect.', { exact: true }).waitFor();
    assert.equal(await field.inputValue(), '/bunny');
    await run('/bnuuy');
    await p.waitForSelector('.pc-error:not(:empty)');
    assert.equal(await field.inputValue(), '/bnuuy');
    await field.press('Escape');
    await run('/linkcard javascript:alert(1)');
    await p.waitForSelector('.pc-error:not(:empty)');
    assert.equal(await p.locator('.pc-panel a').count(), 0);
    await run('/bot stop');
    await p.waitForFunction(() => rpcCalls.includes('pack_opposite_settings'));
    assert.equal(await p.evaluate(() => sent.length), 0);
    await run('Ordinary message');
    await run('//bunny');
    assert.deepEqual(await p.evaluate(() => sent.map((m) => m.body)), ['Ordinary message', '/bunny']);
    await p.evaluate(() => demo('[Auto-reply] /bunny'));
    assert.equal(await p.locator('.pc-stage').count(), 0);
    await run('/spoiler <img src=x onerror=alert(1)>');
    await p.getByText('Reveal spoiler', { exact: true }).click();
    assert.equal(await p.locator('.pc-card img').count(), 0);
    await p.evaluate(() => (window.failRpc = true));
    await p.getByText('Share to chat', { exact: true }).click();
    await p.waitForSelector('.pc-error:not(:empty)');
    assert.match(await field.inputValue(), /^\/spoiler/);
    await p.evaluate(() => (window.failRpc = false));
    await p.waitForTimeout(1350); // Local cooldown.
    await run('/bunny');
    await p.waitForSelector('.pc-stage');
    await p.locator('.pc-share').tap();
    await p.waitForSelector('.pc-row');
    assert.equal(await p.evaluate(() => sent.length), 2);
    await p.evaluate(() => switchChat());
    await p.waitForSelector('.pc-row', { state: 'detached' });
    assert.equal(await p.locator('.pc-stage').count(), 0);
    const { p: friend, field: other } = await visit('?as=b&dark', 390, 844);
    await friend.waitForSelector('.pc-row');
    assert.equal(await friend.locator('.pc-stage').count(), 0);
    await friend.getByText('Play effect', { exact: true }).tap();
    await friend.waitForSelector('.pc-stage');
    assert.equal(await friend.locator('.pc-share').count(), 0);
    await friend.locator('.pc-close').tap();
    await other.fill('/');
    await friend.locator('.pc-panel').getByText('Settings', { exact: true }).tap();
    await friend.locator('.pc-toggle input').first().check();
    await friend.reload();
    await friend.waitForSelector('.pc-row');
    assert.equal(await friend.locator('.pc-stage').count(), 0);
    await friend.waitForTimeout(1350);
    await f.call(f.a, f.b, false, 'post', { command: 'fox', arg: '' });
    await friend.waitForSelector('.pc-stage', { timeout: 8500 });
    assert.equal(await friend.locator('.pc-share').count(), 0);
    await friend.locator('.pc-close').tap();
    await other.fill('/');
    await friend.locator('.pc-panel').getByText('Settings', { exact: true }).tap();
    await friend.locator('.pc-toggle input').last().check();
    await other.press('Escape');
    await f.call(f.a, f.b, false, 'post', { command: 'duck', arg: '' });
    await friend.getByText('Effect · /duck', { exact: false }).waitFor({ timeout: 8500 });
    assert.equal(await friend.locator('.pc-stage').count(), 0);
    console.log(
      'Keyboard, text, bot, literal slash, failed drafts, shared playback, mute and isolation passed.',
    );
    await other.fill('/bunny');
    await other.press('Enter');
    await friend.getByText(/Only approved testers/).waitFor();
    assert.equal(await friend.locator('.pc-preview,.pc-stage,.pc-option').count(), 0);
    assert.equal(await other.inputValue(), '/bunny');
    const admin = await visit('', 390, 844);
    await admin.run('/help');
    await admin.p.locator('.pc-list').waitFor();
    await admin.p.locator('.pc-beta').getByText('Beta testing').waitFor();
    await admin.p.getByText(/Use \/allow or \/revoke/).waitFor();
    await admin.run('/allow');
    await admin.p.getByText('Allow Sam to use Pack Commands?').waitFor();
    await admin.p.locator('.pc-panel').getByText('Cancel', { exact: true }).click();
    assert.equal((await f.call(f.b, f.a, false, 'access')).beta, 'viewer');
    await admin.run('/allow');
    await admin.p.getByText('Allow access', { exact: true }).click();
    await admin.p.waitForFunction(() => notices.includes('Sam can now use Pack Commands.'));
    await friend.locator('.pc-preview').first().waitFor({ timeout: 8500 });
    await other.fill('/allow');
    await other.press('Enter');
    await friend.locator('.pc-error:not(:empty)').waitFor();
    assert.equal(await friend.locator('.pc-panel').getByText('Allow access', { exact: true }).count(), 0);
    await other.fill('/bunny');
    await other.press('Enter');
    await friend.waitForSelector('.pc-stage .pc-share');
    await friend.locator('.pc-share').tap();
    await friend.locator('.pc-row.mine').waitFor();
    await other.fill('/duck');
    await friend.locator('.pc-preview').first().waitFor();
    await admin.run('/revoke');
    await admin.p.getByText('Revoke access', { exact: true }).click();
    await admin.p.waitForFunction(() => notices.includes('Sam can now only view shared effects.'));
    await other.press('Enter');
    await friend.getByText(/Only approved testers/).waitFor();
    assert.equal(await friend.locator('.pc-stage,.pc-preview').count(), 0);
    assert.equal(await friend.evaluate(() => sent.length), 0);
    assert.equal(await admin.p.evaluate(() => sent.length), 0);
    await admin.p.evaluate(() => (window.failRpc = true));
    await admin.run('/bunny');
    await admin.p.getByText(/Couldn’t check beta access/).waitFor();
    assert.equal(await admin.p.locator('.pc-stage,.pc-preview').count(), 0);
    await admin.p.close();
    console.log(
      'Beta label, private grants, tester sharing, revocation, non-delegation and failed access checks passed.',
    );
    await friend.close();
    await p.close();
    for (const [url, w, h] of [
      ['groups.html?dark', 390, 844],
      ['groups.html', 844, 390],
      ['?dark', 740, 360],
      ['?local', 375, 700],
    ]) {
      const { p, field, run } = await visit(url, w, h, 'reduce');
      await field.fill('/bun');
      await p.waitForSelector('.pc-preview');
      const pos = await p.locator('.pc-panel').boundingBox();
      assert(pos.x >= 0 && pos.x + pos.width <= w + 1 && pos.y >= 0 && pos.y + pos.height <= h);
      assert(
        await p
          .locator('.pc-tab')
          .evaluateAll((tabs) => tabs.every((t) => t.scrollWidth <= t.clientWidth + 2)),
      );
      await p.locator('.pc-preview').first().tap();
      await p.waitForSelector('.pc-still');
      assert.equal(await p.locator('.pc-actor').count(), 0);
      assert.equal(await field.inputValue(), '/bun');
      if (url.includes('local')) assert.equal(await p.locator('.pc-share').count(), 0);
      await p.locator('.pc-close').tap();
      await run('Hi');
      await run('//literal');
      assert.deepEqual(await p.evaluate(() => sent.map((m) => m.body)), ['Hi', '/literal']);
      if (url === 'groups.html?dark') {
        await run('/allow');
        await p.getByText(/Open a direct chat with the person/).waitFor();
        assert.equal(await p.locator('.pc-panel .pc-primary').count(), 0);
        await run('/poll Friday? | Yes | No');
        await p.waitForSelector('.pc-card');
        await p.getByText('Share to chat', { exact: true }).tap();
        await p.waitForSelector('.pc-row .pc-poll');
        await p.locator('.pc-row .pc-poll button').first().tap();
        await p.getByText('Yes · 1', { exact: true }).waitFor();
        await run('/tictactoe');
        await p.waitForSelector('.pc-panel .pc-tictactoe');
        assert.equal(await p.locator('.pc-row .pc-tictactoe').count(), 0);
        await p.waitForTimeout(1350); // Server cooldown.
        await p.getByText('Send invitation', { exact: true }).tap();
        await p.waitForSelector('.pc-row .pc-tictactoe');
        const guest = await visit('groups.html?as=b', 960, 730);
        await guest.p.locator('.pc-row').getByText('Accept', { exact: true }).tap();
        await guest.p.waitForSelector('.pc-tictactoe .pc-grid');
        await guest.p.close();
      }
      await p.close();
    }
    const debate = await visit('debate.html', 1200, 800);
    await debate.run('/crossfire');
    await debate.p.waitForFunction(() => document.querySelector('#round-start').textContent === 'Pause');
    assert.equal(await debate.p.locator('#round-phase').inputValue(), '2');
    await debate.p.locator('.bison-nav a[href="#team-chat"]').click();
    await debate.run('/pair');
    await debate.p.waitForSelector('#belmont-teams');
    await debate.p.close();
    const all = await visit('', 960, 800);
    await all.run('/bookmark');
    await all.p.locator('.pc-content button').first().click();
    assert(
      await all.p
        .locator('.pc-content button')
        .first()
        .textContent()
        .then((t) => t.includes('★')),
    );
    assert(!JSON.stringify(await all.p.evaluate(() => ({ ...localStorage }))).includes('brought snacks'));
    await all.run('/focus 1');
    await all.p.waitForSelector('.pc-clock');
    assert.equal(await all.p.evaluate(() => sent.length), 0);
    await all.run('/commandbook');
    await all.p.waitForSelector('.pc-list');
    await all.p.locator('.pc-star').first().click();
    await all.p.locator('.pc-tab').filter({ hasText: 'Starred' }).click();
    assert.equal(await all.p.locator('.pc-option').count(), 1);
    await all.field.press('Escape');
    const results = await all.p.evaluate(async () => {
      const { commands, valid } = await import('/pack-commands/registry.mjs');
      const { animate } = await import('/pack-commands/effects.mjs');
      const cards = await import('/pack-commands/cards.mjs');
      const { solo } = await import('/pack-commands/games.mjs');
      const bad = [];
      for (const c of commands.values()) {
        if (!valid(c, c.sample)) bad.push(c.id);
        if (c.kind === 'effect' && c.id !== 'surprise') {
          const close = animate(c.id, c.sample, {
            input,
            box,
            send: form.querySelector('button[type=submit]'),
            mascot: '🐰',
          });
          if (!document.querySelector('.pc-actor')) bad.push(c.id);
          close();
        } else if (['invite', 'vote', 'card'].includes(c.kind)) {
          const node = cards.card(cards.prepare(c, c.sample), { review: true, ctx: { writable: true } });
          if (!node.textContent) bad.push(c.id);
        } else if (c.kind === 'solo') solo(c.id, c.sample, document.createElement('div'), 'bunny');
      }
      return { bad, count: commands.size };
    });
    assert.deepEqual(results, { bad: [], count: 163 });
    assert.deepEqual(errors, []);
    console.log(
      'Direct/group touch, themes, portrait, landscape, reduced motion, poll, accepted game, Belmont links and scene construction passed.',
    );
  } finally {
    await browser.close();
    await server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
