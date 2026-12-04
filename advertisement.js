import { extractAdvertisement, groupAdvertisementText } from './advertisement-data.js?v=20261204-accounts';
const $ = id => document.getElementById(id);
let result = null;
let busy = false;
function updateExtractButton() {
  $('extract').disabled = busy || $('excel-files').files.length !== 2;
}
function status(text) {
  $('status').textContent = text;
  $('status').hidden = !text;
}
function reset() {
  result = null; $('preview').value = ''; $('grouped-preview').value = '';
  $('download').disabled = true; $('download-grouped').disabled = true;
  status('');
}
$('excel-files').addEventListener('change', () => {
  reset();
  const files = Array.from($('excel-files').files);
  $('selected-files').textContent = files.length ? `${files.length}개 선택: ${files.map(file => file.name).join(', ')}` : '선택한 파일이 없습니다.';
  if (files.length && files.length !== 2) status('엑셀 파일을 정확히 2개 선택하세요.');
  updateExtractButton();
});
$('extract-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  reset();
  busy = true; updateExtractButton();
  const inputs = ['excel-files'];
  const files = Array.from($('excel-files').files);
  inputs.forEach(id => $(id).disabled = true);
  try {
    if (!window.XLSX) throw new Error('엑셀 읽기 기능을 불러오지 못했습니다. 새로고침하세요.');
    if (files.length !== 2) throw new Error('엑셀 파일을 정확히 2개 선택하세요.');
    const workbooks = [];
    for (const file of files) {
      if (!/\.xlsx?$/i.test(file.name)) throw new Error(`${file.name}: .xls 또는 .xlsx 파일을 선택하세요.`);
      if (file.size > 20 * 1024 * 1024) throw new Error(`${file.name}: 20MB 이하 파일을 선택하세요.`);
      const workbook = window.XLSX.read(await file.arrayBuffer(), { type: 'array' });
      workbooks.push({ name: file.name, sheets: workbook.SheetNames.map(name => ({ name,
        rows: window.XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1, defval: '', raw: false }) })) });
    }
    result = extractAdvertisement(workbooks);
    $('preview').value = result.text;
    result.groupedText = groupAdvertisementText(result.text);
    $('grouped-preview').value = result.groupedText;
    $('download').disabled = !result.count;
    $('download-grouped').disabled = !result.groupedText;
    status(result.count ? '' : '적요가 있는 행이나 장학헌금 항목이 없습니다.');
  } catch (error) { status(`추출 실패: ${error.message}`); }
  finally { busy = false; inputs.forEach(id => $(id).disabled = false); updateExtractButton(); }
});
function downloadText(text, filename) {
  if (!result?.count) return;
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = filename;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('download').addEventListener('click', () => downloadText(result?.text, '광고_추출.txt'));
$('download-grouped').addEventListener('click', () => downloadText(result?.groupedText, '광고_이름목록.txt'));
updateExtractButton();
