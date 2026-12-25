import test from 'node:test';
import assert from 'node:assert/strict';
import {monthCells,mountSavedCalendar} from '../saved-calendar.js';
test('calendar positions leap days and marks only stored dates',()=>{
  const cells=monthCells('2028-02',[{date:'2028-02-06',count:2}]);
  assert.equal(cells.filter(Boolean).length,29);
  assert.equal(cells.findIndex(cell=>cell?.day===1),2);
  assert.deepEqual(cells.filter(cell=>cell?.record).map(cell=>cell.date),['2028-02-06']);
  assert.equal(monthCells('2027-02',[]).filter(Boolean).length,28);
  assert.throws(()=>monthCells('2026-13',[]));
});
test('only stored dates can be selected; logout disables them and month arrows navigate',()=>{
  const old=globalThis.document;
  const node=()=>({children:[],attributes:{},append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},setAttribute(key,value){this.attributes[key]=value;}});
  globalThis.document={createElement:node};
  try {
    const host=node();let selected='';
    const calendar=mountSavedCalendar(host,date=>{selected=date;},'2026-12');
    calendar.setRecords([{date:'2026-12-06',count:3}]);calendar.setDisabled(false);
    const [nav,grid]=host.children;
    const day=value=>grid.children.find(item=>item.attributes['aria-label']?.startsWith(value));
    assert.equal(day('2026-12-06').disabled,false);
    assert.equal(day('2026-12-13').disabled,true);
    day('2026-12-06').onclick();assert.equal(selected,'2026-12-06');
    assert.equal(day('2026-12-06').attributes['aria-pressed'],'true');
    nav.children[2].onclick();assert.equal(nav.children[1].value,'2027-01');
    nav.children[0].onclick();assert.equal(nav.children[1].value,'2026-12');
    calendar.setDisabled(true);assert.equal(day('2026-12-06').disabled,true);
    calendar.setRecords([]);calendar.setDisabled(false);
    assert.equal(day('2026-12-06').disabled,true);
  } finally {globalThis.document=old;}
});
