import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../entry-login.js',import.meta.url),'utf8');
const digest=source.match(/const digest = '([^']+)'/)[1];
function setup(cookie='') {
  const attrs=new Set();let ready,removed=false,created=0;
  const status={textContent:''},button={disabled:false};
  const form={elements:{username:{value:'admin',focus(){}},password:{value:'test-password',focus(){}}}};
  const host={querySelector:selector=>selector==='form'?form:selector==='button'?button:status,remove(){removed=true;}};
  const document={cookie,currentScript:{src:'https://example.com/excel-transfer/entry-login.js'},
    documentElement:{setAttribute:key=>attrs.add(key),removeAttribute:key=>attrs.delete(key)},
    createElement:()=>{created++;return host;},head:{append(){}},body:{prepend(){}},addEventListener:(event,handler)=>{ready=handler;}};
  vm.runInNewContext(source,{document,URL,TextEncoder,Uint8Array,
    crypto:{subtle:{digest:async(algorithm,data)=>Uint8Array.from(Buffer.from(new TextDecoder().decode(data).endsWith(':admin:test-password')?digest:'0'.repeat(64),'hex')).buffer}}});
  ready?.();return {document,form,status,attrs,get removed(){return removed;},created};
}
test('first visit asks for credentials; wrong password keeps screen locked',async()=>{
  const app=setup();assert.equal(app.attrs.has('data-entry-locked'),true);
  app.form.elements.password.value='wrong';await app.form.onsubmit({preventDefault(){}});
  assert.equal(app.removed,false);assert.match(app.status.textContent,/確認|확인/);
  assert.equal(app.form.elements.password.value,'');
});
test('successful login sets session cookie without expiry and unlocks page',async()=>{
  const app=setup();await app.form.onsubmit({preventDefault(){}});
  assert.equal(app.removed,true);assert.equal(app.attrs.has('data-entry-locked'),false);
  assert.match(app.document.cookie,/Path=\/excel-transfer\//);
  assert.doesNotMatch(app.document.cookie,/Expires|Max-Age/i);
  assert.match(app.document.cookie,/Secure; SameSite=Strict/);
});
test('same session skips login; a new browser session without cookie requires login',()=>{
  assert.equal(setup(`excel_transfer_entry=${digest}`).created,0);
  assert.equal(setup().attrs.has('data-entry-locked'),true);
});
