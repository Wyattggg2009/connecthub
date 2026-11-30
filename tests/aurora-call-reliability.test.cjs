const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const read = p => fs.readFileSync(p,'utf8');
const html=read('index.html'), app=read('app.js'), ui=read('aurora-ui.js'), effects=read('pack-call-fun.js'), audio=read('pack-audio.js'), css=read('pack-surface151.css');
test('new controls are present exactly once and scripts are cache-busted',()=>{
  for (const id of ['callPlaybackResume','auroraPreset','auroraPrivateHero','auroraPrivateTheme']) assert.equal(html.split('id="'+id+'"').length-1,1,id);
  for (const path of ['app.js','pack-call-stability.js','pack-background-audio.js','pack-call-fun.js','pack-call-controls.js','pack-audio.js','aurora-ui.js','pack-surface151.css']) assert.ok(html.includes(path+'?v=aurora-callfix1'),path);
});
test('existing full ICE deadline remains, early path needs a viable candidate and clears listeners',()=>{
  const gather=app.split('\n').find(l=>l.startsWith('async function gather('));
  assert.match(gather,/typ relay/);assert.match(gather,/srflx\|relay/);assert.match(gather,/setTimeout\(done,1500\)/);assert.match(gather,/setTimeout\(done,12000\)/);
  assert.ok(gather.includes("removeEventListener('icecandidate',candidate)"));
});
test('private preset is filtered using existing private Den access and member role',()=>{
  assert.ok(ui.includes("current()&&$('adminLink').hidden"));
  assert.ok(ui.includes("[data-bond-access]:not([hidden])"));
  assert.ok(ui.includes("p[0]!=='private'||privateThemeAllowed()"));
  assert.ok(ui.includes("prefs.preset==='private'&&!privateThemeAllowed()?'custom'"));
  assert.ok(css.includes('#auroraPrivateHero[hidden]{display:none!important}'));
});
test('ring sounds are call-scoped and soundboard remains opt-in',()=>{
  assert.ok(app.includes('packPing(true,tone,c)'));
  assert.ok(audio.includes('ringCall!==call'));
  assert.ok(effects.includes('if(funCallAllow)funCallTone(m.value)'));
  assert.ok(effects.includes('packCallMinimize(false)'));
  assert.ok(effects.includes('scrollIntoView'));
});

test('login checks account identity and maintenance before loading workspace',()=>{assert.ok(app.includes("if(!u?.id)"));assert.ok(app.includes("typeof gate.locked!=='boolean'"));assert.ok(app.includes("packLoginStage+': '+detail"));assert.ok(app.includes("packOptionalStartup('Notifications and audio'"));assert.ok(audio.includes("window.speechSynthesis?.cancel?.()"));});

test('profile and maintenance controls are integrated',()=>{for(const id of ['packProfilePage','myProfileOpen','peerProfileOpen','profileBannerImage','profileVisibility','maintenanceTargetLabel'])assert.equal(html.split('id="'+id+'"').length-1,1,id);const sql=read('PROFILE-MAINTENANCE-SETUP.sql');assert.ok(sql.includes('enable row level security'));assert.ok(sql.includes('ch_internal.can_see(user_id)'));assert.ok(sql.includes('user_id=auth.uid()'));assert.ok(read('aurora-admin.js').includes("db.rpc('pack_maintenance_target'"));assert.ok(read('pack-friend50.js').includes('owner_only_contacts'));});
