export function monthCells(month, records) {
  if (!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('조회할 월을 선택하세요.');
  const first = new Date(`${month}-01T00:00:00Z`);
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth()+1, 0)).getUTCDate();
  const saved = new Map(records.map(record => [record.date,record]));
  return [...Array(first.getUTCDay()).fill(null), ...Array.from({length:days},(_,i)=>{
    const date = `${month}-${String(i+1).padStart(2,'0')}`;
    return {date,day:i+1,record:saved.get(date)};
  })];
}

export function mountSavedCalendar(host, onSelect, initialMonth) {
  let records = [], selected = '', disabled = true;
  const navigation = document.createElement('div'); navigation.className = 'calendar-navigation';
  const previous = document.createElement('button'), next = document.createElement('button'), month = document.createElement('input');
  previous.type = next.type = 'button'; previous.textContent = '‹'; next.textContent = '›';
  previous.setAttribute('aria-label','이전 달'); next.setAttribute('aria-label','다음 달');
  month.type = 'month'; month.min = '1000-01'; month.max = '9999-12'; month.value = initialMonth;
  month.setAttribute('aria-label','기록 조회 월');
  navigation.append(previous,month,next);
  const grid = document.createElement('div'); grid.className = 'saved-calendar-grid';
  const status = document.createElement('p'); status.className = 'hint'; status.setAttribute('role','status');
  host.append(navigation,grid,status);
  function render() {
    grid.replaceChildren();
    for (const label of ['일','월','화','수','목','금','토']) {
      const day = document.createElement('span'); day.textContent = label; grid.append(day);
    }
    let count = 0;
    for (const cell of monthCells(month.value,records)) {
      if (!cell) { grid.append(document.createElement('span')); continue; }
      const button = document.createElement('button'); button.type = 'button'; button.textContent = String(cell.day);
      button.disabled = disabled || !cell.record;
      if (cell.record) { count++; button.className = 'saved-day'; }
      button.setAttribute('aria-label',`${cell.date} ${cell.record ? `저장된 기록 ${cell.record.count}건` : '저장된 기록 없음'}`);
      button.setAttribute('aria-pressed',String(selected === cell.date));
      button.onclick = () => { if (disabled || !cell.record) return; selected = cell.date; render(); onSelect(cell.date); };
      grid.append(button);
    }
    previous.disabled = next.disabled = month.disabled = disabled;
    status.textContent = disabled ? '로그인 후 기록을 확인할 수 있습니다.' : count ? `진한 날짜에 저장된 기록이 있습니다. (${count}일)` : '이 달에는 저장된 기록이 없습니다.';
  }
  function move(delta) {
    const date = new Date(`${month.value}-01T00:00:00Z`); date.setUTCMonth(date.getUTCMonth()+delta);
    const value = date.toISOString().slice(0,7); if (value < month.min || value > month.max) return;
    month.value = value; render();
  }
  previous.onclick = () => move(-1); next.onclick = () => move(1);
  month.onchange = () => { if (!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month.value)) month.value = initialMonth; render(); };
  render();
  return {
    setRecords(value) { records = value; if (!records.some(item=>item.date === selected)) selected = ''; render(); },
    setSelected(value) { selected = value; if (value) month.value = value.slice(0,7); render(); },
    setDisabled(value) { if (disabled !== value) { disabled = value; render(); } }
  };
}
