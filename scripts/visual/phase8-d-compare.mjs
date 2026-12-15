import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { chromiumPath } from '../chromium.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
const out = resolve('docs/product/phase8-batch-d-visuals');
await mkdir(out, { recursive: true });
await writeFile('/tmp/phase8-d-tailwind.css', '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
execFileSync(resolve('node_modules/.bin/tailwindcss'), ['-c','apps/web/tailwind.config.ts','-i','/tmp/phase8-d-tailwind.css','-o','/tmp/phase8-d-reference.css','--content','design/stitch/screens/teacher/p9-*.html'], { stdio: 'ignore' });
const browser = await chromium.launch({ headless:true, executablePath: await chromiumPath(), args:['--no-sandbox','--disable-setuid-sandbox'] });
const fonts = [400,500,600,700].map(w => `@font-face {font-family:'IBM Plex Sans Arabic';font-style:normal;font-weight:${w};src:url('file://${resolve('node_modules/@fontsource/ibm-plex-sans-arabic/files',`ibm-plex-sans-arabic-arabic-${w}-normal.woff2`)}') format('woff2');}`).join('') + `@font-face {font-family:'Material Symbols Outlined';src:url('file://${resolve('apps/web/public/fonts/material-symbols-outlined.ttf')}') format('truetype');}.material-symbols-outlined{font-family:'Material Symbols Outlined';font-weight:normal;font-style:normal;letter-spacing:normal;text-transform:none;}`;
const stamp='2026-12-14T13:10:00Z';
const progress=[
 {studentId:'zaid',studentName:'زيد بن طارق',avatarUrl:'/stitch/student_avatar_zaid.png',level:'المستوى الثاني',courseId:'course1',courseTitle:'التقرير الأسبوعي',lessons:12,attendance:19,gradedHomework:11,completedGames:4,skills:{total:18,achieved:14}},
 {studentId:'nora',studentName:'نورة سعد',avatarUrl:'/stitch/avatar_parrot_3d.png',level:'المستوى الثالث',courseId:'course1',courseTitle:'التقرير الشهري',lessons:17,attendance:20,gradedHomework:14,completedGames:6,skills:{total:18,achieved:16}},
];
const threads=[
 {studentId:'zaid',courseId:'course1',studentName:'زيد بن طارق',parentName:'طارق السالم',avatarUrl:'/stitch/student_avatar_zaid.png',courseTitle:'أساسيات القراءة',unread:2,latest:{body:'شكرًا أستاذة سارة، رفعنا ورقة الخط الآن...',createdAt:stamp}},
 {studentId:'tala',courseId:'course1',studentName:'تالا بنت فهد',parentName:'نورة العتيبي',avatarUrl:'/stitch/avatar_parrot_3d.png',courseTitle:'أساسيات القراءة',unread:1,latest:{body:'هل يمكن تأجيل حصة الخميس 15 دقيقة؟',createdAt:'2026-12-13T13:10:00Z'}},
 {studentId:'adam',courseId:'course1',studentName:'آدم بن يوسف',parentName:'يوسف الدوسري',avatarUrl:null,courseTitle:'أساسيات القراءة',unread:0,latest:{body:'تم استلام تقرير التقدم الأسبوعي، جزاكم الله خيرًا.',createdAt:'2026-12-08T13:10:00Z'}},
 {studentId:'layan',courseId:'course1',studentName:'ليان بنت خالد',parentName:'خالد الحربي',avatarUrl:null,courseTitle:'أساسيات القراءة',unread:0,latest:{body:'ممتاز، سنراجع الحروف بالحركات قبل الحصة القادمة.',createdAt:'2026-12-07T13:10:00Z'}},
];
const messages=[{id:'m1',body:'السلام عليكم أستاذ طارق، أحببت مشاركة تقدم زيد الرائع في نطق الحروف بالحركات الثلاث خلال حصة أمس، كما أرفقت لكم ملاحظات تدريب الخط المنزلي.',senderId:'teacher',createdAt:'2026-12-14T12:45:00Z',attachmentUrl:'https://example.test/report.pdf',attachmentName:'ملخص_أداء_زيد_الأسبوع_4.pdf'},{id:'m2',body:'وعليكم السلام ورحمة الله، شكرًا جزيلاً أستاذة سارة على المتابعة الدقيقة. لاحظنا حماس زيد للكتابة اليوم وقد رفعنا صورة ورقة التدريب في قسم الواجبات.',senderId:'parent',createdAt:stamp,attachmentUrl:'https://example.test/homework.jpg',attachmentName:'واجب_الخط_زيد.jpg'}];
const notices=[
 {id:'n1',title:'حصة زيد بن طارق تبدأ خلال 14 دقيقة',body:'الحروف بالحركات الثلاث • 4:30 مساءً',href:'/teacher/calendar',readAt:null,createdAt:stamp},
 {id:'n2',title:'سلّم زيد بن طارق واجب الخط اليدوي',body:'بانتظار التقييم النهائي من المعلمة.',href:'/teacher/homework',readAt:null,createdAt:stamp},
 {id:'n3',title:'حجز تقييم تحديد مستوى جديد: كريم محمود',body:'اليوم الساعة 7:15 مساءً • تم إسناد الطالب إليك.',href:'/teacher/placement',readAt:stamp,createdAt:stamp},
 {id:'n4',title:'تعميم من إدارة الأكاديمية',body:'تمت إضافة 5 ألعاب جديدة لمستوى القراءة السلسة في مكتبة الألعاب.',href:'/teacher/games',readAt:stamp,createdAt:stamp},
];
const screens=[['p9-19-student-progress-reports','/teacher/progress-reports'],['p9-20-parent-communication','/teacher/communication'],['p9-21-notifications','/teacher/notifications'],['p9-22-teacher-account-security','/teacher/security']].filter(([id])=>!process.env.VISUAL_ONLY||id===process.env.VISUAL_ONLY);
async function setup(page,language='ar',dark=false){
 await page.addInitScript(({language,dark})=>{localStorage.setItem('token','fixture');localStorage.setItem('midad-auth-language',language);localStorage.setItem('midad-home-theme',dark?'dark':'light');const NativeDate=Date;const fixed=new NativeDate('2026-12-14T13:16:00Z');globalThis.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[fixed.getTime()]));}static now(){return fixed.getTime();}};},{language,dark});
 const mock=(url,data)=>page.route(url,r=>r.fulfill({json:{data}}));
 await mock('**/api/auth/me',{id:'teacher',name:'أ. سارة المنصور',avatarUrl:'/stitch/teacher_sara_avatar.png',role:'TEACHER'});
 await mock('**/api/teacher/batch-d/progress-reports',progress);
 await mock('**/api/teacher/batch-d/progress-reports/saved',[]);
 await mock('**/api/teacher/batch-d/threads',threads);
 await mock('**/api/teacher/batch-d/threads/zaid/course1',messages);
 await mock('**/api/teacher/batch-d/notifications',notices);
 await mock('**/api/teacher/batch-d/security',{name:'أ. سارة المنصور',email:'sara.mansour@midad.edu.sa',avatarUrl:'/stitch/teacher_sara_avatar.png',mfaEnabled:true,remainingRecoveryCodes:10});
}
const rows=[];
for(const [id,path] of screens) for(const width of [390,1024]){
 const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1,locale:'ar',timezoneId:'Asia/Riyadh'});
 const ref=await context.newPage(); await ref.route('https://cdn.tailwindcss.com/**',r=>r.abort());await ref.route('https://fonts.googleapis.com/**',r=>r.abort());
 await ref.goto(`file://${resolve('design/stitch/screens/teacher',`${id}.html`)}`,{waitUntil:'domcontentloaded'});await ref.addStyleTag({path:'/tmp/phase8-d-reference.css'});await ref.addStyleTag({content:fonts});await ref.evaluate(async()=>document.fonts.ready);
 const page=await context.newPage();await setup(page);await page.goto(`http://127.0.0.1:3000${path}`,{waitUntil:'domcontentloaded',timeout:60000});await page.locator('.teacher-stitch').waitFor();await page.waitForTimeout(450);await page.evaluate(async()=>document.fonts.ready);await page.addStyleTag({content:'nextjs-portal{display:none!important}'});
 if(id==='p9-19-student-progress-reports') await ref.evaluate(()=>{const subtitle=document.querySelector('main > div p');if(subtitle)subtitle.textContent='تقارير مبنية على السجلات التعليمية المنشورة والمتحققة.';const cards=document.querySelectorAll('main article');const values=[['14/18','19','11','تقارير الحصص: 12 • الألعاب المكتملة: 4'],['16/18','20','14','تقارير الحصص: 17 • الألعاب المكتملة: 6']];cards.forEach((card,i)=>{const metrics=card.querySelectorAll('.grid p');metrics.forEach((m,j)=>m.textContent=values[i][j]);const labels=card.querySelectorAll('.grid span');['المهارات','الحضور','الواجبات المصححة'].forEach((label,j)=>{if(labels[j])labels[j].textContent=label;});const p=card.querySelector(':scope > p');if(p)p.textContent=values[i][3];const badge=card.querySelector('span.rounded-full');if(badge){badge.textContent='بيانات متحققة';badge.className='px-gutter-sm py-0.5 rounded-full bg-light-success-container text-light-on-success-container font-label text-label-sm';}card.classList.remove('border-2','border-primary-gold/40');card.classList.add('border','border-light-outline-variant/40');const button=card.querySelector('button');if(button)button.textContent='معاينة التقرير';});});
 if(id==='p9-21-notifications') await ref.evaluate(()=>{document.querySelectorAll('main article > span').forEach(el=>el.textContent=new Date('2026-12-14T13:10:00Z').toLocaleString('ar',{dateStyle:'short',timeStyle:'short'}));});
 const refPath=`${out}/${id}-${width}-reference.png`,appPath=`${out}/${id}-${width}-implementation.png`;await ref.screenshot({path:refPath,fullPage:true});await page.screenshot({path:appPath,fullPage:true});const a=sharp(await readFile(refPath)),b=sharp(await readFile(appPath));const am=await a.metadata(),bm=await b.metadata(),h=Math.min(am.height,bm.height);const ar=await a.extract({left:0,top:0,width,height:h}).removeAlpha().raw().toBuffer(),br=await b.extract({left:0,top:0,width,height:h}).removeAlpha().raw().toBuffer();let sum=0;for(let i=0;i<ar.length;i++)sum+=Math.abs(ar[i]-br[i]);const mae=+(sum/ar.length).toFixed(2);await sharp({create:{width:width*2,height:h,channels:3,background:'#fff'}}).composite([{input:await a.extract({left:0,top:0,width,height:h}).png().toBuffer(),left:0,top:0},{input:await b.extract({left:0,top:0,width,height:h}).png().toBuffer(),left:width,top:0}]).webp({quality:80}).toFile(`${out}/${id}-${width}-comparison.webp`);rows.push({id,width,mae,referenceHeight:am.height,implementationHeight:bm.height});console.log(`${id} ${width}: ${mae} height ${am.height}/${bm.height}`);await context.close();
}
await writeFile(`${out}/metrics.json`,JSON.stringify(rows,null,2));const responsive=[];for(const [id,path] of screens)for(const [width,language,dark] of [[320,'ar',false],[768,'en',true],[1440,'ar',false]]){const context=await browser.newContext({viewport:{width,height:900},locale:language});const page=await context.newPage();await setup(page,language,dark);await page.goto(`http://127.0.0.1:3000${path}`,{waitUntil:'domcontentloaded',timeout:60000});await page.locator('.teacher-stitch').waitFor();await page.waitForTimeout(300);responsive.push({id,width,language,dark,...await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,dir:document.querySelector('.teacher-stitch')?.getAttribute('dir'),visible:!!document.querySelector('main')}))});await context.close();}await writeFile(`${out}/responsive.json`,JSON.stringify(responsive,null,2));console.log(`responsive issues: ${responsive.filter(x=>x.overflow||!x.visible||x.dir!==(x.language==='en'?'ltr':'rtl')).length}`);await browser.close();
