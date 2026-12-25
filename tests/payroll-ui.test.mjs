import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {parseAccounts} from '../account-data.js';
import {findAccounts,parseAmount,parseTransferRows,serializeTransferRows} from '../transfer-data.js';
import {validateMonth,previousMonth,copyPayrollRows} from '../cloud-data.js';
const script=(await readFile(new URL('../payroll.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'');
const html=await readFile(new URL('../payroll.html',import.meta.url),'utf8');
const account={bank:'테스트은행',accountNumber:'001234',name:'가상 목회자',notes:'생활비',amount:2000000};
function setup(accounts = [account]) {
  let focused;
  function node() { return {children:[],value:'',textContent:'',disabled:false,hidden:false,classList:{add(){},remove(){},toggle(){}},
    append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},add(item){this.children.push(item);},
    setAttribute(){},removeAttribute(){},focus(){focused=this;},scrollIntoView(){},addEventListener(){},
    querySelectorAll(){return [];},querySelector(selector){
      if(selector === '.amount-input') {
        const walk = item => item.className === 'amount-input' ? item : item.children.map(walk).find(Boolean);
        return walk(this);
      }
      return node();
    },get lastElementChild(){return this.children.at(-1);},
    showModal(){if(this === elements['confirm-dialog']) queueMicrotask(()=>elements['confirm-yes'].onclick());},close(value){this.returnValue=value;this.onclose?.();}}; }
  const elements=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],node()]));
  elements['manual-form'].elements=Object.fromEntries(['bank','accountNumber','name','notes','amount'].map(key=>[key,node()]));
  elements['manual-form'].reset=()=>{};
  const records=new Map([['2026-11',{rows:[{...account}],version:1,exists:true}]]);
  const store={readAccounts:async()=>({exists:true,rows:accounts.map(({amount,...row})=>row)}),listPayrollMonths:async()=>[...records].map(([month,data])=>({month,count:data.rows.length,version:data.version})),
    readPayrollMonth:async(uid,month)=>structuredClone(records.get(month)||{rows:[],exists:false,version:0}),
    savePayrollMonth:async(uid,month,rows,version)=>{assert.equal(records.get(month)?.version||0,version); records.set(month,{rows:copyPayrollRows(rows),version:version+1,exists:true});return version+1;}};
  let auth;
  vm.runInNewContext(script,{document:{getElementById:id=>elements[id],createElement:node},
    window:{addEventListener(){}},Option:function(text,value){return {text,value};},
    setTimeout(){},clearTimeout(){},setInterval(){},Blob,URL,
    parseAccounts,findAccounts,parseAmount,parseTransferRows,serializeTransferRows,validateMonth,previousMonth,copyPayrollRows,currentMonth:()=> '2026-12',
    mountCloudAuth:(host,options)=>{auth=options;return {getCloud:async()=>({store})};},cloudError:error=>error.message});
  return {elements,records,get focused(){return focused;},login:()=>auth.onUser({uid:'owner'})};
}

test('search adds account to upper list, focuses amount and Enter returns to search',async()=>{
  const app=setup();const e=app.elements;await app.login();
  e.query.value='001234';e['search-form'].onsubmit({preventDefault(){}});
  assert.equal(e['grid-count'].textContent,'1건');
  const row=e['grid-rows'].children[0], amount=row.children[5].children[0];
  assert.equal(row.children[2].children[0].value,'001234');
  assert.equal(amount.value,'');assert.equal(app.focused,amount);
  amount.value='2,400,000';amount.oninput();
  amount.onkeydown({key:'Enter',isComposing:false,preventDefault(){}});
  assert.equal(app.focused,e.query);assert.equal(e['amount-total'].textContent,'합계 2,400,000원');
});

test('multiple search matches require selection before adding an account',async()=>{
  const app=setup([account,{...account,name:'다른 목회자',accountNumber:'009876'}]);
  const e=app.elements;await app.login();e.query.value='테스트은행';
  e['search-form'].onsubmit({preventDefault(){}});
  assert.equal(e['grid-count'].textContent,'0건');assert.equal(e['match-rows'].children.length,2);
  e['match-rows'].children[1].children[4].children[0].onclick();
  assert.equal(e['grid-count'].textContent,'1건');
  assert.equal(e['grid-rows'].children[0].children[2].children[0].value,'009876');
  assert.equal(app.focused,e['grid-rows'].children[0].children[5].children[0]);
});
test('manual entry works without login and preserves account leading zeros',()=>{
  const {elements:e}=setup(); const form=e['manual-form'];
  for(const [key,value] of Object.entries(account))form.elements[key].value=String(value);
  form.onsubmit({preventDefault(){},currentTarget:form});
  assert.equal(e['grid-count'].textContent,'1건');
  assert.equal(e['amount-total'].textContent,'합계 2,000,000원');
  const row=e['grid-rows'].children[0];
  assert.equal(row.children[2].children[0].value,'001234');
  assert.equal(e['month-save'].disabled,true);
});
test('previous-month copy is a draft until save and source month remains unchanged',async()=>{
  const {elements:e,records,login}=setup(); await login();
  await e['copy-previous'].onclick();
  assert.equal(e['grid-count'].textContent,'1건'); assert.equal(records.has('2026-12'),false);
  const amount=e['grid-rows'].children[0].children[5].children[0];amount.value='2,500,000';amount.oninput();
  await e['month-save'].onclick();
  assert.equal(records.get('2026-12').rows[0].amount,2500000);
  assert.equal(records.get('2026-11').rows[0].amount,2000000);
});
test('specific-month copy and saved-month reload preserve snapshots',async()=>{
  const {elements:e,records,login}=setup();await login();
  e['copy-month'].value='2026-11';await e['copy-selected'].onclick();await e['month-save'].onclick();
  e['month-list'].value='2026-11';await e['month-load'].onclick();
  // The handler starts its async task after the replacement confirmation.
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(e['month-date'].value,'2026-11');
  assert.equal(e['grid-count'].textContent,'1건');
  assert.equal(records.get('2026-12').rows[0].accountNumber,'001234');
});
