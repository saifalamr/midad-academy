module.exports = async function normalizeReference(page, code) {
  await page.evaluate((code) => {
    const main = document.querySelector('main');
    const sections = [...main.querySelectorAll(':scope > section')];
    const set = (e, t) => {
      if (e) e.textContent = t;
    };
    const tail = (e, t) => {
      if (!e) return;
      const n = [...e.childNodes].reverse().find((n) => n.nodeType === Node.TEXT_NODE);
      if (n) n.textContent = ' ' + t;
      else e.append(document.createTextNode(t));
    };
    const streak = document.querySelector('[data-component-id=badge-streak]');
    if (streak) {
      set(streak.querySelector('.material-symbols-outlined'), 'military_tech');
      set(streak.querySelector('[data-design-text-token=label-sm]'), 'المستوى 3');
    }
    if (code === 'p5-01') {
      const hero = sections[0];
      const chips = hero.querySelectorAll('.flex.flex-wrap.items-center.gap-gutter-sm > span');
      tail(chips[0], 'المستوى 3');
      tail(chips[1], '1,240 XP');
      set(
        hero.querySelector('p.font-body'),
        'تابع القراءة الطلقة وبناء الجمل من حيث توقفت، واكتشف درسك التالي.'
      );
      const progress = hero.querySelector(
        '.bg-light-surface-container-lowest.dark\\:bg-dark-surface-container-high'
      );
      if (progress) {
        set(progress.querySelector('a,span.font-label'), 'تقدم دروسك');
        set(progress.querySelector('.text-light-secondary'), '4 / 9 درس');
        const bar = progress.querySelector('.bg-primary-gold');
        if (bar) {
          bar.classList.remove('w-2/3');
          bar.style.width = '44.444%';
        }
      }
      set(
        hero.querySelector('button [data-design-text-token="label-lg"]'),
        'واصل التعلم: مغامرة حرف الشين والنطق الصوتي'
      );
      const [live, challenge] = sections[1].querySelectorAll('article');
      tail(live.querySelector('.bg-light-success-container'), 'الحصة بدأت');
      set(live.querySelector('h2'), 'قراءة الكلمات الثلاثية');
      set(live.querySelector('p'), 'أ. سارة العتيبي • مجموعة الأبطال');
      const liveSpans = live.querySelectorAll('.border-t span.inline-flex');
      tail(
        liveSpans[0],
        new Date('2026-12-04T13:30:00.000Z').toLocaleString('ar', {
          dateStyle: 'medium',
          timeStyle: 'short',
        })
      );
      tail(liveSpans[1], 'الفصل متاح الآن');
      set(challenge.querySelector('h2'), 'مدينة الألعاب قريباً');
      const chip = challenge.querySelectorAll('.tabular-nums span');
      set(chip[0], 'تابع رحلتك التعليمية');
      set(chip[1], 'قريباً');
      const bar = challenge.querySelector('.bg-on-pastel-lavender');
      if (bar) {
        bar.classList.remove('w-2/3');
        bar.style.width = '0%';
      }
      set(challenge.querySelector('button span:first-child'), 'استكشف قريباً');
      const [game, homework, achievements] = sections[2].querySelectorAll('article');
      set(homework.querySelector('.bg-pastel-peach'), 'واجباتي');
      const rows = homework.querySelectorAll('li');
      if (rows[0]) {
        set(rows[0].querySelector('span'), 'استعرض واجباتك الحالية');
        rows[0].querySelectorAll('span')[1]?.remove();
      }
      rows[1]?.remove();
      set(achievements.querySelector('p'), 'وسام للقراءة');
      set(achievements.querySelector('a span:first-child'), 'شاهد أوسمتي (1)');
    }
    if (code === 'p5-02') {
      const hero = sections[0];
      set(hero.querySelector('span.self-start'), 'القراءة الطلقة وبناء الجمل');
      set(hero.querySelector('p'), 'أتممت 2 من 4 دروس في القراءة الطلقة وبناء الجمل.');
      tail(hero.querySelector('.tabular-nums'), '2 / 4 درس');
      const panel = sections[1].querySelector('div.lg\\:col-span-8');
      set(panel.querySelector('h2'), 'محطات القراءة الطلقة وبناء الجمل');
      const nodes = [...panel.querySelector('.relative').children];
      set(nodes[0].querySelector('p'), 'درس تفاعلي وتدريب كتابة');
      set(nodes[1].querySelector('p'), 'درس تفاعلي وتدريب كتابة');
      set(nodes[2].querySelector('p'), 'درس تفاعلي وتدريب كتابة • 8 دقائق');
      set(nodes[4].querySelector('p'), 'درس تفاعلي وتدريب كتابة');
      nodes[3].remove();
      const aside = sections[1].querySelector('aside');
      set(aside.querySelector('p'), '«واصل رحلتك يا زيد! الدروس الجديدة بانتظارك.»');
      set(aside.querySelectorAll('h3')[1], 'دوراتي التعليمية');
      const rows = aside.querySelectorAll('div.flex-col.gap-gutter-xs > div');
      const names = [
        'القراءة الطلقة وبناء الجمل',
        'الإملاء والخط العربي الممتع',
        'حكايات المزرعة والمفردات',
      ];
      rows.forEach((row, i) => {
        if (i >= 3) {
          row.remove();
          return;
        }
        row.className = `p-gutter-sm rounded-md flex items-center justify-between ${i === 0 ? 'bg-soft-blue text-primary-navy border border-primary-navy/20' : 'bg-pastel-mint text-on-pastel-mint'}`;
        set(row.querySelector('span'), `${i + 1}. ${names[i]}`);
        const value = row.querySelector('span:last-child');
        if (value) {
          value.className = 'font-label text-label-sm tabular-nums';
          value.textContent = ['50%', '33%', '50%'][i];
        }
      });
    }
    if (code === 'p5-03') {
      const cards = [...sections[1].querySelectorAll('article')];
      const counts = ['2 من 4', '1 من 3', '1 من 2'];
      cards.forEach((card, i) => {
        const p = card.querySelectorAll('p');
        for (const item of p) {
          if (item.textContent.includes('الحصة القادمة') || item.textContent.includes('تبقّت قصة'))
            item.textContent = `${counts[i]} دروس مكتملة`;
        }
        const chip = card.querySelector('.rounded-full.bg-light-surface-container-lowest');
        if (chip) chip.textContent = i === 1 ? 'حصة فردية' : 'دورة جماعية';
        const spans = [...card.querySelectorAll('span')];
        for (const span of spans) {
          if (/\d+%/.test(span.textContent || '')) span.textContent = [50, 33, 50][i] + '% مكتمل';
        }
        const bar = card.querySelector('.h-full.rounded-full');
        if (bar) {
          bar.style.width = [50, 33, 50][i] + '%';
          bar.classList.remove('bg-light-success');
          bar.classList.add('bg-primary-gold');
        }
        if (i === 2) {
          const teacher = card.querySelector('p.font-label.text-label-sm.text-primary-navy');
          if (teacher) teacher.textContent = 'أ. سارة العتيبي';
        }
        const button = card.querySelector('a:last-child,button:last-child');
        if (button) {
          button.textContent = 'واصل التعلم';
          button.className =
            'w-full min-h-12 px-gutter-lg rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_3px_0_#C9810B] hover:bg-bright-gold';
        }
      });
    }
    if (code === 'p5-04') {
      const hero = sections[0];
      set(hero.querySelector('.bg-pastel-mint'), 'المستوى 3');
      set(hero.querySelector('.tabular-nums'), '2 من 4 درساً');
      const bar = hero.querySelector('.bg-primary-gold');
      if (bar) {
        bar.classList.remove('w-2/3');
        bar.style.width = '50%';
      }
      const cards = [...sections[1].querySelector('.lg\\:col-span-8').children];
      set(cards[0].querySelector('.text-light-success'), '2 من 4 دروس مكتملة');
      set(cards[0].querySelector('h2'), 'الدروس المكتملة');
      set(cards[1].querySelector('.text-light-secondary'), 'قيد التعلم');
      set(cards[1].querySelector('h2'), 'دروس الدورة');
      const lessonList = cards[1].querySelector('.flex.flex-col.gap-gutter-sm');
      const templates = [...lessonList.children];
      lessonList.replaceChildren(
        templates[0].cloneNode(true),
        templates[0].cloneNode(true),
        templates[1].cloneNode(true),
        templates[2].cloneNode(true)
      );
      const titles = [
        'حرف السين بأصواته الثلاثة',
        'لعبة تركيب كلمات السين',
        'مغامرة حرف الشين والنطق الصوتي',
        'تحدي القراءة السريعة (س - ش)',
      ];
      const statuses = [
        'مكتمل • 8 دقائق',
        'مكتمل • 8 دقائق',
        'الدرس الحالي • 8 دقائق',
        'مقفل • 8 دقائق',
      ];
      [...lessonList.children].forEach((row, i) => {
        set(row.querySelector('p.font-title'), `${i + 1}. ${titles[i]}`);
        set(row.querySelector('p.font-body'), statuses[i]);
      });
      const aside = sections[1].querySelector('aside');
      const blocks = [...aside.children];
      set(blocks[0].querySelectorAll('a span:last-child')[0], 'حرف السين بأصواته الثلاثة');
      set(blocks[0].querySelectorAll('a span:last-child')[1], 'لعبة تركيب كلمات السين');
      set(blocks[0].querySelectorAll('a .material-symbols-outlined')[1], 'menu_book');
      set(blocks[1].querySelector('p'), 'اعرض أنشطة الكتابة المرتبطة بواجباتك الحالية.');
      set(blocks[2].querySelector('p'), 'اعرض الواجبات المنشورة لهذه الدورة.');
    }
  }, code);
};
