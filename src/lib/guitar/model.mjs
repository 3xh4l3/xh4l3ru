import { levels, skills, weekFocus, errorSkill } from './course.mjs';

export const storageKey = 'rifflab.practice.v1';
export const tz = 'Europe/Moscow';
const dateParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: tz,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
export const dateKey = (date = new Date()) => {
  const parts = Object.fromEntries(dateParts.formatToParts(date).map(({ type, value }) => [type, value]));
  return [parts.year, parts.month, parts.day].join('-');
};
export const dateDisplay = (date, options) =>
  new Intl.DateTimeFormat('ru-RU', { timeZone: tz, ...options }).format(date);
export const weekday = (date = new Date()) => (new Date(dateKey(date) + 'T12:00:00Z').getUTCDay() + 6) % 7;
export const plusDays = (key, days) => {
  const date = new Date(key + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

export const defaults = { time: 25, goal: 'mixed', level: 0, bpm: 60, difficulty: 'regular', meter: 4 };
export const newDraft = () => ({
  step: 0,
  used: [0, 0, 0, 0],
  deadline: null,
  day: null,
  done: [],
  checks: [],
  notes: '',
  errors: [],
});
export const newState = () => ({
  prefs: { ...defaults },
  draft: newDraft(),
  day: null,
  target: null,
  gate: {},
  skillChecks: {},
  completed: [],
  logs: [],
  reviews: {},
  resolved: {},
});
export function readState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved) {
      return {
        ...newState(),
        ...saved,
        prefs: { ...defaults, ...saved.prefs },
        draft: { ...newDraft(), ...saved.draft },
      };
    }
  } catch {}
  return newState();
}

const prescriptions = {
  easy: 'Две доли за раз, четвертями или медленными восьмыми.',
  regular: 'Один такт из примера, три чистых повтора подряд.',
  stretch: 'Два такта подряд. Добавь смену струны или акцент, удерживая темп.',
};
export function buildPlan(state, actualDay = weekday()) {
  const { prefs, target } = state;
  const day = state.draft.day ?? state.day ?? actualDay;
  const level = levels[prefs.level];
  const songTypes = { riff: 'Рифф', rhythm: 'Ритм', solo: 'Соло' };
  const goalSkill = { riff: 'chords', rhythm: 'alternate', solo: 'legato' }[prefs.goal];
  let main = level.skills.includes(goalSkill) ? goalSkill : level.skills[day % level.skills.length];
  if (prefs.goal === 'solo' && prefs.level < 3) main = level.skills.includes('sync') ? 'sync' : 'alternate';
  if (target?.kind === 'skill') main = target.id;
  const technique = skills[main];
  const fractions = day === 2 || day === 6 ? [0.2, 0.3, 0.25] : [0.2, 0.36, 0.28];
  const minutes = fractions.map((ratio) => Math.floor(prefs.time * ratio));
  minutes.push(prefs.time - minutes.reduce((a, b) => a + b, 0));
  const part = target?.kind === 'song' ? target.id : null;
  return {
    main,
    day,
    theme: weekFocus[day],
    songType: songTypes[prefs.goal],
    part,
    blocks: [
      {
        title: 'Разогрев',
        description: 'Свободный хват. Открытая струна четвертями, затем восьмыми.',
        minutes: minutes[0],
      },
      { title: technique.title, description: prescriptions[prefs.difficulty], minutes: minutes[1] },
      {
        title: day === 5 ? 'Контрольная запись' : day === 2 || day === 6 ? 'Повторение' : 'Учебный фрагмент',
        description: '',
        minutes: minutes[2],
      },
      {
        title: 'Запись и разбор',
        description: 'Отметь один сбой и запиши конкретную задачу на следующий раз.',
        minutes: minutes[3],
      },
    ],
  };
}
export function weakSpots(state) {
  const result = {};
  for (const log of state.logs) {
    for (const error of log.errors) {
      if ((state.resolved[error] || 0) >= log.at) continue;
      result[error] ||= { count: 0, skill: errorSkill[error], last: log.at };
      result[error].count++;
      result[error].last = Math.max(result[error].last, log.at);
    }
  }
  return Object.entries(result).sort((a, b) => b[1].count - a[1].count || b[1].last - a[1].last);
}
export function dueReviews(state, today = dateKey()) {
  return Object.entries(state.reviews)
    .sort((a, b) => a[1].due.localeCompare(b[1].due))
    .map(([key, record]) => ({ key, ...record, ready: record.due <= today }));
}
export function scheduleReview(state, key, clean, today = dateKey()) {
  const intervals = [1, 3, 7, 14];
  const old = state.reviews[key];
  if (clean && old?.due > today) return;
  const stage = clean && old ? Math.min(old.stage + 1, intervals.length - 1) : 0;
  state.reviews[key] = { stage, due: plusDays(today, intervals[stage]) };
}
export const weekTotals = (logs, date = new Date()) => {
  const today = dateKey(date);
  const monday = plusDays(today, -weekday(date));
  const week = logs.filter((log) => log.date >= monday && log.date <= today);
  return { count: week.length, minutes: Math.round(week.reduce((sum, log) => sum + log.seconds, 0) / 60) };
};
