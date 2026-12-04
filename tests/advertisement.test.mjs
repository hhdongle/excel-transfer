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

test('groups by subject and notes across files, preserving first appearance and duplicate names', () => {
  const result = extractAdvertisement([
    book([header,['감사헌금','가','생일'],['감사헌금','나','건강'],['장학헌금','다','']]),
    book([header,['감사헌금','라','생일'],['감사헌금','가','생일'],['장학헌금','마',null],['선교헌금','바','생일']])
  ]);
  assert.equal(groupAdvertisementText(result.text), '감사헌금-생일 가, 라, 가\r\n감사헌금-건강 나\r\n장학헌금 다, 마\r\n선교헌금-생일 바');
  assert.equal(result.count,7);
});

test('grouping handles no rows and missing donors without inventing names', () => {
  assert.equal(groupAdvertisementText(''),'');
  assert.equal(groupAdvertisementText('감사헌금\t\t감사\r\n장학헌금\t\t\r\n'),'감사헌금-감사\r\n장학헌금');
});
