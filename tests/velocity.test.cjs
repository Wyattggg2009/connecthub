const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const app=read('app.js'),hub=read('hub.js'),html=read('index.html'),ui=read('aurora-ui.js');
const code=app.match(/function velocityInterval\(kind,live,hidden\)\{[^\n]+\}/)[0];
const f=vm.runInNewContext('('+code+')');
test('fast fallback remains when realtime disconnects',()=>{assert.equal(f('messages',false,false),3500);assert.equal(f('messages',true,false),20000);assert.equal(f('messages',true,true),60000);assert.equal(f('messages',false,true),10000)});
test('call fallback independent of bulk synchronization',()=>{assert.match(app,/callSignalTimer=setInterval\(packSignalFallback,650\)/);assert.match(app,/function packFastSignal\(\)/);assert.match(app,/\.on\('postgres_changes',\{event:'INSERT',schema:'public',table:'ch_messages'\}/)});
test('optional previews are not loaded at startup',()=>{assert.doesNotMatch(html,/<script[^>]+src="genesis-(?:community|profile-privacy)\.js/);assert.match(ui,/velocityLoad\('genesis-community\.js'\)/);assert.match(ui,/velocityLoad\('genesis-profile-privacy\.js'\)/)});
test('permissions, presence and notifications are still checked',()=>{assert.match(app,/from\('ch_accounts'\)\.select\('active'\)/);assert.match(hub,/await hubBeat\(\)/);assert.match(hub,/await hubInbox\(\)/);assert.match(app,/visibilitychange/);assert.match(app,/velocityCatchup/)});