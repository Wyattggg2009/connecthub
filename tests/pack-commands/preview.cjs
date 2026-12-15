// Mock-only site: no config.js, account tokens, live APIs, service workers or direct
// network calls. Keep the real markup, styles, send functions and command modules.
const fs = require('node:fs'),
  http = require('node:http'),
  path = require('node:path');
const { fixture } = require('./db.cjs');
const read = (file) => fs.readFileSync(file, 'utf8');
function fn(file, name) {
  const lines = read(file + '.js').split('\n'),
    i = lines.findIndex(
      (s) => s.startsWith('function ' + name + '(') || s.startsWith('async function ' + name + '('),
    );
  if (i < 0) throw Error(name);
  return lines.slice(i, lines[i].endsWith('}') ? i + 1 : lines.indexOf('}', i + 1) + 1).join('\n');
}
function page(file, params, accounts) {
  const { a, b, c, g, h } = accounts,
    group = file !== 'index',
    club = file === 'debate';
  const owner = params.get('as') === 'b' ? b : a;
  const dest = group ? (club ? h : g) : owner === a ? b : a;
  const app = read('app.js');
  const code = `
 const $=id=>document.getElementById(id), CONNECTHUB=window.CONNECTHUB={packCommands:${!params.has('local')}};
 document.documentElement.dataset.genesisTheme='genesis';
 document.documentElement.dataset.auroraTone='dark';
 document.documentElement.dataset.harborTone='${params.has('dark') ? 'dark' : 'light'}';
 for(const k of ['auth','gate','packBoot','auroraMaintenance','profileSetup','welcome','groupWelcome','clubGate'])if($(k))$(k).hidden=true;
 for(const k of ['app','chat','groupApp','groupChat','clubRoom'])if($(k))$(k).hidden=false;
 $('app')?.classList.add('harbor','sameRoom','chatOpen');$('groupApp')?.classList.add('open');
 const user={id:'${owner}'},me=user, contacts=[{id:'${dest}'},{id:'${c}'}];
 let peer=contacts[0],selected={id:'${dest}',owner_id:'${a}'},membership=new Map([[selected.id,{muted:false}]]);
 if(${club})window.PackBelmontNative={room:selected.id};
 const nameFor=id=>id===user.id?'You':id==='${c}'?'Cameron':id==='${a}'?'Alex':'Sam';
 function name(id){return nameFor(id)}
 const box=$('${group ? 'groupMessages' : 'messages'}'),input=$('${group ? 'groupText' : 'message'}');
 const form=input.form, messageHistory={before:null},extraRecord=false,ngRecentGeneration=1,ngOwner=user.id;
 let extraFile,extraReply,groupImageFile,groupImageSending=false,reply,rows=[],messages=new Map();
 const noop=()=>{},ngSent=noop,ngSaveDraft=noop,extraComposer=noop,saveGroupDraft=noop,renderHeader=noop,loadChat=noop,renderReply=noop;
 const check=r=>{if(r.error)throw Error(r.error.message);return r.data};
 window.sent=[];window.rpcCalls=[];window.notices=[];
 function notice(t){notices.push(t);$('notice').textContent=t;setTimeout(()=>$('notice').textContent='',1600)}
 function onMessage(m){
   rows.push(m);messages.set(m.id,m);
   const row=document.createElement('div'),bubble=document.createElement('div');
   row.className=(${group}?'groupLine':'bubbleRow')+(m.sender===me.id?' mine':'');
   row.dataset.pcTime=m.created_at;row.dataset.messageId=m.id;
   bubble.className='bubble';bubble.textContent=m.body;row.append(bubble);box.append(row);box.scrollTop=box.scrollHeight;
 }
 function demo(text,mine=false){const m={id:crypto.randomUUID(),sender:mine?user.id:peer.id,body:text,created_at:new Date(Date.now()-50000).toISOString()};onMessage(m);return m}
 function switchChat(){
   peer=contacts[1];input.value='';box.replaceChildren();rows=[];messages.clear();demo('Another conversation');
 }
 const db={rpc:async(n,p)=>{
   rpcCalls.push(n);
   if(n==='pack_opposite_settings')return {data:true};
   if(n!=='pack_commands'||window.failRpc)return {error:{message:'Unavailable'}};
   const response=await fetch('/mock',{method:'POST',body:JSON.stringify(p)});
   return response.json();
 },from:n=>({insert:fields=>{
   sent.push(fields);const m=demo(fields.body,true);
   return {select:()=>({single:()=>({data:m})})};
 }})};
 const packOwnerFun={owner:user.id,partner:peer.id};
 ${
   group
     ? [fn('groups', 'owns'), fn('groups', 'setGroupSendStatus'), fn('groups', 'send')].join('\n')
     : app.slice(app.indexOf('function packOppositeContext'), app.indexOf('function packOwnerFunRepeat')) +
       '\n' +
       fn('extras', 'extraSend') +
       '\n' +
       fn('app', 'send')
 }
 form.onsubmit=e=>{e.preventDefault();void send()};
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit()}};
 const partner=nameFor(peer.id);
 if($('peerName'))$('peerName').textContent=partner+' · Mock chat';
 if($('groupName'))$('groupName').textContent=${club}?'Team chat':'Study group · Mock chat';
 if($('peerAvatar'))$('peerAvatar').textContent=partner[0];
 if($('groupIcon'))$('groupIcon').textContent='📚';
 const picker=document.createElement('nav');
 picker.className='mockPicker';
 const title=document.createElement('strong');
 title.textContent='Pack Commands';
 const hint=document.createElement('p');
 hint.textContent='Try /bunny in the message box. Only the mock users here can see shared cards.';
 picker.append(title,hint);
 const current=new URL(location.href);
 const link=(text,path,change)=>{
   const target=new URL(current);
   if(path)target.pathname=path;
   if(change)change(target.searchParams);
   const a=document.createElement('a');a.href=target.href;a.textContent=text;
   if(a.href===location.href)a.setAttribute('aria-current','page');
   picker.append(a);
 };
 link('Direct chat','/');link('Study group','/groups.html');link('Belmont','/debate.html');
 link('View as '+(user.id==='${a}'?'Sam':'Alex'),null,q=>q.set('as',user.id==='${a}'?'b':'a'));
 link(current.searchParams.has('dark')?'Light mode':'Dark mode',null,q=>q.has('dark')?q.delete('dark'):q.set('dark',''));
 if(!${club}){
   const list=$('contacts')||$('groupList');
   list.replaceChildren(picker);
   const dialog=document.createElement('dialog');
   const close=document.createElement('button');close.textContent='Back to chat';close.onclick=()=>dialog.close();
   dialog.append(picker.cloneNode(true),close);document.body.append(dialog);
   ($('back')||$('groupBack')).onclick=()=>dialog.showModal();
   for(const el of document.querySelectorAll('.genesisInboxSearch,#ngTabs,.genesisFolderRow,#groupSearch,#createGroup'))el.hidden=true;
 }
 document.title='Pack Commands · Mock chat';
  demo('Ready for practice?');demo('Yes! I brought snacks.',true);
 `;
  return read(file + '.html')
    .replace(
      '</head>',
      `<style>
      .mockPicker{display:grid;gap:6px;padding:14px;width:100%;color:var(--harbor-ink)}
      .mockPicker strong{font-size:18px}
      .mockPicker p{font-size:14px;line-height:1.5;margin:0 0 14px}
      .mockPicker a{display:block;font-weight:600;font-size:14px;color:inherit;border-radius:10px;padding:12px;text-decoration:none}
      .mockPicker a:hover,.mockPicker [aria-current]{background:var(--harbor-mint)}
      dialog:has(.mockPicker){max-width:320px;background:var(--harbor-paper);border-color:var(--harbor-rule);border-radius:14px}
      </style></head>`,
    )
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<link[^>]+rel="manifest"[^>]*>/gi, '')
    .replace(
      '</body>',
      () =>
        '<script>' +
        code +
        '</script>' +
        (club
          ? '<script src="/pack-belmont-practice.js"></script><script src="/pack-belmont-layout.js"></script>'
          : '') +
        '<script src="/pack-commands/bridge.js"></script></body>',
    );
}
async function start(port = 0, host = '127.0.0.1') {
  const accounts = await fixture();
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://localhost');
    const types = {
      '.js': 'text/javascript',
      '.mjs': 'text/javascript',
      '.css': 'text/css',
      '.svg': 'image/svg+xml',
      '.png': 'image/png',
      '.webp': 'image/webp',
    };
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; form-action 'none'; frame-src 'none'; connect-src 'self'",
    );
    if (req.method === 'POST' && u.pathname === '/mock') {
      let text = '';
      for await (const chunk of req) {
        text += chunk;
        if (text.length > 8192) {
          res.writeHead(413);
          return res.end();
        }
      }
      try {
        const { p_owner, p_dest, p_group, p_op, p_data } = JSON.parse(text);
        const data = await accounts.call(p_owner, p_dest, p_group, p_op, p_data);
        return res.end(JSON.stringify({ data }));
      } catch (e) {
        return res.end(JSON.stringify({ error: { message: e.message } }));
      }
    }
    if (['/', '/index.html', '/groups.html', '/debate.html'].includes(u.pathname)) {
      res.setHeader('Content-Type', 'text/html;charset=utf-8');
      return res.end(page(u.pathname === '/' ? 'index' : u.pathname.slice(1, -5), u.searchParams, accounts));
    }
    const f = u.pathname.slice(1),
      type = types[path.extname(f)];
    if (
      type &&
      /^(?:pack-commands\/)?[\w.-]+$/.test(f) &&
      (!type.includes('javascript') ||
        f.startsWith('pack-commands/') ||
        /^pack-belmont-(practice|layout)\.js$/.test(f)) &&
      fs.existsSync(f)
    ) {
      res.setHeader('Content-Type', type);
      return fs.createReadStream(f).pipe(res);
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((r) => server.listen(port, host, r));
  const origin = 'http://127.0.0.1:' + server.address().port;
  return {
    origin,
    accounts,
    async close() {
      server.close();
      server.closeAllConnections();
      await accounts.db.close();
    },
  };
}
module.exports = { start };
if (require.main === module) start(4173).then(({ origin }) => console.log('Mock chats only · ' + origin));
