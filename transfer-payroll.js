import { parseTransferRows } from './transfer-data.js?v=payroll-block-v1';

export function removePayroll(rows) {
  return rows.filter(row => row.payrollMonth === undefined);
}

export function replacePayroll(rows, payroll, month) {
  if (typeof month !== 'string' || !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('급여 월을 확인하세요.');
  const next = [...parseTransferRows(JSON.stringify(payroll)).map(row => ({...row,payrollMonth:month})), ...removePayroll(rows)];
  if (next.length > 1000) throw new Error('급여를 포함한 전체 목록은 1,000건 이하여야 합니다.');
  return next;
}
