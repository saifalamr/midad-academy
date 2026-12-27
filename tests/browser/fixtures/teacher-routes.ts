import { expect, test } from '@playwright/test';
import { previewLogin } from './preview-auth';
import { PrismaClient } from '@prisma/client';

const lesson = 'الدرس في القراءة';
const routes = {
  core: [
    ['', 'Next lesson: ' + lesson, 'الحصة القادمة: ' + lesson],
    ['calendar', 'Teaching calendar', 'تقويم التدريس'],
    ['courses', 'My teaching courses', 'دوراتي التدريسية'],
    ['courses/CID', 'القراءة', 'القراءة'],
    ['students', 'Student directory', 'دليل الطلاب'],
    ['students/ST', 'Student profile: Preview Student', 'الملف التعليمي: Preview Student'],
    ['more', 'More', 'المزيد'],
    ['placement', 'Placement assessments', 'تقييمات تحديد المستوى'],
    ['handwriting', 'Handwriting assessment', 'تقييم الخط والكتابة'],
    ['attendance', 'Attendance management', 'إدارة الحضور والغياب'],
    ['communication', 'Parent communication', 'التواصل مع أولياء الأمور'],
    ['notifications', 'Teacher notifications', 'إشعارات المعلم'],
    ['progress-reports', 'Student progress reports', 'تقارير تقدم الطلاب'],
    ['security', 'Teacher account and security', 'حساب المعلم والأمان'],
    ['/account', 'My account', 'حسابي'],
  ],
  tasks: [
    ['library', 'Select a lesson', 'اختر الحصة'],
    ['games', 'Select a lesson', 'اختر الحصة'],
    ['games?sessionId=ID', 'Educational game library', 'مكتبة الألعاب التعليمية'],
    ['homework', 'Homework management', 'إدارة الواجبات'],
    ['homework/new', 'Create homework', 'إنشاء واجب جديد'],
    ['reports', 'Lesson reports', 'تقارير الحصص'],
    ['legacy', 'What’s next in your classes?', 'ما التالي في حصصك؟'],
    ['review-answers', 'Review written answers', 'مراجعة الإجابات الكتابية'],
    ['lessons/ID/prepare', 'Lesson preparation: ' + lesson, 'تحضير الدرس: ' + lesson],
    ['sessions/ID/materials', 'Learning content library', 'مكتبة المحتوى التعليمي'],
    ['sessions/ID/writing', 'Writing activities', 'أنشطة الكتابة'],
    ['homework/ID', lesson, lesson],
    ['students/ST/progression', 'Student level advancement', 'ترقية مستوى الطالب'],
    ['lesson-report/ID/ST', 'Lesson report: Preview Student', 'تقرير الحصة: Preview Student'],
  ],
} as const;

async function createFixture() {
  expect(new URL(process.env.DATABASE_URL!).host).toBe('127.0.0.1:5433');
  const db = new PrismaClient();
  try {
    const seed = await db.course.findUniqueOrThrow({ where: { id: 'preview-arabic' } });
    // The course title matches a UI dictionary entry. Only the interface may be translated.
    const course = await db.course.create({
      data: {
        teacherId: seed.teacherId,
        title: 'القراءة',
        description: seed.description,
        ageGroup: seed.ageGroup,
        price: seed.price,
        level: seed.level,
        timeZone: seed.timeZone,
      },
    });
    const session = await db.classSession.create({
      data: {
        courseId: course.id,
        teacherId: course.teacherId,
        title: lesson,
        scheduledAt: new Date(Date.now() + 3600000),
      },
    });
    const student = await db.studentProfile.findFirstOrThrow({
      where: { user: { email: 'student@preview.midad.test' } },
    });
    await db.enrollment.create({
      data: { studentId: student.id, courseId: course.id, status: 'ACTIVE' },
    });
    return { course, session, student };
  } finally {
    await db.$disconnect();
  }
}

export function verifyTeacher(language: 'ar' | 'en', group: keyof typeof routes) {
  test(language + ' teacher ' + group, async ({ page, request }, info) => {
    test.setTimeout(120000);
    const { course, student, session } = await createFixture();
    const { token } = await previewLogin(request, 'teacher@preview.midad.test');
    await page.addInitScript(
      ({ token, language }) => {
        if (!sessionStorage.getItem('chosen')) {
          localStorage.setItem('token', token);
          localStorage.setItem('midad-language:guest', language);
          sessionStorage.setItem('chosen', '1');
        }
      },
      { token, language }
    );
    const en = language === 'en',
      dir = en ? 'ltr' : 'rtl';
    for (const [i, [part, english, arabic]] of routes[group].entries()) {
      const path =
        part === '/account'
          ? part
          : '/teacher' +
            (part
              ? '/' +
                part.replace('CID', course.id).replace('ID', session.id).replace('ST', student.id)
              : '');
      await test.step(path, async () => {
        await page.setViewportSize({ width: [390, 768, 1440][i % 3], height: 850 });
        if (part === 'review-answers') {
          // Use authored values that collide with exact teacher interface keys.
          await page.route('**/api/teacher/pending-reviews', (route) =>
            route.fulfill({
              json: {
                data: [
                  {
                    id: 'review',
                    resultId: 'result',
                    studentName: 'Preview Student',
                    courseTitle: lesson,
                    quizTitle: 'القراءة',
                    questionText: 'واجب',
                    answerText: 'ملاحظة',
                    points: 1,
                    completedAt: new Date().toISOString(),
                  },
                ],
              },
            })
          );
        }
        await page.goto(path);
        if (part === 'review-answers') {
          for (const text of ['القراءة', 'واجب', 'ملاحظة'])
            await expect(
              page.locator('bdi').filter({ hasText: new RegExp('^' + text + '$') })
            ).toBeVisible();
        }
        await expect(page.locator('html')).toHaveAttribute('lang', language);
        await expect(page.locator('html')).toHaveAttribute('dir', dir);
        const heading = page
          .getByRole('heading', { name: en ? english : arabic, exact: true })
          .first();
        await expect(heading).toBeVisible();
        await expect(heading).toHaveCSS('direction', dir);
        if (part === 'students')
          await expect(
            page.getByLabel(en ? 'Search by student name' : 'ابحث باسم الطالب')
          ).toBeVisible();
        if (part === 'students/ST')
          await expect(
            page.getByRole('button', { name: en ? 'Save note' : 'حفظ الملاحظة' })
          ).toBeVisible();
        if (part === 'homework/new')
          await expect(page.getByRole('option', { name: lesson + ' — القراءة' })).toBeAttached();
        if (part === 'homework/new') {
          const deadline = page.getByRole('combobox',{name:en?'Deadline (academy time)':'تاريخ الاستحقاق بتوقيت الأكاديمية'});
          await expect(deadline).toBeVisible();
          for(const width of [390,768,1440]){
            await page.setViewportSize({width,height:850});
            await deadline.selectOption('DAY');
            const field=page.getByLabel(en?'Due date':'موعد التسليم',{exact:true});
            await field.fill('2099-02-28');
            await expect(field).toHaveValue('2099-02-28');
            await deadline.selectOption('EXACT');
            await field.fill('2099-02-28T13:20');
            await expect(field).toHaveValue('2099-02-28T13:20');
            await page.getByRole('combobox',{name:en?'Late work':'التسليم المتأخر'}).selectOption('REJECT');
            await expect(field).toBeInViewport();
          }
        }
        if (part === 'sessions/ID/writing')
          await expect(
            page.getByText(en ? 'Create a word in my library' : 'إنشاء كلمة في مكتبتي')
          ).toBeVisible();
        if (
          [
            '',
            'calendar',
            'courses',
            'legacy',
            'sessions/ID/writing',
            'games?sessionId=ID',
          ].includes(part)
        )
          await page.screenshot({ path: info.outputPath('teacher-' + i + '.png') });
        await expect
          .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
          .toBeLessThanOrEqual(1);
      });
    }
  });
}
