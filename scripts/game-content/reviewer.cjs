// Offline reviewer companion. No learner data, network requests or publication actions.
const fs = require('node:fs'),
  path = require('node:path');
function review(out, { index, review, audio, files, media }) {
  const write = (n, b) => fs.writeFileSync(path.join(out, n), b, { flag: 'wx' });
  const show = (x) => (typeof x === 'string' ? x : JSON.stringify(x));
  const esc = (x) =>
    show(x)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  function csv(name, rows) {
    const keys = Object.keys(rows[0]);
    const cells = (r) =>
      r
        .map(
          (v) =>
            '"' +
            show(v ?? '')
              .replace(/^[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"'
        )
        .join(',');
    write(
      name + '.csv',
      '\ufeff' + [cells(keys), ...rows.map((r) => cells(keys.map((k) => r[k])))].join('\r\n')
    );
  }
  const sheet = (rows) =>
    rows.map((r) => ({ ...r, decision: '', reviewer: '', date: '', feedbackForAuthor: '' }));
  csv('review', sheet(review));
  csv('recordings', sheet(audio));
  csv('coverage', sheet(index));
  const illustrations = {};
  for (const key of Object.keys(media)) {
    const sharp = require('sharp');
    illustrations[key] = sharp('apps/web/public' + key)
      .resize(112, 112, { fit: 'inside' })
      .png()
      .toBuffer();
  }
  return Promise.all(Object.values(illustrations)).then((images) => {
    Object.keys(illustrations).forEach((k, i) => (illustrations[k] = images[i].toString('base64')));
    const cards = index
      .map((r) => {
        const doc = files[r.file],
          questions = review.filter((q) => q.stage === r.id);
        const body = questions
          .map((q) => {
            const item = doc.payload.items.find((i) => i.id === q.id);
            const options =
              item.options?.map((o) => o.label) ?? item.tokens?.map((o) => o.text) ?? [];
            return (
              '<article><small>' +
              esc(q.id) +
              '</small><h3>' +
              esc(q.prompt) +
              '</h3>' +
              (item.pairs
                ? item.pairs
                    .map(
                      (p) =>
                        '<figure><img alt="" src="data:image/png;base64,' +
                        illustrations[p.imageUrl] +
                        '"><figcaption>' +
                        esc(p.word ?? p.front) +
                        '</figcaption></figure>'
                    )
                    .join('')
                : (item.imageUrl
                    ? '<img alt="" src="data:image/png;base64,' +
                      illustrations[item.imageUrl] +
                      '">'
                    : '') +
                  '<p>' +
                  esc(options.join(' • ')) +
                  '</p><b>الإجابة المقترحة · ' +
                  esc(q.target) +
                  '</b>') +
              '<p>' +
              esc(q.feedback) +
              '</p><p>للمراجعة · ' +
              esc(q.concern) +
              '</p></article>'
            );
          })
          .join('');
        const scenes =
          doc.payload.board?.scenes
            ?.map(
              (s) =>
                '<article><b>' +
                esc(s.chapter + ' · ' + s.label) +
                '</b><p>' +
                esc(s.passage) +
                '</p>' +
                s.objects.map((o) => '<p>' + esc(o.label + ' — ' + o.clue) + '</p>').join('') +
                esc(s.routes.map((d) => d.label).join(' / ')) +
                '</article>'
            )
            .join('') ?? '';
        const layout = doc.payload.board?.rows;
        return (
          '<section><small>' +
          esc(r.id + ' • ' + r.type + ' • ' + r.area) +
          '</small><h2>' +
          esc(doc.title) +
          '</h2><p>' +
          esc(r.objective + ' • ' + r.difficulty) +
          '</p><strong>' +
          esc(
            r.missing.length ? 'محجوبة · ' + r.missing.join(' / ') : 'اجتازت التحقق البنيوي فقط'
          ) +
          '</strong><p>' +
          esc(r.file) +
          '</p>' +
          (layout ? '<pre dir="ltr">' + esc(layout.join('\n')) + '</pre>' : '') +
          scenes +
          body +
          '</section>'
        );
      })
      .join('');
    write(
      'overview.html',
      `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>مداد | مراجعة المحتوى</title>
<style>body{font:18px/1.8 system-ui;background:#faf9f6;color:#093b54;margin:auto;max-width:880px;padding:16px;overflow-wrap:anywhere}section{border-top:5px solid #e29526;margin-top:2em}article{border:1px solid #cedde3;border-radius:12px;padding:1rem;background:white;margin:1em 0}input{width:100%;box-sizing:border-box;padding:14px;font:inherit}small{direction:ltr;display:block;text-align:right}strong{color:#873917}figure{display:inline-block;margin:8px;text-align:center}pre{background:#e7f1f5;padding:1em;line-height:1.1}h3{margin:4px 0}aside{position:sticky;top:0;background:#faf9f6;padding:8px 0}</style>
<h1>مدينة ألعاب مداد · دفتر المراجعة</h1>
<p>٢٠ مقترحًا · ٤٨ نشاطًا · جميعها مسودات. المقرر والمسار والمستوى والحقوق قيد التحقق. لا توجد موافقة على النشر. هذا الملف للمراجعين ويشمل الإجابات.</p>
<p>سجّل القرار والملاحظات في review.csv ثم في الاستوديو. الخيارات هي الموافقة، طلب تصحيح، رفض، مراجعة النطق، استبدال الرسم، إعادة تقدير الصعوبة أو تعليق الربط بالمنهج. لا تغيّر هذه الصفحة حالة المحتوى.</p>
<aside><label>بحث بالمعرّف أو المحرك أو الهدف أو النص<input id="search" type="search"></label><output aria-live="polite"></output></aside>${cards}
<script>const clean=s=>s.toLowerCase().replace(/[ً-ٟ]/g,'');const q=document.querySelector('input');q.oninput=()=>{let count=0;for(const card of document.querySelectorAll('section')){card.hidden=!clean(card.textContent).includes(clean(q.value));if(!card.hidden)count++}document.querySelector('output').textContent=count+' / 20'};q.oninput()</script></html>`
    );
  });
}
module.exports = review;
