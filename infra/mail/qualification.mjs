// node --experimental-transform-types qualification.mjs /path/to/patched/openinbox
// Component tests only. No network, production credentials or real mail.
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
const read = p => readFileSync(process.argv[2]+'/src/worker/'+p,'utf8');
const inbound=read('services/inbound.ts'), send=read('services/send.ts'), adapter=read('providers/resend.ts');
function extract(src,start,end,names,deps={}) {
  const i=src.indexOf(start), j=src.indexOf(end,i+1);
  assert(i>=0 && j>i);
  const body=stripTypeScriptTypes(src.slice(i,end==='\n}'?j+2:j).replaceAll('export ',''),{mode:'transform'});
  return Function(...Object.keys(deps),body+'\nreturn {'+names+'}')( ...Object.values(deps));
}
const sha256Hex=async x=>createHash('sha256').update(x).digest('hex');
const {inboundIdentity}=extract(inbound,'const stableHeaders','export async function handleEmail','inboundIdentity',{sha256Hex});
test('transit headers, missing or reused Message-ID, body and sender',async()=>{
 const id=(headers='',body='file',from='x@example.org')=>inboundIdentity(Buffer.from(headers+'Subject: A\r\n\r\n'+body),from);
 assert.equal(await id(),await id('Received: abc\r\n'));
 const h='Message-ID: <a@example.org>\r\n';
 assert.notEqual(await id(h),await id(h,'changed'));
 assert.notEqual(await id(),await id('','file','y@example.org'));
});
test('raw attachment write failure propagates before MIME processing',async()=>{
 const {ingest}=extract(inbound,'export async function ingest(', '\n}', 'ingest',{sha256Hex,inboundIdentity,first:async()=>null,D1BlobStore:class{},activeStore:async()=>({kind:'r2',maxBytes:4096,put:async()=>{throw Error('storage unavailable')}})});
 await assert.rejects(ingest({env:{}},Buffer.from('Subject: Test\n\nraw'),{recipient:{mailboxId:3},envelopeFrom:'x@example.org'}),/storage unavailable/);
});
test('migration enforces per-mailbox uniqueness and locks queued content',()=>{
 const db=new DatabaseSync(':memory:');
 db.exec("CREATE TABLE messages(id INTEGER PRIMARY KEY,mailbox_id,subject,from_addr,from_name,to_addrs,cc_addrs,bcc_addrs,direction,status); CREATE INDEX messages_dedupe ON messages(id)");
 db.exec(read('db/migrations/0006_shopsure_durability.sql'));
 const q=db.prepare("INSERT INTO messages(mailbox_id,inbound_fingerprint,direction,status) VALUES (?,'same','out','scheduled')");
 q.run(1); q.run(2);assert.throws(()=>q.run(1),/UNIQUE/);
 assert.throws(()=>db.exec("UPDATE messages SET subject='changed'"),/cannot be edited/);
 db.close();
});
test('timeout retry preserves frozen payload and Resend operation key',async()=>{
 const seen=new Map();
 const mock=async(url,{headers,body})=>{
   const k=headers['Idempotency-Key']; assert.equal(k,'example-uuid');
   if(!seen.has(k)){seen.set(k,body);throw Error('response lost')}
   assert.equal(body,seen.get(k));return Response.json({id:'accepted'});
 };
 const {sendFrozen}=extract('async function '+adapter.slice(adapter.indexOf('async sendFrozen')+6),'async function sendFrozen','async setupWebhook','sendFrozen',{fetch:mock});
 const context={config:{apiKey:'fake'},base:'https://example.invalid'};
 const run=()=>sendFrozen.call(context,'{"subject":"test"}','example-uuid');
 await assert.rejects(run(),/response lost/);assert.equal((await run()).providerMessageId,'accepted');assert.equal(seen.size,1);
});
test('corrupted or missing frozen payload blocks retry',async()=>{
 let bytes=Buffer.from('approved');
 const {readFrozenPayload}=extract(send,'async function readFrozenPayload','export async function deliver','readFrozenPayload',{sha256Hex,storeFor:async()=>({get:async()=>bytes})});
 const op={payload_key:'a',payload_store:'r2',payload_sha256:await sha256Hex(bytes)};
 assert.equal(await readFrozenPayload({}, {},op),'approved');
 for(bytes of [Buffer.from('changed'),null])await assert.rejects(readFrozenPayload({}, {},op),/verification/);
});
