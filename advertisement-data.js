const clean = value => String(value ?? '').replace(/[\r\n\t\u0085\u2028\u2029]+/g, ' ').trim();
const label = value => clean(value).replace(/\s/g, '');

export function groupAdvertisementText(text) {
  const groups = new Map();
  for (const line of text.split(/\r?\n/)) {
    if (!line) continue;
    const [subject = '', donor = '', notes = ''] = line.split('\t');
    const account = label(subject);
    const scholarship = account === '장학헌금';
    if (!scholarship && account !== '후원금' && account !== '주일헌금-특별감사') continue;
    if (!scholarship && !notes) continue;
    const title = scholarship ? '장학헌금' : notes;
    const key = JSON.stringify([scholarship, title]);
    if (!groups.has(key)) groups.set(key, { title, names: [] });
    if (donor) groups.get(key).names.push(donor);
  }
  return Array.from(groups.values(), ({ title, names }) =>
    `${title} : ${names.join(', ')}`
  ).join('\r\n');
}

export function extractAdvertisement(workbooks) {
  if (workbooks.length !== 2) throw new Error('엑셀 파일을 정확히 2개 선택하세요.');
  const lines = [];
  const keys = ['과목', '헌금자', '적요'];
  for (const workbook of workbooks) {
    let found = false;
    for (const sheet of workbook.sheets) {
      const header = sheet.rows.findIndex(row => keys.every(key => row.map(label).includes(key)));
      if (header < 0) continue;
      found = true;
      const labels = sheet.rows[header].map(label);
      const columns = keys.map(key => {
        if (labels.filter(value => value === key).length !== 1) throw new Error(`${workbook.name}: ${sheet.name}의 ${key} 열이 중복됩니다.`);
        return labels.indexOf(key);
      });
      for (const row of sheet.rows.slice(header + 1)) {
        if (columns.every((column, index) => label(row[column]) === keys[index])) continue;
        const values = columns.map(column => clean(row[column]));
        if (values[2] || values[0] === '장학헌금') lines.push(values.join('\t'));
      }
    }
    if (!found) throw new Error(`${workbook.name}: 과목·헌금자·적요 열이 있는 시트를 찾을 수 없습니다.`);
  }
  return { text: lines.length ? lines.join('\r\n') + '\r\n' : '', count: lines.length };
}
