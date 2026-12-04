import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = (await readFile(new URL('../advertisement.js', import.meta.url), 'utf8')).replace(/^import .*;\r?\n/, '');
function setup() {
  const elements = Object.fromEntries(['extract','excel-files','extract-form','preview','grouped-preview','download','download-grouped','selected-files','status']
    .map(id => [id,{ files:[], disabled:false, hidden:false, value:'', textContent:'', events:{}, addEventListener(type, handler) { this.events[type] = handler; } }]));
  vm.runInNewContext(source, {
    document:{ getElementById: id => elements[id] },
    window:{ XLSX:{ read:()=>({SheetNames:['내역'],Sheets:{내역:{}}}), utils:{sheet_to_json:()=>[]} } },
    extractAdvertisement:()=>({text:'후원금\t이름\t감사\r\n',count:1}),
    groupAdvertisementText:()=> '감사 : 이름'
  });
  return elements;
}
const file = () => ({name:'입력.xlsx',size:100,arrayBuffer:async()=>new ArrayBuffer(0)});

test('extract button requires exactly two files and recovers correctly after selection changes', () => {
  const elements = setup();
  assert.equal(elements.extract.disabled,true);
  for (const count of [1,2,3,0,2]) {
    elements['excel-files'].files = Array.from({length:count},file);
    elements['excel-files'].events.change();
    assert.equal(elements.extract.disabled,count !== 2);
  }
});

test('successful extraction hides completion text and re-enables button after processing', async () => {
  const elements = setup();
  let release;
  const first = file(); first.arrayBuffer = () => new Promise(resolve => { release = resolve; });
  elements['excel-files'].files = [first,file()];
  elements['excel-files'].events.change();
  const pending = elements['extract-form'].events.submit({preventDefault(){}});
  assert.equal(elements.extract.disabled,true);
  assert.equal(elements['excel-files'].disabled,true);
  release(new ArrayBuffer(0));
  await pending;
  assert.equal(elements.extract.disabled,false);
  assert.equal(elements.status.textContent,'');
  assert.equal(elements.status.hidden,true);
  assert.equal(elements.preview.value,'후원금\t이름\t감사\r\n');
  assert.equal(elements['download-grouped'].disabled,false);
});

test('invalid count cannot be submitted programmatically and errors remain visible', async () => {
  const elements = setup();
  await elements['extract-form'].events.submit({preventDefault(){}});
  assert.equal(elements.extract.disabled,true);
  assert.equal(elements.status.hidden,false);
  assert.match(elements.status.textContent,/정확히 2개/);
});
