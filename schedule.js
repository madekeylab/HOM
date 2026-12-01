// 예약 계산 로직 (브라우저와 Node 테스트 양쪽에서 사용)

export const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

function atTime(base, hhmm) {
  const [h, m] = (hhmm || '09:00').split(':').map(Number);
  const d = new Date(base);
  d.setHours(h, m, 0, 0);
  return d;
}

/**
 * 다음 실행 시각(ms)을 계산한다. 실행 예정이 없으면 null.
 * @param {object} s  schedule: {freq, time, days, onceAt, every, unit}
 * @param {number} now 기준 시각(ms)
 * @param {number|null} lastRunAt 마지막 실행 시각(ms)
 */
export function computeNextRun(s, now, lastRunAt = null) {
  switch (s.freq) {
    case 'manual':
      return null;
    case 'once': {
      if (!s.onceAt) return null;
      const t = new Date(s.onceAt).getTime();
      if (Number.isNaN(t)) return null;
      if (lastRunAt && lastRunAt >= t) return null; // 이미 실행됨
      return t;
    }
    case 'daily': {
      let d = atTime(now, s.time);
      if (d.getTime() <= now) d.setDate(d.getDate() + 1);
      return d.getTime();
    }
    case 'weekly': {
      const days = (s.days && s.days.length ? s.days : [1]).map(Number);
      for (let i = 0; i <= 7; i++) {
        const d = atTime(now, s.time);
        d.setDate(d.getDate() + i);
        if (days.includes(d.getDay()) && d.getTime() > now) return d.getTime();
      }
      return null;
    }
    case 'interval': {
      const every = Math.max(1, Number(s.every) || 1);
      const ms = every * (s.unit === 'minutes' ? 60_000 : 3_600_000);
      const base = lastRunAt ?? now;
      return base + ms;
    }
    default:
      return null;
  }
}

export function describeSchedule(s) {
  const t = s.time || '09:00';
  switch (s.freq) {
    case 'manual': return '수동 실행';
    case 'once': {
      if (!s.onceAt) return '한 번 (시간 미지정)';
      return `한 번 · ${formatDateTime(new Date(s.onceAt).getTime())}`;
    }
    case 'daily': return `매일 ${t}`;
    case 'weekly': {
      const days = (s.days && s.days.length ? s.days : [1]).map(Number).sort();
      const label = days.length === 5 && days.join() === '1,2,3,4,5' ? '평일'
        : days.length === 2 && days.join() === '0,6' ? '주말'
        : days.length === 7 ? '매일'
        : days.map((d) => DAY_NAMES[d]).join('·');
      return `매주 ${label} ${t}`;
    }
    case 'interval':
      return `${Math.max(1, Number(s.every) || 1)}${s.unit === 'minutes' ? '분' : '시간'}마다`;
    default: return '';
  }
}

export function formatDateTime(ms) {
  if (!ms) return '-';
  const d = new Date(ms);
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const sameDay = d.toDateString() === now.toDateString();
  const tomorrow = new Date(now); tomorrow.setDate(now.getDate() + 1);
  if (sameDay) return `오늘 ${time}`;
  if (d.toDateString() === tomorrow.toDateString()) return `내일 ${time}`;
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DAY_NAMES[d.getDay()]}) ${time}`;
}

export function relative(ms, now = Date.now()) {
  const diff = ms - now;
  const abs = Math.abs(diff);
  const min = Math.round(abs / 60_000);
  let txt;
  if (min < 1) txt = '곧';
  else if (min < 60) txt = `${min}분`;
  else if (min < 60 * 24) txt = `${Math.round(min / 60)}시간`;
  else txt = `${Math.round(min / 1440)}일`;
  if (txt === '곧') return diff >= 0 ? '곧' : '방금';
  return diff >= 0 ? `${txt} 후` : `${txt} 전`;
}
