"use strict";
document.getElementById("run").onclick=()=>{
const results=document.getElementById("results");results.replaceChildren();
let now=1700000000000;
const client=PackNhostMockMessaging.createMockMessaging({actor:"test-a",contacts:["test-b","test-c"],clock:()=>now});
function test(name,fn){const li=document.createElement("li");try{if(!fn())throw Error();li.textContent="PASS: "+name;}catch(_){li.textContent="FAIL: "+name;}results.append(li);}
function rejects(fn){try{fn();return false;}catch(_){return true;}}
test("Send and retrieve",()=>client.send("test-b","Hello").sender==="test-a"&&client.list("test-b").length===1);
test("Separate conversations",()=>client.list("test-c").length===0);
test("Unknown contact rejected",()=>rejects(()=>client.send("test-d","Hello")));
test("Empty message rejected",()=>rejects(()=>client.send("test-b"," ")));
test("Expiration",()=>{client.send("test-b","Temporary",3600);now+=3600001;return client.list("test-b").length===1;});
test("Returned data cannot mutate stored rows",()=>{client.list("test-b")[0].body="Changed";return client.list("test-b")[0].body==="Hello";});
};
