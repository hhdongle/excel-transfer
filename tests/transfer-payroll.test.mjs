import test from 'node:test';
import assert from 'node:assert/strict';
import {replacePayroll, removePayroll} from '../transfer-payroll.js';
import {parseTransferRows,serializeTransferRows} from '../transfer-data.js';
import {makeRecord} from '../cloud-data.js';
const row={bank:'테스트은행',accountNumber:'001234',name:'목회자',notes:'',amount:2000000};
test('refresh replaces old payroll and keeps manual entries even with identical accounts',()=>{
  const manual={...row,amount:50000};
  const first=replacePayroll([manual],[row],'2026-12');
  const next=replacePayroll(first,[{...row,amount:2500000},{...row,name:'두 번째'}],'2026-12');
  assert.equal(next.length,3);assert.equal(next[0].amount,2500000);
  assert.equal(next[0].payrollMonth,'2026-12');assert.deepEqual(next[2],manual);
  assert.equal(first[0].amount,2000000);
  assert.equal(replacePayroll(next,[row],'2027-01').length,2);
  assert.deepEqual(removePayroll(next),[manual]);
});
test('payroll markers survive JSON and weekly saves, legacy rows remain manual',()=>{
  const entries=replacePayroll([{...row,amount:10}],[row],'2026-12');
  assert.deepEqual(parseTransferRows(serializeTransferRows(entries)),entries);
  const record=makeRecord('week',entries,null,0,'2026-12-06','now');
  assert.deepEqual(removePayroll(record.rows),[{...row,amount:10}]);
  assert.deepEqual(replacePayroll(entries,[],'2026-12'),[{...row,amount:10}]);
  assert.throws(()=>parseTransferRows(JSON.stringify([{...row,payrollMonth:'2026-13'}])));
});
test('failed validation or row limit does not remove the existing list',()=>{
  const entries=replacePayroll([row],[row],'2026-12');
  assert.throws(()=>replacePayroll(entries,[{...row,accountNumber:123}],'2026-12'));
  assert.equal(entries.length,2);
  assert.throws(()=>replacePayroll(Array.from({length:1000},()=>({...row})),[row],'2026-12'),/1,000/);
});
