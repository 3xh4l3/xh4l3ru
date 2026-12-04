const letters = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const naturalPitches = [0, 2, 4, 5, 7, 9, 11];
const roots = [
  ['C', 'До'],
  ['C♯', 'До-диез'],
  ['D', 'Ре'],
  ['E♭', 'Ми-бемоль'],
  ['E', 'Ми'],
  ['F', 'Фа'],
  ['F♯', 'Фа-диез'],
  ['G', 'Соль'],
  ['A♭', 'Ля-бемоль'],
  ['A', 'Ля'],
  ['B♭', 'Си-бемоль'],
  ['B', 'Си'],
];
const intervals = {
  1: [0, 0],
  '♭2': [1, 1],
  2: [1, 2],
  '♭3': [2, 3],
  3: [2, 4],
  4: [3, 5],
  '♭5': [4, 6],
  5: [4, 7],
  '♭6': [5, 8],
  6: [5, 9],
  '♭7': [6, 10],
  7: [6, 11],
};
export const scales = [
  {
    name: 'Минорная пентатоника',
    degrees: ['1', '♭3', '4', '5', '♭7'],
    practice:
      'Сыграй короткую фразу из трёх нот, оставь паузу и закончи на тонике. Повтори фразу в другой октаве.',
  },
  {
    name: 'Натуральный минор',
    degrees: ['1', '2', '♭3', '4', '5', '♭6', '♭7'],
    practice: 'Возьми фразу из пентатоники и добавь к ней 2 или ♭6. Послушай, как меняется мелодия.',
  },
  {
    name: 'Минорная блюзовая',
    degrees: ['1', '♭3', '4', '♭5', '5', '♭7'],
    practice: 'Сыграй 4 → ♭5 → 5 в одной фразе. Задержись на 5, затем вернись к тонике.',
  },
  {
    name: 'Мажорная',
    degrees: ['1', '2', '3', '4', '5', '6', '7'],
    practice: 'Сыграй 1 → 3 → 5, затем 7 → 1. Послушай, как седьмая ступень тяготеет к тонике.',
  },
  {
    name: 'Гармонический минор',
    degrees: ['1', '2', '♭3', '4', '5', '♭6', '7'],
    practice: 'Сыграй ♭6 → 7 → 1. Выдержи паузу перед тоникой и послушай, как меняется ощущение завершения.',
  },
  {
    name: 'Фригийский лад',
    degrees: ['1', '♭2', '♭3', '4', '5', '♭6', '♭7'],
    practice:
      'Найди тонику на толстой струне и сыграй короткий рифф вокруг 1 и ♭2. В ми фригийском начни с открытой шестой струны.',
  },
];

const strings = [
  { name: 'e', midi: 64 },
  { name: 'B', midi: 59 },
  { name: 'G', midi: 55 },
  { name: 'D', midi: 50 },
  { name: 'A', midi: 45 },
  { name: 'E', midi: 40 },
];
const markers = new Set([3, 5, 7, 9, 12, 15, 17, 19, 21, 24]);
const ranges = [
  [0, 12],
  [12, 24],
  [0, 24],
];
const options = { root: 9, scale: 0, range: 0, display: 0, bpm: 60 };
let audioContext;

export function scaleNotes(tonic, scale) {
  const rootLetter = letters.indexOf(roots[tonic][0][0]);
  return scales[scale].degrees.map((degree) => {
    const [letterOffset, semitones] = intervals[degree];
    const position = rootLetter + letterOffset;
    const letter = position % letters.length;
    const naturalPitch = naturalPitches[letter] + (position >= letters.length ? 12 : 0);
    const accidental = tonic + semitones - naturalPitch;
    const name = letters[letter] + (accidental < 0 ? '♭'.repeat(-accidental) : '♯'.repeat(accidental));
    return { degree, name, pitch: (tonic + semitones) % 12, tonic: degree === '1' };
  });
}

export function scaleSequence(notes, [first, last]) {
  const lowE = strings.at(-1).midi;
  const rootPitch = lowE + first + ((notes[0].pitch - ((lowE + first) % 12) + 12) % 12);
  const rootFret = rootPitch - lowE;
  const ascending = [
    ...notes.map((note) => rootPitch + ((note.pitch - notes[0].pitch + 12) % 12)),
    rootPitch + 12,
  ];
  return [...ascending, ...ascending.slice(0, -1).reverse()].map((pitch) => {
    // Keep the passage close to the starting fret when the same pitch is available on several strings.
    const positions = strings
      .map(({ midi }, index) => ({ string: index + 1, fret: pitch - midi }))
      .filter(({ fret }) => fret >= first && fret <= last)
      .sort((a, b) => Math.abs(a.fret - rootFret) - Math.abs(b.fret - rootFret));
    return { pitch, ...positions[0] };
  });
}

function selectField(name, label, values) {
  return `<label class="field"><strong>${label}</strong>
    <select class="select" name="${name}">${values
      .map((text, i) => `<option value="${i}"${i === options[name] ? ' selected' : ''}>${text}</option>`)
      .join('')}</select>
  </label>`;
}

function fretboard(notes) {
  const [first, last] = ranges[options.range];
  const frets = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const byPitch = new Map(notes.map((note) => [note.pitch, note]));
  return `<table class="scale-frets${last - first > 12 ? ' scale-frets-full' : ''}" aria-label="Гриф в стандартном строе E A D G B E">
    <thead><tr><th scope="col">Струна</th>${frets
      .map(
        (fret) =>
          `<th scope="col"${markers.has(fret) ? ' class="fret-marker"' : ''}${fret === 0 ? ' title="Открытая струна"' : ''}>${fret}</th>`,
      )
      .join('')}</tr></thead>
    <tbody>${strings
      .map(
        ({ name, midi }, i) => `<tr>
      <th scope="row"><span>${i + 1}</span> ${name}</th>
      ${frets
        .map((fret) => {
          const pitch = midi + fret;
          const note = byPitch.get(pitch % 12);
          if (!note) return '<td></td>';
          const position = fret === 0 ? 'открытая струна' : fret + '-й лад';
          const label = `${note.name}, ${note.tonic ? 'тоника' : 'ступень ' + note.degree}, струна ${i + 1}, ${position}`;
          return `<td><button class="scale-note${note.tonic ? ' scale-tonic' : ''}" type="button" data-pitch="${pitch}" data-position="${i + 1}:${fret}"
          aria-label="${label}" title="${label}">${options.display === 0 ? note.name : note.degree}</button></td>`;
        })
        .join('')}
    </tr>`,
      )
      .join('')}</tbody>
  </table>`;
}

function noteSummary(notes) {
  return `<p class="scale-root-label">Тоника <strong>${notes[0].name} · ${roots[options.root][1]}</strong></p>
    <ul class="scale-note-list" aria-label="Ноты и ступени гаммы">${notes
      .map(
        (note) =>
          `<li${note.tonic ? ' class="scale-tonic"' : ''}><small>${note.degree}</small><strong>${note.name}</strong></li>`,
      )
      .join('')}</ul>`;
}

function refresh(panel) {
  const notes = scaleNotes(options.root, options.scale);
  panel.querySelector('#scale-summary').innerHTML = noteSummary(notes);
  panel.querySelector('#scale-board').innerHTML = fretboard(notes);
}

async function enableAudio() {
  audioContext ||= new AudioContext();
  if (audioContext.state !== 'running') await audioContext.resume();
  return audioContext;
}

function scheduleNote(context, pitch, start, duration, output = context.destination) {
  const oscillator = context.createOscillator();
  const volume = context.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
  volume.gain.setValueAtTime(0.001, start);
  volume.gain.exponentialRampToValueAtTime(0.18, start + 0.012);
  volume.gain.exponentialRampToValueAtTime(0.001, start + duration);
  oscillator.connect(volume);
  volume.connect(output);
  oscillator.start(start);
  oscillator.stop(start + duration);
  oscillator.onended = () => {
    oscillator.disconnect();
    volume.disconnect();
  };
}

function showPosition(board, position) {
  const note = board.querySelector(`[data-position="${position.string}:${position.fret}"]`);
  note.classList.add('scale-playing');
  const bounds = note.getBoundingClientRect();
  const viewport = board.getBoundingClientRect();
  const headerWidth = note.closest('tr').cells[0].offsetWidth;
  const leftEdge = viewport.left + headerWidth + 4;
  const rightEdge = viewport.right - 4;
  if (bounds.left < leftEdge) board.scrollLeft += bounds.left - leftEdge;
  if (bounds.right > rightEdge) board.scrollLeft += bounds.right - rightEdge;
}

export function mountScales(container) {
  container.innerHTML = `<header class="page-head scales-heading">
    <h2 class="screen-title">Гаммы</h2>
    <p>Выбери тональность и гамму. Яркие отметки на грифе показывают тонику во всех доступных позициях.</p>
  </header>
  <section class="panel scale-panel" aria-label="Тренажёр гамм">
    <div class="scale-settings">
      ${selectField(
        'root',
        'Тональность',
        roots.map(([note, name]) => note + ' · ' + name),
      )}
      ${selectField(
        'scale',
        'Гамма',
        scales.map((scale) => scale.name),
      )}
      ${selectField('range', 'Лады', ['0–12', '12–24', 'Все 24 лада'])}
      ${selectField('display', 'Подписи на грифе', ['Ноты', 'Ступени'])}
    </div>
    <div class="scale-summary" id="scale-summary" aria-live="polite"></div>
    <div class="scale-player">
      <label class="field"><strong>Темп, BPM</strong><input name="bpm" type="number" min="35" max="220" step="1" value="${options.bpm}" required></label>
      <button class="btn btn-primary" type="button" id="scale-play" aria-describedby="scale-play-hint">Проиграть гамму</button>
      <p class="muted" id="scale-play-hint">От тоники на октаву вверх и обратно. Одна нота на долю.</p>
    </div>
    <div class="scale-board-head">
      <h3>Гриф</h3><p class="muted">Стандартный строй · E A D G B E</p>
    </div>
    <div class="scale-scroll" id="scale-board" tabindex="0" role="region" aria-label="Схема грифа с горизонтальной прокруткой"></div>
    <p class="scale-instruction muted">Нажми на ноту, чтобы услышать её. Лад 0 обозначает открытую струну.</p>
    <p class="scale-audio-message muted" role="status"></p>
  </section>
  <section class="panel spaced scale-exercise">
    <h3>Попробуй сыграть</h3>
    <p class="muted spaced" id="scale-practice"></p>
  </section>`;
  const panel = container.querySelector('.scale-panel');
  const board = panel.querySelector('#scale-board');
  const practice = container.querySelector('#scale-practice');
  const tempo = panel.querySelector('input[name="bpm"]');
  const play = panel.querySelector('#scale-play');
  const message = panel.querySelector('.scale-audio-message');
  let playback;

  function stopPlayback() {
    if (!playback) return;
    cancelAnimationFrame(playback.frame);
    if (playback.output) playback.output.disconnect();
    playback = null;
    board.querySelector('.scale-playing')?.classList.remove('scale-playing');
    play.textContent = 'Проиграть гамму';
    tempo.disabled = false;
  }

  play.addEventListener('click', async () => {
    if (playback) {
      stopPlayback();
      return;
    }
    if (!tempo.reportValidity()) return;
    options.bpm = tempo.valueAsNumber;
    const sequence = scaleSequence(scaleNotes(options.root, options.scale), ranges[options.range]);
    const playbackRun = {};
    playback = playbackRun;
    message.textContent = '';
    tempo.disabled = true;
    play.textContent = 'Остановить';
    try {
      const context = await enableAudio();
      if (playback !== playbackRun) return;
      const beat = 60 / options.bpm;
      const start = context.currentTime + 0.08;
      const output = context.createGain();
      output.connect(context.destination);
      playbackRun.output = output;
      sequence.forEach(({ pitch }, index) =>
        scheduleNote(context, pitch, start + index * beat, beat * 0.9, output),
      );

      let highlighted = -1;
      function followPlayback() {
        const index = Math.floor((context.currentTime - start) / beat);
        if (index >= sequence.length) {
          stopPlayback();
          return;
        }
        if (index >= 0 && index !== highlighted) {
          board.querySelector('.scale-playing')?.classList.remove('scale-playing');
          showPosition(board, sequence[index]);
          highlighted = index;
        }
        playbackRun.frame = requestAnimationFrame(followPlayback);
      }
      followPlayback();
    } catch {
      if (playback !== playbackRun) return;
      stopPlayback();
      message.textContent = 'Браузер не смог проиграть гамму.';
    }
  });

  const update = () => {
    refresh(panel);
    practice.textContent = scales[options.scale].practice;
  };
  panel.addEventListener('change', (event) => {
    const field = event.target;
    if (field === tempo && tempo.validity.valid) options.bpm = tempo.valueAsNumber;
    if (field.tagName !== 'SELECT') return;
    stopPlayback();
    options[field.name] = Number(field.value);
    update();
    if (field.name === 'range') board.scrollLeft = 0;
  });
  board.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-pitch]');
    if (!button) return;
    stopPlayback();
    message.textContent = '';
    try {
      const context = await enableAudio();
      if (button.isConnected) scheduleNote(context, Number(button.dataset.pitch), context.currentTime, 0.55);
    } catch {
      message.textContent = 'Браузер не смог воспроизвести ноту.';
    }
  });
  update();
  return stopPlayback;
}
