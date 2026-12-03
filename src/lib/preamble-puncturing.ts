export const channelWidths = [80, 160, 320] as const;
export const initialWidth = 160;
export const initialBusyChannel = 2;

const subchannelWidth = 20;

export function busyChannelOptions(width: number) {
  return [
    { value: -1, label: 'Все свободны' },
    ...Array.from({ length: width / subchannelWidth }, (_, index) => ({
      value: index,
      label: index === 0 ? '1 · Primary' : String(index + 1),
    })),
  ];
}

export function puncturingScenario(width: number, busy: number) {
  const size = width / subchannelWidth;
  const channels = Array.from({ length: size }, (_, index) => index);
  // Primary 20 is at the lower edge, so all aligned blocks containing it start at zero.
  const contiguous = [16, 8, 4, 2, 1].find((block) => block <= size && (busy < 0 || busy >= block)) ?? 0;
  let excluded: number[] = [];

  if (busy > 0) {
    if (width < 320) {
      excluded = [busy];
    } else if (busy >= 2) {
      const pairStart = busy - busy % 2;
      excluded = [pairStart, pairStart + 1];
    }
  }

  function transmission(cuts: number[]) {
    const active = cuts.length ? channels.filter((index) => !cuts.includes(index)) : channels.slice(0, contiguous);
    const cells = channels.map((index) => {
      const states: string[] = [];
      if (index === 0) states.push('primary');
      if (active.includes(index)) states.push('active');
      if (index === busy) states.push('busy');
      if (cuts.includes(index)) states.push('cut');
      return {
        state: states.join(' '),
        label: index === busy ? '×' : index === 0 ? 'P' : cuts.includes(index) ? '–' : '',
      };
    });
    const activity = active.length
      ? `Передача в подканалах: ${active.map((index) => index + 1).join(', ')}.`
      : 'Передача отложена.';
    const omitted = cuts.length ? ` Исключены подканалы: ${cuts.map((index) => index + 1).join(', ')}.` : '';
    const usedWidth = active.length * subchannelWidth;
    return { cells, description: activity + omitted, usedWidth, reading: usedWidth ? `${usedWidth} МГц` : 'Ожидание' };
  }

  const occupancy = {
    heading: 'Занятость подканалов',
    reading: '',
    cells: channels.map((index) => ({
      state: [index === 0 && 'primary', index === busy && 'busy'].filter(Boolean).join(' '),
      label: String(index + 1),
    })),
    description: busy < 0
      ? 'Подканал 1 — основной. Все подканалы свободны.'
      : `Подканал 1 — основной. Занят подканал ${busy + 1}.`,
  };
  const plain = { heading: 'Без puncturing', ...transmission([]) };
  const punctured = { heading: 'С puncturing', ...transmission(excluded) };
  const gain = punctured.usedWidth - plain.usedWidth;

  let summary: string;
  if (busy < 0) {
    summary = `Все подканалы свободны. Оба режима используют полные ${width} МГц.`;
  } else if (busy === 0) {
    summary = 'Занят Primary 20. Его исключить нельзя, поэтому передача в обоих режимах откладывается.';
  } else if (excluded.length === 0) {
    summary = 'Занят подканал 2. Вырез 40 МГц захватил бы Primary 20, поэтому в модели остаётся передача на 20 МГц.';
  } else {
    const omitted = excluded.length === 2
      ? `Puncturing исключает подканалы ${excluded[0] + 1} и ${excluded[1] + 1} (40 МГц).`
      : 'Puncturing исключает только занятый подканал (20 МГц).';
    summary = `Занят подканал ${busy + 1}. ${omitted} Под передачу остаётся ${punctured.usedWidth} МГц.`;
  }

  return { size, rows: [occupancy, plain, punctured], gain: `${gain > 0 ? '+' : ''}${gain} МГц`, summary };
}
