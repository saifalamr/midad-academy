// Private Studio inputs. No client imports or student-facing seed.
const pictures = {
  sun: ['شَمْس', 'lesson_sun_3d'],
  book: ['كِتَاب', 'placement_book'],
  apple: ['تُفَّاحَة', 'placement_apple'],
  cat: ['قِطَّة', 'game_cat_3d'],
  camel: ['جَمَل', 'game_camel_3d'],
  rabbit: ['أَرْنَب', 'pet_rabbit_3d'],
};
const image = (k) => '/stitch/' + pictures[k][1] + '.png';
const stages = [];
function stage(key, type, title, en, objective, area, items, board) {
  const id = 'ar-' + key;
  stages.push({
    id,
    type,
    title,
    en,
    objective,
    area,
    practice: key.endsWith('2'),
    items: items.map((x, i) => ({ id: id + '-' + (i + 1), points: 1, ...x })),
    board,
  });
}
function choice(prompt, options, answer, correctFeedback, script) {
  return {
    prompt,
    options: options.split('|').map((label, i) => ({ id: 'v' + i, label })),
    answerId: 'v' + answer,
    correctFeedback,
    script,
  };
}
const letter = 'LETTER_RECOGNITION',
  listen = 'LISTENING_SOUND',
  madd = 'VOWEL_MADD';
stage(
  'dots1',
  letter,
  'نقاط الحروف',
  'Dot clues',
  'تمييز الحروف بحسب موضع النقاط وعددها',
  'forest',
  [
    choice(
      'أَيُّ حَرْفٍ لَهُ نُقْطَةٌ تَحْتَهُ؟',
      'ت|ب|ث',
      1,
      'تَحْتَ الْبَاءِ نُقْطَةٌ وَاحِدَةٌ.'
    ),
    choice('أَيُّ حَرْفٍ لَهُ ثَلَاثُ نِقَاطٍ؟', 'ث|ت|ب', 0, 'فَوْقَ الثَّاءِ ثَلَاثُ نِقَاطٍ.'),
    choice('اِخْتَرِ الْحَرْفَ الَّذِي لَا نُقْطَةَ لَهُ.', 'ج|خ|ح', 2, 'الْحَاءُ بِلَا نِقَاطٍ.'),
    choice(
      'أَيُّ حَرْفٍ فَوْقَهُ نُقْطَةٌ وَاحِدَةٌ؟',
      'ر|ز|س',
      1,
      'النُّقْطَةُ تُمَيِّزُ الزَّايَ مِنَ الرَّاءِ.'
    ),
  ]
);
stage(
  'dots2',
  letter,
  'أطراف الكلمات',
  'Word edges',
  'تعرف الحرف المتصل في أول الكلمة أو آخرها',
  'forest',
  [
    choice('مَا أَوَّلُ حَرْفٍ فِي «جَمَل»؟', 'ح|خ|ج', 2, 'تَبْدَأُ كَلِمَةُ جَمَلٍ بِالْجِيمِ.'),
    choice('مَا آخِرُ حَرْفٍ فِي «كِتَاب»؟', 'ب|ت|ث', 0, 'الْبَاءُ فِي نِهَايَةِ الْكَلِمَةِ.'),
    choice(
      'أَيْنَ تَرَى الشِّينَ فِي أَوَّلِ الْكَلِمَةِ؟',
      'سَمَك|شَمْس|عُشّ',
      1,
      'الشِّينُ فِي أَوَّلِ شَمْسٍ.'
    ),
    choice('أَيُّ كَلِمَةٍ تَنْتَهِي بِاللَّامِ؟', 'لَوْن|قَلَم|جَمَل', 2, 'آخِرُ جَمَلٍ لَامٌ.'),
  ]
);
for (const [key, type, title, en, goal, list] of [
  [
    'hear1',
    listen,
    'صوت الكلمة',
    'Listen for a noun',
    'تمييز كلمة مسموعة من كلمات متقاربة الرسم',
    [
      ['جَمَل', 'جَبَل|جَمَل|حَمَل', 1],
      ['قِطَّة', 'قِطَّة|بَطَّة|قِصَّة', 0],
      ['كِتَاب', 'كَاتِب|كُتُب|كِتَاب', 2],
    ],
  ],
  [
    'hear2',
    listen,
    'تفاصيل مسموعة',
    'Listen for details',
    'تحديد صفة أو مكان في عبارة مسموعة',
    [
      ['كِتَابٌ جَدِيدٌ', 'كِتَابٌ كَبِيرٌ|كِتَابٌ جَدِيدٌ|بَابٌ جَدِيدٌ', 1],
      [
        'الْقِطَّةُ تَحْتَ الْكُرْسِيِّ',
        'الْقِطَّةُ فَوْقَ الْكُرْسِيِّ|الْقِطَّةُ تَحْتَ الْكُرْسِيِّ|الْقِطَّةُ تَحْتَ الطَّاوِلَةِ',
        1,
      ],
      ['أَرْنَبٌ أَبْيَضُ', 'أَرْنَبٌ أَبْيَضُ|أَرْنَبٌ صَغِيرٌ|ثَعْلَبٌ أَبْيَضُ', 0],
    ],
  ],
  [
    'sound1',
    madd,
    'الحركات القصيرة',
    'Short vowels',
    'تمييز الفتحة والضمة والكسرة',
    [
      ['بَ', 'بِ|بَ|بُ', 1],
      ['تُ', 'تُ|تِ|تَ', 0],
      ['جِ', 'جُ|جَ|جِ', 2],
    ],
  ],
  [
    'sound2',
    madd,
    'زمن الصوت',
    'Vowel length',
    'تمييز المد بالألف والواو والياء من الحركة القصيرة',
    [
      ['بَا', 'بَ|بَا|بُو', 1],
      ['تُو', 'تِي|تُ|تُو', 2],
      ['جِي', 'جِي|جِ|جَا', 0],
    ],
  ],
])
  stage(
    key,
    type,
    title,
    en,
    goal,
    'harbor',
    list.map(([s, o, a]) =>
      choice('اِسْتَمِعْ ثُمَّ اخْتَرْ مَا سَمِعْتَ.', o, a, 'الصَّوْتُ الْمُطَابِقُ: ' + s, s)
    )
  );
for (const memory of [false, true])
  for (const second of [false, true]) {
    const ids = memory
      ? second
        ? ['rabbit', 'apple', 'camel', 'book', 'sun']
        : ['cat', 'sun', 'book']
      : second
        ? ['cat', 'camel', 'rabbit']
        : ['apple', 'sun', 'book'];
    stage(
      (memory ? 'recall' : 'name') + (second ? 2 : 1),
      memory ? 'MEMORY_MATCHING' : 'WORD_MATCHING',
      memory ? (second ? 'ذاكرة الحديقة' : 'ذاكرة الصور') : second ? 'حيوانات' : 'أسماء مألوفة',
      memory
        ? second
          ? 'Garden recall'
          : 'Picture recall'
        : second
          ? 'Animals'
          : 'Familiar names',
      memory ? 'استرجاع أزواج الكلمات والصور' : 'ربط الاسم بالصورة الدالة عليه',
      'garden',
      [
        {
          prompt: memory
            ? 'اِكْشِفْ أَزْوَاجَ الْبِطَاقَاتِ.'
            : 'صِلْ كُلَّ كَلِمَةٍ بِصُورَتِهَا.',
          pairs: ids.map((id) => ({
            id,
            imageUrl: image(id),
            ...(memory
              ? { front: pictures[id][0], back: pictures[id][0] }
              : { word: pictures[id][0] }),
          })),
        },
      ]
    );
  }
for (const second of [false, true])
  stage(
    'order' + (second ? 2 : 1),
    'SENTENCE_BUILDING',
    second ? 'أصف الصورة' : 'أسماء الإشارة',
    second ? 'Describe the picture' : 'Point and name',
    second ? 'تكوين جملة وصفية تبدأ بالمبتدأ' : 'ترتيب جملة تبدأ باسم إشارة',
    'city',
    (second
      ? [
          ['apple', 'التُّفَّاحَةُ حَمْرَاءُ اللَّوْنِ'],
          ['book', 'الْكِتَابُ مَفْتُوحٌ أَمَامِي'],
          ['cat', 'الْقِطَّةُ صَغِيرَةُ الْحَجْمِ'],
        ]
      : [
          ['camel', 'هَذَا جَمَلٌ'],
          ['rabbit', 'هَذَا أَرْنَبٌ'],
          ['apple', 'هَذِهِ تُفَّاحَةٌ'],
        ]
    ).map(([k, s]) => {
      const tokens = s.split(' ').map((text, i) => ({ id: 'w' + i, text }));
      return {
        prompt: 'رَتِّبِ الْكَلِمَاتِ. اِبْدَأْ بِـ «' + tokens[0].text + '».',
        tokens,
        correctOrder: tokens.map((t) => t.id),
        imageUrl: image(k),
      };
    })
  );
module.exports = { stage, choice, stages, image, pictures };
