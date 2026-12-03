export const channelWidths = [20, 80] as const;
export const modes = [
  { value: 'legacy', label: 'Wi-Fi 5', description: 'Без RU' },
  { value: 'single', label: 'Wi-Fi 6', description: 'Один RU' },
  { value: 'multi', label: 'Wi-Fi 7', description: 'Multi-RU' },
] as const;

export type ChannelWidth = (typeof channelWidths)[number];
export type Mode = (typeof modes)[number]['value'];

export const initialWidth: ChannelWidth = 80;
export const initialMode: Mode = 'multi';

const examples = {
  80: {
    sizes: [484, 242, 242],
    extra: 2,
    other: 1,
    title: 'Два RU для A, а между ними — B',
    multi: 'Ноутбук A получает данные на обоих зелёных блоках сразу. Телефон B в это же время принимает свои данные посередине, на 242 тонах.',
    single: 'Левый RU достался ноутбуку A, средний — телефону B. Справа свободны ещё 242 тона. Переключите на Wi-Fi 7 и проследите за правым блоком.',
  },
  20: {
    sizes: [106, 26, 106],
    extra: 1,
    other: 2,
    title: 'Ноутбук получает два соседних RU',
    multi: 'Здесь второй RU совсем маленький — 26 тонов в центре. Точка добавляет их к 106 тонам ноутбука. Телефон по-прежнему принимает данные справа.',
    single: 'Ноутбук и телефон получают по 106 тонов. Между ними остаётся свободная полоска на 26 тонов. Выберите Wi-Fi 7, чтобы увидеть, кому она достанется.',
  },
};

export function getAllocation(width: ChannelWidth, mode: Mode) {
  if (mode === 'legacy') {
    return {
      frame: 'AP → A, затем B / 2 PPDU',
      title: 'Сначала принимает ноутбук, потом телефон',
      metric: 'Ширина канала',
      total: width,
      unit: 'МГц',
      formula: 'По очереди, на тех же частотах',
      explanation: 'Пока точка отправляет данные ноутбуку, телефон ждёт. В следующей передаче весь канал достаётся телефону. Так выглядит однопользовательский режим Wi-Fi 5. Поднесущие в нём есть, а деления на RU ещё нет.',
      hint: 'Читайте сверху вниз. Каждая строка — отдельная передача (PPDU), а её ширина — весь канал. Переключите на Wi-Fi 6, и оба клиента поместятся в одной строке.',
      band: null,
    };
  }

  const example = examples[width];
  const multi = mode === 'multi';
  const blocks = example.sizes.map((size, index) => ({
    size,
    owner: index === example.other ? 'B' : index === example.extra && !multi ? '' : 'A',
  }));
  const base = example.sizes[0];
  const extra = example.sizes[example.extra];
  const total = multi ? base + extra : base;
  const unit = total === 132 || total === 484 ? 'тона' : 'тонов';
  const labels = blocks.map(({ size, owner }) => `RU ${size} — ${owner ? `клиент ${owner}` : 'свободен'}`);

  return {
    frame: 'AP → A, B / 1 PPDU',
    title: multi ? example.title : 'По одному RU на клиента',
    metric: 'Сколько тонов у A',
    total,
    unit,
    formula: multi ? `${base} + ${extra} = ${total}` : `Один RU на ${base} ${unit}`,
    explanation: example[mode],
    hint: 'Читайте слева направо, от низких частот к высоким. Все блоки в этой строке передаются одновременно. Число внутри — размер RU в тонах.',
    band: {
      blocks,
      tracks: example.sizes.map((size) => `minmax(0, ${size}fr)`).join(' '),
      description: `От низких частот к высоким. ${labels.join('. ')}.`,
    },
  };
}
