import {
  levels,
  skills,
  songs,
  goals,
  difficulty,
  errors,
  weekdays,
  weekFocus,
  habitChecks,
} from './course.mjs';
import {
  dateKey,
  dateDisplay,
  weekday,
  buildPlan,
  newDraft,
  readState,
  storageKey,
  weakSpots,
  dueReviews,
  scheduleReview,
  weekTotals,
  plusDays,
} from './model.mjs';
import { mountScales } from './scales.mjs';

const shapes = {
  bolt: '<path d="m13 2-8 12h6l-1 8 9-12h-7l1-8z"/>',
  scales:
    '<path d="M4 5h16M4 12h16M4 19h16M9 5v14m6-14v14"/><circle cx="7" cy="12" r="2" fill="currentColor"/><circle cx="17" cy="5" r="2" fill="currentColor"/>',
  repeat: '<path d="m17 2 4 4-4 4M21 6H7a4 4 0 0 0-4 4m4 12-4-4 4-4m-4 4h14a4 4 0 0 0 4-4"/>',
  log: '<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18m3-13h4m-4 4h4M3 8h2m-2 5h2m-2 5h2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  gauge: '<path d="M4 17a9 9 0 1 1 16 0zm8-3 4-5"/>',
  metro: '<path d="M8 3h8l4 18H4zM10 17l6-9m-7 9h2"/>',
  play: '<path d="m8 5 12 7-12 7z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M9 5v14m6-14v14" stroke-width="3"/>',
  reset: '<path d="M4 10a8 8 0 1 1 .8 7M4 4v6h6"/>',
  next: '<path d="m5 6 9 6-9 6zm12 0v12"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
};
const icon = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[name] || ''}</svg>`;
const dailyDrill = [
  'Выбери один такт, сыграй его три раза и проверь чистоту атаки.',
  'Сыграй ритм на одной струне. Верни ноты и отдельно проверь паузы.',
  'Повтори фрагмент из очереди или разберись с последней ошибкой из журнала.',
  'Пропой фразу и сыграй её медленно. Следи за длительностью и окончанием нот.',
  'Соедини два коротких отрезка, уделив внимание стыку.',
  'Запиши 20–30 секунд под клик. Послушай, где ноты уходят вперёд или назад.',
  'Сыграй знакомый отрезок в комфортном темпе. Послушай, осталась ли старая ошибка.',
];
const trainer = document.querySelector('.guitar');
const $ = (selector) => trainer.querySelector(selector);
const navLinks = [...trainer.querySelectorAll('.practice-nav a')];
const main = $('#practice-screen'),
  dialog = $('#dialog');
const escape = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
const formatLevel = (i) => String(i + 1).padStart(2, '0');
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const selected = (a, b) => (a === b ? ' selected' : '');
const checked = (value) => (value ? ' checked' : '');
const button = (action, label, style = '', glyph = '', data = '', disabled = false) =>
  `<button type="button" class="btn ${style}" data-action="${action}" ${data} ${disabled ? 'disabled' : ''}>${glyph ? icon(glyph) : ''}${label}</button>`;
const iconButton = (action, label, glyph, data = '', disabled = false) =>
  button(action, '', 'icon-btn', glyph, `aria-label="${label}" title="${label}" ${data}`, disabled);
const pill = (label, accent = false) => `<span class="pill ${accent ? 'pill-accent' : ''}">${label}</span>`;
const head = (eyebrow, title, description) =>
  `<header class="page-head"><p class="eyebrow">${eyebrow}</p><h2 class="screen-title">${title}</h2><p>${description}</p></header>`;
const checks = (items, values, kind, id = '') =>
  `<div class="checks">${items.map((item, i) => `<label><input type="checkbox" data-check="${kind}" data-id="${id}" value="${i}"${checked(values.includes(i))}><span>${item}</span></label>`).join('')}</div>`;
const level = () => levels[state.prefs.level];
const plan = () => buildPlan(state);
const totalElapsed = () => state.draft.used.reduce((sum, ms) => sum + ms, 0);
const isDraft = () =>
  totalElapsed() > 0 ||
  Boolean(state.draft.deadline) ||
  state.draft.done.length > 0 ||
  state.draft.checks.length > 0 ||
  Boolean(state.draft.notes.trim()) ||
  state.draft.errors.length > 0;
const targetName = (key) => {
  const [kind, id] = key.split(':');
  return kind === 'skill' ? skills[id]?.title : songs[id]?.title + ' · ' + songs[id]?.part;
};
const dateLabel = (key) => dateDisplay(new Date(key + 'T12:00:00Z'), { day: 'numeric', month: 'short' });
const state = readState();
let page = '';
let toastTimer;
let searchText = '',
  songType = 'all',
  songLevel = 'all',
  exampleType = 'all';
let storageFailed = false;
let stopScalePlayback;

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    if (!storageFailed) {
      storageFailed = true;
      notify('Браузер не разрешил сохранить прогресс. Записи доступны до закрытия страницы.');
    }
  }
}
function notify(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 3500);
}
function route() {
  const selectedLink = navLinks.find((link) => link.hash === location.hash) ?? navLinks[0];
  const changed = Boolean(page);
  page = selectedLink.hash.slice(1);
  for (const link of navLinks) {
    if (link === selectedLink) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  render();
  if (changed) {
    main.focus({ preventScroll: true });
    $('.practice-nav').scrollIntoView({ block: 'nearest' });
  }
}
function render() {
  if (page === 'scales') {
    stopScalePlayback ||= mountScales(main);
    return;
  }
  stopScalePlayback?.();
  stopScalePlayback = null;
  const focus = document.activeElement;
  const action = focus?.dataset.action,
    key = focus?.dataset.id;
  main.innerHTML = {
    today: todayPage,
    path: pathPage,
    technique: techniquePage,
    songs: songsPage,
    review: reviewPage,
    journal: journalPage,
  }[page]();
  if (action && focus !== document.activeElement && !dialog.open) {
    [...main.querySelectorAll('[data-action]')]
      .find((el) => el.dataset.action === action && el.dataset.id === key)
      ?.focus({ preventScroll: true });
  }
  refreshTimer();
  updateMetro();
}
function songFor(current) {
  if (current.part !== null) return songs[current.part];
  const matches = songs.filter((song) => song.level === state.prefs.level + 1);
  return (
    matches.find((song) => song.type === current.songType) ||
    matches[(current.day === 5 ? 1 : 0) % matches.length]
  );
}
function weekControls(current, wide = false) {
  const monday = plusDays(dateKey(), -weekday());
  return `<div class="weekdays ${wide ? 'week-wide' : ''}" aria-label="Дни недели">${weekdays.map((label, i) => `<button type="button" class="day" data-action="day" data-id="${i}" aria-pressed="${i === current}" aria-label="${label}, ${weekFocus[i]}"><span class="day-name">${label}</span><small>${wide ? weekFocus[i] : dateLabel(plusDays(monday, i)).split(' ')[0]}</small></button>`).join('')}</div>`;
}
function stat(glyph, label, value) {
  return `<div class="stat"><span class="stat-symbol">${icon(glyph)}</span><div><small>${label}</small><strong>${value}</strong></div></div>`;
}
function todayPage() {
  const current = plan(),
    song = songFor(current),
    draft = state.draft;
  const active = Boolean(draft.deadline),
    ended = draft.done.length === current.blocks.length;
  const due = dueReviews(state).filter((review) => review.ready).length;
  const aim = state.target ? targetName(state.target.kind + ':' + state.target.id) : current.theme;
  const nextLabel = active
    ? 'К таймеру'
    : ended
      ? 'Сохранить занятие'
      : isDraft()
        ? 'Продолжить занятие'
        : 'Начать занятие';
  return `
    <section class="hero" aria-labelledby="hero-title">
      <div class="hero-inner">
        <p class="eyebrow">Уровень ${formatLevel(state.prefs.level)} из ${formatLevel(levels.length - 1)} · ${level().tag}</p>
        <h2 class="screen-title" id="hero-title">${level().title}</h2>
        <p>${level().description}</p>
        ${button('hero', nextLabel, 'btn-primary', active ? 'clock' : 'play')}
      </div>
    </section>
    <div class="overview">
      ${stat('clock', 'Время на занятие', state.prefs.time + ' минут')}
      ${stat('target', 'Твоя цель', goals[state.prefs.goal])}
      ${stat('gauge', 'Сложность', difficulty[state.prefs.difficulty])}
    </div>
    <div class="columns">
      <div class="column-stack">
        <section class="panel" id="practice">
          <div class="panel-heading"><div><h3>План занятия</h3><p class="muted fine">${escape(aim)}</p></div>${pill(state.prefs.time + ' МИН', true)}</div>
          <div class="plan-list">${current.blocks
            .map((block, i) => {
              const done = draft.done.includes(i),
                selectedBlock = draft.step === i && !ended;
              const description =
                i === 2
                  ? current.day === 2 || current.day === 6
                    ? 'Повтори отрезок, на котором раньше терял пульс. ' + song.title + ' · ' + song.part
                    : song.title + ' · ' + song.part
                  : block.description;
              return `<div class="plan-row ${done ? 'done' : ''} ${selectedBlock ? 'current' : ''}" ${selectedBlock ? 'aria-current="step"' : ''}><span class="plan-number">${done ? icon('check') : String(i + 1).padStart(2, '0')}</span><div><div class="plan-title">${block.title}</div><div class="plan-sub">${description}</div></div><span class="plan-time">${block.minutes} мин</span></div>`;
            })
            .join('')}</div>
          <div class="timer-line">
            <div><div class="muted fine">${ended ? 'Блоки завершены' : 'Таймер блока ' + (draft.step + 1)}</div><div class="timer" id="timer" role="timer">00:00</div></div>
            <div class="row">${button('timer', active ? 'Пауза' : 'Старт', 'btn-primary', active ? 'pause' : 'play', '', ended)}${iconButton('reset-timer', 'Сбросить таймер блока', 'reset', '', ended)}${iconButton('next-step', 'Завершить блок и перейти дальше', 'next', '', ended)}</div>
          </div>
          <details><summary>Как сыграть сегодняшний фрагмент</summary><p class="muted fine spaced">${song.goal} Строй ${song.tuning}. ${dailyDrill[current.day]}</p><p class="muted fine spaced">${skills[current.main].drill}</p><pre aria-label="Табулатура упражнения">${escape(skills[current.main].tab)}</pre></details>
          <details id="practice-checks" ${draft.checks.length ? 'open' : ''}><summary>Чек-лист техники · ${draft.checks.length}/${habitChecks.length}</summary>${checks(habitChecks, draft.checks, 'practice')}</details>
          <div class="session-tools"><span class="muted fine" id="elapsed">Практика 0:00</span>${button('finish', 'Записать занятие', '', 'log')}</div>
        </section>
      </div>
      <div class="column-stack">
        ${metroPanel()}
        <section class="panel"><div class="panel-heading"><h3>Эта неделя</h3><a class="fine accent" href="#path">Весь план →</a></div>${weekControls(current.day)}<p class="fine muted spaced">${due ? '<a class="accent" href="#review">К повторению сегодня · ' + due + ' →</a>' : 'В субботу запиши короткий дубль. В воскресенье оставь время на лёгкий повтор.'}</p></section>
      </div>
    </div>`;
}
function metroPanel() {
  return `<section class="panel metro" aria-labelledby="metro-title">
    <div class="panel-heading"><div class="heading-group">${icon('metro')}<h3 id="metro-title">Метроном</h3></div></div>
    <div class="metro-value">${iconButton('bpm', 'Уменьшить темп на 1 BPM', 'minus', 'data-id="-1"')}<div class="metro-number"><strong id="bpm-value">${state.prefs.bpm}</strong><small>BPM</small></div>${iconButton('bpm', 'Увеличить темп на 1 BPM', 'plus', 'data-id="1"')}</div>
    <input id="bpm-range" type="range" min="35" max="220" value="${state.prefs.bpm}" aria-label="Темп метронома, BPM">
    <div class="range-ends"><span>35 BPM</span><span>220 BPM</span></div>
    <div id="beats" class="metro-beats" aria-hidden="true"></div>
    <div class="metro-actions">
      ${button('metro', metronome.on ? 'Остановить' : 'Включить', '', metronome.on ? 'pause' : 'play', 'id="metro-button" aria-pressed="' + metronome.on + '"')}
      <select class="select meter" id="meter" aria-label="Количество долей в такте"><option value="4"${selected(state.prefs.meter, 4)}>4/4</option><option value="3"${selected(state.prefs.meter, 3)}>3/4</option><option value="2"${selected(state.prefs.meter, 2)}>2/4</option></select>
    </div>
  </section>`;
}
function pathPage() {
  const current = plan();
  const week = weekTotals(state.logs);
  return (
    head(
      'МАРШРУТ / 01–05',
      'Мой путь',
      'Начни с чистого звука и устойчивого пульса. Переходи дальше, когда можешь повторить результат несколько раз и слышишь его на записи.',
    ) +
    `<section class="panel spaced"><div class="panel-heading"><h3>План на неделю</h3>${pill(week.count + ' ЗАНЯТИЙ · ' + week.minutes + ' МИН', true)}</div>
    ${weekControls(current.day, true)}<p class="fine muted spaced">${weekFocus[current.day]} · ${state.prefs.time} мин. Выбор дня меняет блоки на странице «Сегодня».</p><div class="spaced"><a class="btn" href="#today">Открыть занятие ${icon('arrow')}</a></div>
    <div class="progress-track" role="progressbar" aria-label="Пройденные уровни" aria-valuemin="0" aria-valuemax="${levels.length}" aria-valuenow="${state.completed.length}"><span style="width:${(state.completed.length / levels.length) * 100}%"></span></div></section>
    <div class="levels spaced">${levels
      .map((item, i) => {
        const complete = state.completed.includes(i),
          currentLevel = i === state.prefs.level,
          values = state.gate[i] || [];
        return `<article class="panel level"><div class="large-index">${formatLevel(i)}</div><div>
        <div class="section-head"><h3>${item.title}</h3>${currentLevel ? pill('ТЕКУЩИЙ', true) : complete ? pill('ПРОЙДЕН', true) : pill(item.bpm + ' BPM')}</div>
        <p>${item.description}</p>
        <details ${currentLevel ? 'open' : ''}><summary>Критерии перехода</summary>${checks(item.gate, values, 'gate', i)}
        <div class="row">${button('level-done', complete ? 'Уровень пройден' : 'Завершить уровень', 'btn-primary', 'check', 'data-id="' + i + '"', complete || values.length !== item.gate.length)}
        ${!currentLevel ? button('choose-level', 'Выбрать уровень', '', 'arrow', 'data-id="' + i + '"') : ''}</div></details>
      </div></article>`;
      })
      .join('')}</div>`
  );
}
function techniquePage() {
  return (
    head(
      'ПОДГОТОВКА К ТЯЖЁЛОЙ МУЗЫКЕ',
      'Тяжёлая техника',
      'Шесть навыков с короткими оригинальными примерами. Начинай с чистого или слегка перегруженного звука. Прибавляй 2–5 BPM после трёх чистых повторов с расслабленными руками.',
    ) +
    `<div class="tabs" aria-label="Тип примера">${['Все', 'Рифф', 'Ритм', 'Соло'].map((type) => button('example', type, 'tab', '', 'data-id="' + type + '" aria-pressed="' + (exampleType === type || (exampleType === 'all' && type === 'Все')) + '"')).join('')}
      <a class="btn tab" href="#scales">${icon('scales')} Гаммы на грифе</a>
    </div>
    <div class="cards">${Object.entries(skills)
      .filter(([, skill]) => exampleType === 'all' || skill.kind === exampleType)
      .map(
        ([id, skill]) => `<article class="panel skill-card">
      <p class="eyebrow">${skill.tag} · ${skill.bpm} BPM ДЛЯ СТАРТА</p><h3>${skill.title}</h3><p class="fine">${skill.ru}</p>
      <p>${skill.intro}</p><p>${skill.drill}</p>
      <pre aria-label="Табулатура упражнения">${escape(skill.tab)}</pre>
      <div class="callout">${skill.error}</div>
      <details ${state.skillChecks[id]?.length ? 'open' : ''}><summary>Чек-лист техники</summary>${checks(skill.check, state.skillChecks[id] || [], 'skill', id)}</details>
      <div class="spaced">${button('target', 'В план занятия', '', 'plus', 'data-id="skill:' + id + '"')}</div>
    </article>`,
      )
      .join('')}</div>
    <section class="panel spaced"><h3>Как читать примеры</h3><p class="muted spaced">Нижняя E — шестая струна. Цифра показывает лад, стрелка — направление медиатора. PM обозначает palm muting, h — hammer-on, p — pull-off, b(10) — подтяжку до высоты ноты на 10-м ладу. Знак ~ показывает удержание ноты.</p><p class="muted spaced">Клик отмечает долю. Играй две равномерные ноты на долю для восьмых и четыре для шестнадцатых. На третьем уровне сыграй четыре шестнадцатые на первой доле и оставь вторую пустой. Повтори на третьей и четвёртой долях.</p></section>`
  );
}
function songResults() {
  const query = searchText.trim().toLowerCase();
  const list = songs
    .map((song, i) => ({ ...song, i }))
    .filter(
      (song) =>
        (songType === 'all' || song.type === songType) &&
        (songLevel === 'all' || String(song.level) === songLevel) &&
        (!query || [song.title, song.artist, song.part].join(' ').toLowerCase().includes(query)),
    );
  return list.length
    ? `<div class="cards">${list
        .map(
          (song) => `<article class="panel song">
    <p class="eyebrow">УРОВЕНЬ ${formatLevel(song.level - 1)} · ${song.type}</p><div><h3>${song.title}</h3><p class="fine">${song.artist} · ${song.part}</p></div>
    <p>${song.goal}</p>
    <div class="row">${pill(song.tuning)}${button('target', 'В план', '', 'plus', 'data-id="song:' + song.i + '"')}</div>
  </article>`,
        )
        .join('')}</div>`
    : '<div class="empty">Совпадений нет. Измени фильтр или запрос.</div>';
}
function songsPage() {
  return (
    head(
      'РЕПЕРТУАР / 10 ФРАГМЕНТОВ',
      'Каталог песен',
      'Подборка фрагментов от первого риффа до короткого соло. Уровень относится к указанному фрагменту. Темп записи можно освоить постепенно.',
    ) +
    `<div class="filter-bar">
    <label class="field"><strong>Поиск</strong><input id="song-search" type="search" placeholder="Песня или группа" value="${escape(searchText)}"></label>
    <label class="field"><strong>Уровень</strong><select class="select" id="song-level"><option value="all">Все уровни</option>${levels.map((item, i) => `<option value="${i + 1}"${selected(songLevel, String(i + 1))}>${i + 1} · ${item.title}</option>`).join('')}</select></label>
    <label class="field"><strong>Тип</strong><select class="select" id="song-type"><option value="all">Все фрагменты</option>${['Рифф', 'Ритм', 'Соло', 'Арпеджио'].map((type) => `<option${selected(songType, type)}>${type}</option>`).join('')}</select></label>
  </div>
  <div id="song-results" aria-live="polite">${songResults()}</div>
  <section class="panel spaced"><h3>Инструменты для занятий</h3><div class="stack spaced">
    <p><a class="accent" href="https://www.seventhstring.com/xscribe/overview.html" target="_blank" rel="noopener noreferrer">Transcribe! ↗</a> <span class="muted">Зацикли один такт записи и замедли его для разбора на слух.</span></p>
    <p><a class="accent" href="https://yousician.com/guitar-tuner" target="_blank" rel="noopener noreferrer">GuitarTuna ↗</a> <span class="muted">Проверь строй E–A–D–G–B–E перед занятием.</span></p>
    <p><strong>Медиатор.</strong> <span class="muted">Попробуй жёсткий медиатор около 1 мм. Касайся струны кончиком, чтобы медиатор легко проходил через неё.</span></p>
    <p><strong>Диктофон.</strong> <span class="muted">Запиши 20–30 секунд, затем послушай в наушниках и выбери один параметр для исправления: пульс, шум или интонацию.</span></p>
    <p><strong>Enya Inspire One.</strong> <span class="muted">Сначала послушай упражнение на чистом звуке. Затем добавь умеренный перегруз и проверь, какие соседние струны стали слышнее.</span></p>
  </div></section>`
  );
}
function reviewPage() {
  const spots = weakSpots(state),
    reviews = dueReviews(state);
  return (
    head(
      'ПОВТОРЕНИЕ / 1 · 3 · 7 · 14 ДНЕЙ',
      'Повторение',
      'Здесь появляются упражнения из журнала. После чистого повтора в назначенный день интервал увеличивается. Если ошибка возвращается, повтор запланирован на следующий день.',
    ) +
    `<div class="columns"><section class="panel"><div class="panel-heading"><h3>Очередь повторений</h3>${pill(reviews.filter((item) => item.ready).length + ' ГОТОВО', true)}</div>
      ${reviews.length ? reviews.map((item) => `<div class="log-row"><strong>${escape(targetName(item.key))}</strong><div class="row spaced">${pill(item.ready ? 'ПОРА ПОВТОРИТЬ' : dateLabel(item.due), item.ready)}${button('target', 'Добавить в занятие', '', 'repeat', 'data-id="' + item.key + '"')}</div></div>`).join('') : '<p class="empty">Сохрани первое занятие. Техника или выбранный фрагмент появится здесь автоматически.</p>'}
    </section><section class="panel"><div class="panel-heading"><h3>Слабые места</h3></div>
      ${spots.length ? spots.map(([id, spot]) => `<div class="log-row"><strong>${errors[id]}</strong><p class="muted fine">Отмечено: ${spot.count} · ${skills[spot.skill].title}</p><div class="row spaced">${button('target', 'Отработать', '', 'bolt', 'data-id="skill:' + spot.skill + '"')}${button('resolve', 'Исправлено', 'btn-quiet', 'check', 'data-id="' + id + '"')}</div></div>`).join('') : '<p class="empty">Отметь ошибки при сохранении занятия. Здесь появятся упражнения для их отработки.</p>'}
    </section></div>`
  );
}
function journalPage() {
  const week = weekTotals(state.logs),
    allMin = Math.round(state.logs.reduce((sum, log) => sum + log.seconds, 0) / 60);
  return (
    head(
      'ПРОГРЕСС / ЖУРНАЛ',
      'Журнал',
      'Сравнивай записи по времени практики, темпу и чистоте. В заметке оставляй одну конкретную задачу для следующего занятия.',
    ) +
    `<div class="overview">${stat('log', 'Всего занятий', state.logs.length)}${stat('clock', 'Время практики', allMin + ' мин')}${stat('calendar', 'На этой неделе', week.count + ' зан. · ' + week.minutes + ' мин')}</div>
    <section class="panel"><div class="panel-heading"><h3>История занятий</h3><a href="#today" class="fine accent">К занятию →</a></div>
    ${
      state.logs.length
        ? state.logs
            .map(
              (
                log,
              ) => `<article class="log-row"><div class="section-head"><div><h3>${escape(targetName(log.key))}</h3><p class="fine muted">${levels[log.level].title} · ${dateLabel(log.date)} ${dateDisplay(new Date(log.at), { hour: '2-digit', minute: '2-digit' })}</p></div>${pill(log.bpm + ' BPM', true)}</div>
    <div class="row">${pill(log.seconds ? formatTime(log.seconds) + ' ПРАКТИКИ' : 'БЕЗ ТАЙМЕРА')}${log.clean ? pill('ЧИСТЫЙ ПОВТОР', true) : ''}${log.errors.map((id) => pill(errors[id])).join('')}</div>
    ${log.notes ? `<p class="muted spaced">${escape(log.notes)}</p>` : ''}</article>`,
            )
            .join('')
        : '<p class="empty">Пока нет записей. После занятия нажми «Записать занятие», чтобы сохранить темп и заметки.</p>'
    }</section>`
  );
}

const formatTime = (seconds) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
function timerRemaining() {
  const draft = state.draft;
  const duration = plan().blocks[draft.step].minutes * 60000;
  if (draft.done.includes(draft.step)) return 0;
  return draft.deadline ? Math.max(0, draft.deadline - Date.now()) : duration - draft.used[draft.step];
}
function refreshTimer() {
  const timer = $('#timer'),
    elapsed = $('#elapsed');
  if (!timer) return;
  const remaining = timerRemaining();
  const duration = plan().blocks[state.draft.step].minutes * 60000;
  const activeElapsed = state.draft.deadline
    ? Math.max(0, duration - state.draft.used[state.draft.step] - remaining)
    : 0;
  timer.textContent = formatTime(Math.ceil(remaining / 1000)).padStart(5, '0');
  elapsed.textContent = 'Практика ' + formatTime(Math.floor((totalElapsed() + activeElapsed) / 1000));
}
function pauseTimer() {
  const draft = state.draft;
  if (!draft.deadline) return;
  draft.used[draft.step] = plan().blocks[draft.step].minutes * 60000 - timerRemaining();
  draft.deadline = null;
}
function advanceTimer() {
  const draft = state.draft;
  if (draft.done.includes(draft.step)) return;
  draft.day ??= plan().day;
  pauseTimer();
  draft.done.push(draft.step);
  if (draft.step < plan().blocks.length - 1) draft.step++;
  persist();
  if (!dialog.open) render();
}
function toggleTimer() {
  if (state.draft.deadline) pauseTimer();
  else if (!state.draft.done.includes(state.draft.step)) {
    state.draft.day ??= plan().day;
    state.draft.deadline = Date.now() + timerRemaining();
  }
  persist();
  render();
}

const metronome = {
  on: false,
  pending: false,
  context: null,
  next: 0,
  beat: 0,
  visual: -1,
  queue: [],
  interval: null,
};
function updateMetro() {
  const bpm = $('#bpm-value'),
    range = $('#bpm-range'),
    dots = $('#beats'),
    toggle = $('#metro-button');
  if (!bpm) return;
  bpm.textContent = state.prefs.bpm;
  range.value = state.prefs.bpm;
  toggle.innerHTML = icon(metronome.on ? 'pause' : 'play') + (metronome.on ? 'Остановить' : 'Включить');
  toggle.setAttribute('aria-pressed', metronome.on);
  if (dots.children.length !== state.prefs.meter)
    dots.innerHTML = Array.from({ length: state.prefs.meter }, () => '<span class="beat"></span>').join('');
  [...dots.children].forEach((dot, i) => dot.classList.toggle('on', metronome.on && metronome.visual === i));
}
function setBpm(bpm) {
  state.prefs.bpm = clamp(Math.round(bpm), 35, 220);
  persist();
  updateMetro();
}
function scheduler() {
  const metro = metronome,
    context = metro.context,
    now = context.currentTime;
  if (metro.next < now - 0.1) metro.next = now + 0.04;
  while (metro.next < now + 0.1) {
    const start = metro.next,
      oscillator = context.createOscillator(),
      volume = context.createGain();
    oscillator.frequency.value = metro.beat === 0 ? 1320 : 850;
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(metro.beat === 0 ? 0.25 : 0.17, start + 0.003);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.055);
    oscillator.connect(volume);
    volume.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.056);
    oscillator.onended = () => {
      oscillator.disconnect();
      volume.disconnect();
    };
    metro.queue.push({ start, beat: metro.beat, oscillator });
    metro.beat = (metro.beat + 1) % state.prefs.meter;
    metro.next += 60 / state.prefs.bpm;
  }
  while (metro.queue.length && metro.queue[0].start <= now) {
    metro.visual = metro.queue.shift().beat;
    updateMetro();
  }
}
async function toggleMetro() {
  const metro = metronome;
  if (metro.pending) return;
  if (metro.on) {
    clearInterval(metro.interval);
    metro.queue.forEach(({ oscillator }) => oscillator.stop());
    metro.queue = [];
    metro.on = false;
    metro.visual = -1;
    updateMetro();
    return;
  }
  try {
    metro.pending = true;
    metro.context ||= new AudioContext();
    await metro.context.resume();
    metro.on = true;
    metro.beat = 0;
    metro.next = metro.context.currentTime + 0.06;
    metro.interval = setInterval(scheduler, 25);
    updateMetro();
  } catch {
    notify('Не удалось включить звук метронома в этом браузере.');
  } finally {
    metro.pending = false;
  }
}
function openDialog(title, content) {
  dialog.innerHTML = `<div class="panel-heading"><h2 id="dialog-title">${title}</h2>${iconButton('close', 'Закрыть', 'x')}</div>${content}`;
  if (!dialog.open) dialog.showModal();
}
function settings() {
  const p = state.prefs;
  openDialog(
    'Настройки практики',
    `<form id="preferences">
    <p class="muted fine">Выбери удобный объём и приоритет. Темп можно менять прямо в метрономе.</p>
    <div class="field-grid spaced">
      <label class="field"><strong>Минут на занятие</strong><input type="number" min="10" max="60" name="time" value="${p.time}" required></label>
      <label class="field"><strong>Темп, BPM</strong><input type="number" min="35" max="220" name="bpm" value="${p.bpm}" required></label>
      <label class="field"><strong>Цель</strong><select class="select" name="goal">${Object.entries(goals)
        .map(([id, label]) => `<option value="${id}"${selected(p.goal, id)}>${label}</option>`)
        .join('')}</select></label>
      <label class="field"><strong>Сложность</strong><select class="select" name="difficulty">${Object.entries(
        difficulty,
      )
        .map(([id, label]) => `<option value="${id}"${selected(p.difficulty, id)}>${label}</option>`)
        .join('')}</select></label>
      <label class="field"><strong>Уровень</strong><select class="select" name="level">${levels.map((item, i) => `<option value="${i}"${selected(p.level, i)}>${i + 1} · ${item.title}</option>`).join('')}</select></label>
    </div>
    <p class="fine muted spaced" id="form-status" aria-live="polite"></p>
    <div class="actions">${button('close', 'Отмена')}<button class="btn btn-primary" type="submit">Сохранить</button></div>
  </form>`,
  );
}
function finish() {
  const draft = state.draft;
  openDialog(
    'Запись занятия',
    `<form id="save-session">
    <p class="fine muted">В журнал попадут время таймера, текущий BPM и выбранный фрагмент или техника.</p>
    <label class="field spaced"><strong>Что получилось и что повторить</strong><textarea name="notes" maxlength="1200" placeholder="Например, на переходе E7 → A5 слышен щелчок. Повторить на 55 BPM.">${escape(draft.notes)}</textarea></label>
    <fieldset class="error-list"><legend>Замеченные ошибки</legend><div class="checks">${Object.entries(
      errors,
    )
      .map(
        ([id, label]) =>
          `<label><input type="checkbox" name="error" value="${id}"${checked(draft.errors.includes(id))}><span>${label}</span></label>`,
      )
      .join('')}</div></fieldset>
    <div class="checks"><label><input type="checkbox" name="clean"${draft.errors.length ? ' disabled' : ''}><span>Три чистых повтора подряд</span></label></div>
    <div class="actions">${button('close', 'Отмена')}<button class="btn btn-primary" type="submit">В журнал</button></div>
  </form>`,
  );
}
function saveSession(data) {
  pauseTimer();
  const draft = state.draft,
    current = plan();
  const at = Date.now(),
    date = dateKey(new Date(at));
  const target = state.target;
  const key = target ? target.kind + ':' + target.id : 'skill:' + current.main;
  const clean = data.has('clean') && !draft.errors.length;
  state.logs.unshift({
    at,
    date,
    key,
    level: state.prefs.level,
    bpm: state.prefs.bpm,
    seconds: Math.round(totalElapsed() / 1000),
    notes: draft.notes.trim(),
    errors: draft.errors,
    clean,
  });
  scheduleReview(state, key, clean, date);
  state.draft = newDraft();
  state.target = null;
  state.day = null;
  persist();
  dialog.close();
  if (location.hash === '#journal') render();
  else location.hash = 'journal';
  notify('Занятие сохранено. Повтор добавлен в очередь.');
}
function chooseTarget(key) {
  if (isDraft()) {
    notify('Сохрани текущее занятие в журнал, затем выбери другой фрагмент.');
    return;
  }
  const [kind, id] = key.split(':');
  state.target = { kind, id };
  if (kind === 'skill') state.prefs.bpm = skills[id].bpm;
  persist();
  if (page === 'today') render();
  else location.hash = 'today';
  notify('Добавлено в план занятия.');
}
function chooseLevel(i) {
  if (state.prefs.level === i) return;
  if (isDraft()) {
    notify('Сохрани текущее занятие перед сменой уровня.');
    return;
  }
  state.prefs.level = i;
  state.prefs.bpm = levels[i].bpm;
  state.target = null;
  persist();
  render();
  notify('Выбран уровень «' + levels[i].title + '».');
}
function flip(values, value, on) {
  return on ? [...new Set([...values, value])] : values.filter((item) => item !== value);
}
const actions = {
  settings,
  close: () => dialog.close(),
  finish,
  metro: toggleMetro,
  timer: toggleTimer,
  hero: () => {
    if (state.draft.done.length === plan().blocks.length) {
      finish();
      return;
    }
    if (!state.draft.deadline) toggleTimer();
    $('#practice').scrollIntoView({ block: 'nearest' });
  },
  bpm: (id) => setBpm(state.prefs.bpm + Number(id)),
  'reset-timer': () => {
    state.draft.deadline = null;
    state.draft.used[state.draft.step] = 0;
    if (!isDraft()) state.draft.day = null;
    persist();
    render();
  },
  'next-step': advanceTimer,
  day: (id) => {
    const day = Number(id);
    if (plan().day === day) return;
    if (isDraft()) {
      notify('Сохрани текущее занятие перед сменой дня.');
      return;
    }
    state.day = day === weekday() ? null : day;
    persist();
    render();
  },
  'choose-level': (id) => chooseLevel(Number(id)),
  'level-done': (id) => {
    const i = Number(id);
    if (state.gate[i]?.length !== levels[i].gate.length || state.completed.includes(i)) return;
    state.completed.push(i);
    persist();
    render();
    notify(
      i === levels.length - 1
        ? 'Финальный уровень пройден.'
        : 'Уровень пройден. Следующий можно выбрать в маршруте.',
    );
  },
  example: (id) => {
    exampleType = id === 'Все' ? 'all' : id;
    render();
  },
  target: chooseTarget,
  resolve: (id) => {
    state.resolved[id] = Date.now();
    persist();
    render();
    notify('Ошибка отмечена как исправленная.');
  },
};
trainer.addEventListener('click', (event) => {
  const control = event.target.closest('[data-action]');
  if (control && !control.disabled) actions[control.dataset.action]?.(control.dataset.id);
});
trainer.addEventListener('input', (event) => {
  const input = event.target;
  if (input.id === 'bpm-range') setBpm(Number(input.value));
  if (input.id === 'song-search') {
    searchText = input.value;
    $('#song-results').innerHTML = songResults();
  }
  if (input.name === 'notes' && input.closest('#save-session')) {
    state.draft.notes = input.value;
    persist();
  }
});
trainer.addEventListener('change', (event) => {
  const input = event.target;
  const { check, id } = input.dataset;
  if (check) {
    const value = Number(input.value);
    if (check === 'practice') {
      state.draft.checks = flip(state.draft.checks, value, input.checked);
      $('#practice-checks summary').textContent =
        'Чек-лист техники · ' + state.draft.checks.length + '/' + habitChecks.length;
    } else if (check === 'gate') {
      state.gate[id] = flip(state.gate[id] || [], value, input.checked);
      input.closest('details').querySelector('[data-action="level-done"]').disabled =
        state.completed.includes(Number(id)) || state.gate[id].length !== levels[id].gate.length;
    } else if (check === 'skill') {
      state.skillChecks[id] = flip(state.skillChecks[id] || [], value, input.checked);
    }
    persist();
  }
  if (input.name === 'error' && input.closest('#save-session')) {
    state.draft.errors = flip(state.draft.errors, input.value, input.checked);
    const clean = input.form.elements.clean;
    clean.disabled = Boolean(state.draft.errors.length);
    if (clean.disabled) clean.checked = false;
    persist();
  }
  if (input.id === 'meter') {
    state.prefs.meter = Number(input.value);
    metronome.beat = 0;
    metronome.visual = -1;
    persist();
    updateMetro();
  }
  if (input.id === 'song-level' || input.id === 'song-type') {
    if (input.id === 'song-level') songLevel = input.value;
    else songType = input.value;
    $('#song-results').innerHTML = songResults();
  }
});
trainer.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.target,
    data = new FormData(form);
  if (form.id === 'save-session') {
    saveSession(data);
    return;
  }
  if (form.id !== 'preferences') return;
  const next = {
    ...state.prefs,
    time: Number(data.get('time')),
    bpm: Number(data.get('bpm')),
    level: Number(data.get('level')),
    goal: data.get('goal'),
    difficulty: data.get('difficulty'),
  };
  const changesPlan = ['time', 'level', 'goal', 'difficulty'].some((key) => next[key] !== state.prefs[key]);
  if (isDraft() && changesPlan) {
    $('#form-status').textContent =
      'Сохрани текущее занятие перед изменением плана. Темп доступен в метрономе.';
    return;
  }
  if (next.level !== state.prefs.level) state.target = null;
  state.prefs = next;
  persist();
  dialog.close();
  render();
  notify('Настройки сохранены.');
});

$('#practice-date').textContent = dateDisplay(new Date(), { weekday: 'long', day: 'numeric', month: 'long' });
window.addEventListener('hashchange', route);
route();
setInterval(() => {
  if (!state.draft.deadline) return;
  if (timerRemaining() === 0) {
    advanceTimer();
    notify(
      state.draft.done.length === plan().blocks.length
        ? 'План выполнен. Сохрани запись занятия.'
        : 'Блок завершён. Запусти следующий, когда будешь готов.',
    );
  } else refreshTimer();
}, 180);
