/* eslint-env es2021 */
import { move, initial, validateBoard, boardSchema } from '../../apps/api/src/lib/spatial';
import { explore } from '../../apps/api/src/lib/scenes';
import { content } from '../../tests/engine-content';
const { document, navigator, Audio, Image, HTMLImageElement, catalog } = globalThis;
const get = (id) => document.getElementById(id),
  menu = get('menu'),
  art = get('art'),
  actions = get('actions'),
  side = get('side');
const titles = [
  'City of Knowledge|مدينة المعرفة',
  'Adventurers|المستكشفون',
  'Letter recognition|تمييز الحروف',
  'Listening & sound|الاستماع والأصوات',
  'Word matching|مطابقة الكلمات',
  'Sentence construction|تركيب الجمل',
  'Vowels & Madd|الحركات والمدود',
  'Memory|الذاكرة',
  'Language Maze|متاهة اللغة',
  'Word Racing|سباق الكلمات',
  'Interactive Stories|القصص التفاعلية',
  'Treasure Hunt|البحث عن الكنز',
  'Journey complete|اكتملت الرحلة',
  'Regions|المناطق',
  'Object library|مكتبة العناصر',
];
const zones = [
  'Library|المكتبة',
  'Forest|الغابة',
  'Desert|الصحراء',
  'Harbor|المرفأ',
  'Mountains|الجبال',
  'Arena|الحلبة',
  'Garden|الحديقة',
  'Courtyard|الساحة',
];
const backgrounds = [
  'places-library',
  'regions-forest',
  'regions-desert',
  'regions-harbor',
  'regions-mountain',
  'places-arena',
  'places-garden',
  'places-court',
];
const coords = [
  [51, 43],
  [12, 39],
  [81, 23],
  [85, 73],
  [22, 15],
  [83, 43],
  [19, 74],
  [41, 57],
];
let ar = navigator.language.startsWith('ar'),
  page = 0,
  kid = 'girl',
  badge = true,
  zone = 0,
  selected = -1,
  layout = 0,
  sound = false,
  clip,
  clock,
  board,
  s,
  story;
const t = (x) => x.split('|')[ar ? 1 : 0] || x.split('|')[0];
const reduced = globalThis.matchMedia('(prefers-reduced-motion: reduce)');
const pic = (id, cl = '') => '<img class="' + cl + '" src="runtime/' + id + '.webp" alt="">';
const btn = (id, text, icon = '', attr = '') =>
  '<button type="button" data-cmd="' +
  id +
  '" ' +
  attr +
  '>' +
  (icon ? pic(icon) : '') +
  t(text) +
  '</button>';
function tell(msg) {
  get('status').textContent = t(msg);
}
function play(n) {
  if (!sound) return;
  clip?.pause();
  clip = new Audio('runtime/cue' + n + '.wav');
  clip.volume = get('volume').value / 100;
  const active = clip;
  active.play().catch((e) => {
    if (active === clip && e.name !== 'AbortError')
      get('note').textContent = t('Sound unavailable|الصوت غير متاح');
  });
}
function effect(el) {
  if (!el || reduced.matches) return;
  el.classList.remove('pulse');
  void el.offsetWidth;
  el.classList.add('pulse');
}
function animate(name) {
  clearInterval(clock);
  const target = art.querySelector(
    name === 'drive' ? '.cart' : ['walk', 'turn', 'celebrate'].includes(name) ? '.actor' : '.bird'
  );
  if (!target) return;
  let [ms, seq] = catalog.clips[name],
    frames = seq.split(' '),
    i = 0;
  const prefix = name === 'drive' ? 'travel' : target.classList.contains('actor') ? kid : 'guide';
  const urls = frames.map((f) => 'runtime/' + prefix + '-' + f + '.webp');
  urls.forEach((u) => {
    new Image().src = u;
  });
  const layer = art.querySelector('.badge');
  if (layer && prefix === kid) layer.hidden = true;
  const end = () => {
    clearInterval(clock);
    target.src = urls.at(-1);
  };
  if (reduced.matches) {
    end();
    return;
  }
  target.src = urls[0];
  clock = setInterval(() => {
    i++;
    if (reduced.matches || i >= frames.length * (['walk', 'fly', 'step'].includes(name) ? 4 : 1)) {
      end();
      return;
    }
    target.src = urls[i % frames.length];
  }, ms);
}
function scene(id, inside = '') {
  return '<div class="scene">' + pic(id) + inside + '</div>';
}
function actors() {
  return (
    '<div class="actors"><div class="person">' +
    pic(kid + '-front', 'actor') +
    (badge ? pic('travel-badge', 'badge') : '') +
    '</div>' +
    pic('guide-idle', 'bird') +
    '</div>'
  );
}
const book = {
  entry: 'a',
  scenes: [
    { id: 'a', objects: [{ id: 'key', required: true }], routes: [{ to: 'b' }] },
    { id: 'b', objects: [{ id: 'chest', required: true }], routes: [] },
  ],
};
function start() {
  selected = -1;
  if ([8, 9].includes(page)) {
    const race = page === 9;
    const rows = race
      ? layout
        ? ['..#...E', 'S......', '....#..']
        : ['....#.', 'S....E', '.#....']
      : layout
        ? ['S...#..', '###...#', '....#..', '..#...E']
        : ['S..#..E', '.#.#.#.', '.#...#.', '...#...'];
    const w = rows[0].length;
    const at = race ? w + 2 : 2;
    board = boardSchema.parse({
      rows,
      checks: [{ at, id: 'demo', required: true }],
      gates: race ? [] : [{ id: 'demo', at: layout ? w + 3 : w * 2 + 3 }],
      theme: 'oasis',
      objects: [],
    });
    validateBoard(board, ['demo'], race);
    s = initial(board);
  }
  story = initial(book);
  render();
}
function grid() {
  const race = page === 9,
    w = board.rows[0].length;
  let tiles = board.rows
    .join('')
    .split('')
    .map((c, i) => {
      const floor = race
        ? i % w === 0
          ? 'travel-start'
          : i % w === w - 1
            ? 'travel-finish'
            : 'travel-lane'
        : 'garden-floor';
      let obj =
        c === '#'
          ? race
            ? 'travel-barrier'
            : 'garden-block'
          : c === 'E'
            ? 'garden-exit'
            : board.gates.some((g) => g.at === i)
              ? s.solved.length
                ? 'garden-open'
                : 'garden-closed'
              : board.checks[0].at === i
                ? s.solved.length
                  ? 'interface-done'
                  : 'garden-pad'
                : '';
      return (
        '<div class="cell">' +
        pic(floor) +
        (obj ? pic(obj) : '') +
        (i === s.at ? pic(race ? 'travel-cart' : kid + '-angle', 'cart') : '') +
        '</div>'
      );
    })
    .join('');
  art.innerHTML =
    pic(race ? 'places-arena' : 'places-garden', 'banner') +
    '<div class="board" style="grid-template-columns:repeat(' +
    w +
    ',1fr)">' +
    tiles +
    '</div>';
  actions.dir = 'ltr';
  actions.innerHTML =
    ['left', 'up', 'down', 'right']
      .map((d, i) =>
        btn(
          d,
          '←↑↓→'[i],
          '',
          'aria-label="' + t(['Left|يسار', 'Up|أعلى', 'Down|أسفل', 'Right|يمين'][i]) + '"'
        )
      )
      .join('') + btn('layout', 'Layout|التخطيط', 'interface-replay');
  if (s.at === board.checks[0].at && !s.solved.length)
    actions.innerHTML += btn('check', 'Preview unlock|معاينة الفتح', 'garden-pad');
  tell(
    board.rows.join('')[s.at] === 'E'
      ? titles[12]
      : s.solved.length
        ? 'Reach the arch|توجّه إلى القوس'
        : 'Reach the blue medallion|توجّه إلى الميدالية الزرقاء'
  );
}
function buttons(entries) {
  return entries.map(([k, v]) => btn(k, v)).join('');
}
function render() {
  clearInterval(clock);
  document.documentElement.lang = ar ? 'ar' : 'en';
  document.documentElement.dir = ar ? 'rtl' : 'ltr';
  get('lang').textContent = ar ? 'EN' : 'عربي';
  get('title').textContent = t('Game City|مدينة الألعاب');
  get('note').textContent = t(
    'Art preview • No grades or rewards|معاينة فنية • بلا درجات أو مكافآت'
  );
  menu.innerHTML = titles.map((x, i) => '<option value="' + i + '">' + t(x) + '</option>').join('');
  menu.value = page;
  menu.ariaLabel = t('View|العرض');
  get('volume').ariaLabel = t('Effects volume|مستوى المؤثرات');
  get('mute').textContent = t(sound ? 'Mute|كتم' : 'Enable effects|تفعيل المؤثرات');
  get('heading').textContent = t(page === 13 ? zones[zone] : titles[page]);
  actions.innerHTML = '';
  actions.removeAttribute('dir');
  tell('');
  side.innerHTML =
    '<h2>' +
    t('Explore|استكشف') +
    '</h2><div class="line">' +
    [0, 1, 8, 9, 10, 11, 14, 12]
      .map((i, j) =>
        btn(
          'p' + i,
          titles[i],
          [
            'interface-pin',
            kid + '-front',
            'garden-closed',
            'travel-cart',
            'travel-journal',
            'travel-lens',
            'objects-apple',
            'interface-done',
          ][j],
          'aria-pressed="' + (i === page) + '"'
        )
      )
      .join('') +
    '</div><h2>' +
    t('Learning activities|أنشطة التعلم') +
    '</h2><div class="line">' +
    titles
      .slice(2, 8)
      .map((x, i) => btn('p' + (i + 2), x))
      .join('') +
    '</div>';
  const routes = zones.map((x, i) => btn('z' + i, x)).join('');
  if (page === 0) {
    art.innerHTML = scene(
      globalThis.matchMedia('(max-width: 600px)').matches ? 'coast-mobile' : 'coast-world',
      coords
        .map(([x, y], i) =>
          btn(
            'z' + i,
            '',
            [
              'interface-flag',
              'interface-pin',
              'interface-pin',
              'interface-pin',
              'interface-done',
              'interface-pin',
              'interface-pin',
              'interface-pin',
            ][i],
            'class="pin" style="left:' + x + '%;top:' + y + '%" aria-label="' + t(zones[i]) + '"'
          )
        )
        .join('')
    );
    actions.innerHTML = routes;
    tell('Illustrative markers only|علامات توضيحية فقط');
  } else if (page === 13) {
    art.innerHTML = scene(backgrounds[zone], actors());
    actions.innerHTML =
      btn('p0', titles[0]) +
      btn('p' + [10, 8, 2, 11, 11, 9, 8, 10][zone], 'Explore|استكشف') +
      btn('fly', 'Fly|تحليق');
  } else if (page === 1) {
    art.innerHTML = scene('places-court', actors());
    actions.innerHTML = buttons([
      ['girl', 'Girl|فتاة'],
      ['boy', 'Boy|فتى'],
      ['badge', 'Brooch|الشارة'],
      ['walk', 'Walk|مشي'],
      ['turn', 'Turn|استدارة'],
      ['celebrate', 'Celebrate|احتفال'],
      ['fly', 'Fly|تحليق'],
      ['blink', 'Blink|رمش'],
      ['step', 'Bird walk|مشي الطائر'],
      ['land', 'Land|هبوط'],
      ['look', 'Look|التفات'],
    ]);
  } else if (page === 8 || page === 9) grid();
  else if (page === 10) {
    art.innerHTML = scene(backgrounds[zone], actors());
    actions.innerHTML = routes + btn('p10', 'Return|عودة', 'interface-replay');
  } else if (page === 11) {
    const chest = story.at === 1,
      item = chest ? 'chest' : 'key',
      found = story.found?.includes(item);
    art.innerHTML = scene(
      chest ? 'regions-harbor' : 'places-library',
      btn(
        item,
        '',
        chest ? (found ? 'travel-opened' : 'travel-chest') : 'objects-key',
        'class="hot" aria-label="' +
          t('Inspect|فحص') +
          '" style="left:' +
          (chest ? 70 : 16) +
          '%;top:63%"'
      )
    );
    actions.innerHTML = found
      ? chest
        ? btn('p12', titles[12])
        : btn('harbor', zones[3])
      : btn(item, 'Inspect|فحص', 'travel-lens');
  } else if (page === 12) {
    art.innerHTML = scene('end-finish');
    actions.innerHTML = btn('p0', titles[0]);
  } else {
    let items = catalog.assets
      .filter((a) => ['objects', 'more'].includes(a.source))
      .map((a) => a.id);
    if (page !== 14) items = items.slice(0, page === 7 ? 6 : 3);
    const fixture = content(
      [
        '',
        '',
        'LETTER_RECOGNITION',
        'LISTENING_SOUND',
        'WORD_MATCHING',
        'SENTENCE_BUILDING',
        'VOWEL_MADD',
        'MEMORY_MATCHING',
      ][page]
    );
    const words = fixture.tokens?.map((x) => x.text) ?? fixture.options?.map((x) => x.label);
    if (words) items = ['interface-tile', 'interface-tile'];
    if (page === 4) items = ['objects-book', 'fixture-sun'];
    if (page === 7) items = ['objects-book', 'objects-book', 'fixture-sun', 'fixture-sun'];
    const labels = [
      'Apple|تفاحة',
      'Book|كتاب',
      'Key|مفتاح',
      'Jug|إبريق',
      'Boat|قارب',
      'Shell|صدفة',
      'Orange|برتقالة',
      'Carrot|جزرة',
      'Rabbit|أرنب',
      'Sparrow|عصفور',
      'Pencil|قلم',
      'Leaf|ورقة شجر',
      'Boot|حذاء',
      'Arch|قوس',
      'Lamp|مصباح',
    ];
    art.innerHTML =
      pic(page === 3 ? 'regions-harbor' : 'regions-forest', 'banner') +
      '<div dir="rtl" class="tiles" style="grid-template-columns:repeat(' +
      (page === 14 ? 3 : 2) +
      ',1fr)">' +
      items
        .map((x, i) => {
          const visible = page !== 7 || selected === i;
          const value =
            words?.[i] ??
            (page === 4
              ? fixture.pairs[1 - i].word
              : page === 7 && visible
                ? fixture.pairs[i > 1 ? 0 : 1].front
                : '');
          return btn(
            'i' + i,
            value,
            visible ? x : 'interface-back',
            'lang="' +
              (value ? 'ar' : document.documentElement.lang) +
              '" aria-label="' +
              (value || t(page === 7 ? 'Reveal|اكشف' : labels[i])) +
              '" aria-pressed="' +
              (selected === i) +
              '"'
          );
        })
        .join('') +
      '</div>';
    if (page === 3)
      actions.innerHTML = btn('sound', 'Effect sample|عينة مؤثر', 'interface-speaker');
    if (page !== 14)
      actions.innerHTML +=
        btn('ok', 'Feedback|تشجيع', 'interface-done') +
        btn('retry', 'Retry|إعادة', 'interface-replay');
    tell(
      page === 14
        ? 'Awaiting academic review|بانتظار المراجعة العلمية'
        : 'Visual sample only|نموذج بصري فقط'
    );
  }
  effect(art);
}
function act(cmd) {
  play(0);
  if (/^p\d/.test(cmd)) {
    page = +cmd.slice(1);
    if (page === 10) zone = 7;
    if (page === 12) play(5);
    start();
  } else if (/^z\d/.test(cmd)) {
    zone = +cmd.slice(1);
    if (page !== 10) page = 13;
    render();
  } else if (/^i\d/.test(cmd)) {
    selected = +cmd.slice(1);
    render();
    play(2);
  } else if (cmd === 'girl' || cmd === 'boy') {
    kid = cmd;
    render();
  } else if (cmd === 'badge') {
    badge = !badge;
    render();
  } else if (cmd === 'layout') {
    layout = 1 - layout;
    start();
  } else if (cmd === 'ok' || cmd === 'retry') {
    tell(cmd === 'ok' ? 'Well done|أحسنت' : 'Try again|حاول مجددًا');
    play(cmd === 'ok' ? 3 : 1);
    effect(get('status'));
  } else if (cmd === 'sound') play(4);
  else if (cmd === 'harbor' || cmd === 'key' || cmd === 'chest') {
    if (story.found?.includes(cmd)) return;
    explore(book, story, {
      mode: cmd === 'harbor' ? 'travel' : 'discover',
      target: cmd === 'harbor' ? 'b' : cmd,
    });
    render();
    play(4);
  } else if (cmd in catalog.clips) animate(cmd);
  else if (page === 8 || page === 9) {
    if (cmd === 'check' && s.at === board.checks[0].at) {
      s.solved = ['demo'];
      play(3);
    } else {
      try {
        move(board, s, [cmd], page === 9);
      } catch {
        tell('Path blocked|طريق مغلق');
        return;
      }
    }
    grid();
    if (cmd === 'check') effect(art);
    if (page === 9) animate('drive');
    if (board.rows.join('')[s.at] === 'E') play(5);
  }
}
menu.onchange = () => act('p' + menu.value);
get('lang').onclick = () => {
  ar = !ar;
  render();
};
get('mute').onclick = () => {
  sound = !sound;
  clip?.pause();
  render();
  play(0);
};
get('volume').oninput = (e) => {
  if (clip) clip.volume = e.target.value / 100;
};
document.addEventListener('click', (e) => {
  const k = e.target.closest('button')?.dataset.cmd;
  if (k) {
    act(k);
    if (document.activeElement === document.body)
      document.querySelector('[data-cmd="' + k + '"]')?.focus({ preventScroll: true });
  }
});
document.addEventListener('keydown', (e) => {
  if (
    [8, 9].includes(page) &&
    e.key.startsWith('Arrow') &&
    !['SELECT', 'INPUT'].includes(e.target.tagName)
  ) {
    e.preventDefault();
    act(e.key.slice(5).toLowerCase());
  }
});
document.addEventListener(
  'error',
  (e) => {
    if (e.target instanceof HTMLImageElement) tell('Image unavailable|الصورة غير متاحة');
  },
  true
);
start();
