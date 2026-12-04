import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../advertisement-data.js', import.meta.url), 'utf8');
const { extractAdvertisement, groupAdvertisementText } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const book = (rows, name = '입력.xlsx') => ({name, sheets:[{name:'시트1',rows}]});
const header = ['과목','헌금자','적요'];
test('combines two files in order, ignores blank notes and preserves duplicate rows', () => {
  const first = book([header,['감사헌금','가','감사'],['주일','나','  '],['주일','다',null],['감사헌금','가','감사']]);
  const second = book([['적 요','과 목','헌금자'],['선교','목적헌금','라']]);
  const before = structuredClone([first, second]);
  assert.deepEqual(extractAdvertisement([first,second]), {count:3,text:'감사헌금\t가\t감사\r\n감사헌금\t가\t감사\r\n목적헌금\t라\t선교\r\n'});
  assert.deepEqual([first,second],before);
});
test('keeps zero notes and missing donor, flattens tabs/newlines and skips repeated headers', () => {
  assert.deepEqual(extractAdvertisement([book([header,['감사\n헌금',null,'첫째\r\n둘째\t셋째'],header,['주일','이름',0]]),book([header])]),
    {count:2,text:'감사 헌금\t\t첫째 둘째 셋째\r\n주일\t이름\t0\r\n'});
});
test('searches all sheets and allows empty result', () => {
  const input = book([['다른 표']]); input.sheets.push({name:'내역',rows:[header]});
  assert.deepEqual(extractAdvertisement([input,book([header])]),{count:0,text:''});
});

test('includes scholarship offerings with blank notes in either file without including other blank offerings', () => {
  const first = book([header,['장학헌금','가',null],['장학헌금','나',''],['장학헌금','다',' \t '],
    ['장학헌금','라'],['감사헌금','마',''],['장학헌금지원','바',null]]);
  const second = book([['적요','헌금자','과목'],['','사',' 장학헌금 '],['내용','아','장학헌금']]);
  assert.deepEqual(extractAdvertisement([first,second]), {count:6,
    text:'장학헌금\t가\t\r\n장학헌금\t나\t\r\n장학헌금\t다\t\r\n장학헌금\t라\t\r\n장학헌금\t사\t\r\n장학헌금\t아\t내용\r\n'});
});
test('rejects missing/duplicate headers and wrong number of files', () => {
  assert.throws(()=>extractAdvertisement([]),/2개/);
  assert.throws(()=>extractAdvertisement([book([header]),book([['과목','적요']])]),/찾을 수 없습니다/);
  assert.throws(()=>extractAdvertisement([book([[...header,'적요']]),book([header])]),/중복/);
});

test('only sponsorship, scholarships and Sunday special thanks appear in grouped output', () => {
  const result = extractAdvertisement([
    book([header,['후원금','가','선교사'],['주일헌금 - 특별감사','나','생일'],['장학헌금','다','']]),
    book([header,['후원금','라','선교사'],['후원금','가','선교사'],['장학헌금','마','다른 적요'],['선교헌금','바','생일'],['주일헌금-특별감사','사','생일']])
  ]);
  assert.equal(groupAdvertisementText(result.text), '선교사 : 가, 라, 가\r\n생일 : 나, 사\r\n장학헌금 : 다, 마');
  assert.equal(result.count,8);
});

test('grouping handles no rows and missing donors without inventing names', () => {
  assert.equal(groupAdvertisementText(''),'');
  assert.equal(groupAdvertisementText('후원금\t\t감사\r\n장학헌금\t\t\r\n'),'감사 : \r\n장학헌금 : ');
});

test('excludes all other accounts even when notes match allowed accounts', () => {
  const rows = ['주일헌금 - 십일조','감사헌금','특별감사','장학헌금지원','기타후원금','건축헌금']
    .map(subject => `${subject}\t이름\t감사`).join('\r\n');
  assert.equal(groupAdvertisementText(rows),'');
});
