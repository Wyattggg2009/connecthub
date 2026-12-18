const {test}=require('node:test'),assert=require('node:assert/strict');
require('../nhost-staging-auth.js');
function fixture(){
 const calls=[],email='migration-test-abc@example.com';
 const client=PackNhostStaging.createClient(async(url,init)=>{
   const body=JSON.parse(init.body);
   calls.push({url,init,body});
   if(url.endsWith('/signin/email-password'))return Response.json({session:{accessToken:'fixture',refreshToken:'fixture',user:{id:'fixture',email}}});
   if(body.action==='list')return Response.json({messages:[]});
   return Response.json({id:'fixture'});
 });
 return {calls,email,client};
}
test('preview rejects non-fixture login without making a request',async()=>{
 const {client,calls}=fixture();await assert.rejects(client.signInSynthetic('example@example.org','fixture'));
 assert.equal(calls.length,0);
});
test('coalesce duplicate reads and carry no caller-selected account or peer',async()=>{
 const {client,email,calls}=fixture();await client.signInSynthetic(email,'fixture');
 const [a,b]=await Promise.all([client.list(),client.list()]);
 assert.deepEqual(a,b);assert.equal(calls.length,2);
 assert.deepEqual(calls[1].body,{action:'list'});
 await client.send('hello');
 assert.deepEqual(calls[2].body,{action:'send',text:'hello'});
 assert.match(calls[2].init.headers['x-pack-request'],/^[a-f0-9-]{36}$/);
 assert.ok(calls.every(c=>c.init.credentials==='omit'&&c.init.redirect==='error'&&c.init.cache==='no-store'));
});
test('logout aborts a pending fetch and prevents later reads',async()=>{
 const {client,email,calls}=fixture();await client.signInSynthetic(email,'fixture');
 const response=client.list();
 await client.signOut();await assert.rejects(response,/Session changed/);
 assert.equal(calls[1].init.signal.aborted,true);assert.throws(()=>client.list(),/sign-in/);
});
test('service calls cannot override origin and never include a server credential',async()=>{
 const {client,email,calls}=fixture();await client.signInSynthetic(email,'fixture');
 await assert.rejects(client.status('../other'));
 for(const s of PackNhostStaging.services)await client.status(s);
 assert.equal(calls.length,9);
 for(const r of calls.slice(1)){
   assert.ok(r.url.startsWith('https://youlkhqgkymnkcsrvhmk.functions.us-east-1.nhost.run/v1/'));
   assert.equal(r.init.headers['x-hasura-admin-secret'],undefined);
 }
});
