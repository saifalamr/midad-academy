import { test, expect } from '@playwright/test';
const course = {
  id: 'c1',
  title: 'أساسيات القراءة',
  description: 'مسار القراءة',
  level: 'beginner',
  format: 'INDIVIDUAL',
  timeZone: 'Asia/Riyadh',
  _count: { enrollments: 1, content: 2 },
  taughtCount: 1,
  classSessions: [{ id: 's1', scheduledAt: '2099-01-01T13:30:00Z' }],
};
const session = {
  id: 's1',
  courseId: 'c1',
  title: 'حصة القراءة',
  scheduledAt: '2099-01-01T13:30:00Z',
  durationMinutes: 45,
  status: 'SCHEDULED',
  individualStudentId: 'st1',
  individualStudent: { user: { name: 'زيد' } },
  course: { title: course.title, timeZone: course.timeZone, level: course.level },
};
const overview = {
  courses: [course],
  sessions: [session],
  upcomingPlacements: [],
  counts: {
    courses: 1,
    students: 1,
    pendingHomework: 0,
    pendingWriting: 0,
    pendingReports: 0,
    placements: 0,
  },
  messages: [],
};
const student = {
  id: 'st1',
  name: 'زيد',
  avatarUrl: '/stitch/student_avatar_zaid.png',
  age: 8,
  level: 'beginner',
  courses: [{ id: 'c1', title: course.title }],
  attendance: { attended: 1, total: 2 },
  pendingReports: 0,
};
const detail = {
  student: {
    id: 'st1',
    age: 8,
    level: 'beginner',
    totalPoints: 10,
    user: { name: 'زيد', avatarUrl: student.avatarUrl },
    parent: null,
  },
  course: { id: 'c1', title: course.title },
  skills: [],
  reports: [],
  attendance: { attended: 1, total: 2 },
  homework: { submitted: 0, graded: 0 },
  games: { completed: 0 },
  notes: [],
};
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('token', 'fixture'));
  await page.route('**/api/auth/me', (r) =>
    r.fulfill({ json: { data: { id: 't1', name: 'المعلم', role: 'TEACHER' } } })
  );
  await page.route('**/api/teacher/experience/calendar*', (r) =>
    r.fulfill({ json: { data: { sessions: [session], placements: [], proposals: [] } } })
  );
  await page.route('**/api/teacher/experience/students/st1*', (r) =>
    r.fulfill({ json: { data: detail } })
  );
  await page.route('**/api/teacher/experience/students', (r) =>
    r.fulfill({ json: { data: [student] } })
  );
  await page.route('**/api/teacher/experience/courses/c1', (r) =>
    r.fulfill({
      json: {
        data: {
          course: {
            ...course,
            content: [
              {
                id: 'ct1',
                title: 'الدرس الأول',
                description: '',
                order: 0,
                type: 'PDF',
                taught: true,
              },
            ],
            enrollments: [
              {
                studentId: 'st1',
                student: { level: 'beginner', user: { name: 'زيد', avatarUrl: student.avatarUrl } },
              },
            ],
          },
          sessions: [],
          progress: [{ studentId: 'st1', completed: 1, total: 1, attended: 1 }],
        },
      },
    })
  );
  await page.route('**/api/teacher/experience', (r) => r.fulfill({ json: { data: overview } }));
});
test('Batch A navigates real teacher records and saves an authorized student note', async ({
  page,
}) => {
  await page.goto('/teacher');
  await expect(page.getByRole('heading', { name: 'الحصة القادمة: حصة القراءة' })).toBeVisible();
  await page.getByRole('link', { name: 'الطلاب', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'دليل الطلاب' })).toBeVisible();
  await page.getByRole('link', { name: 'عرض الملف التعليمي' }).click();
  await expect(page.getByRole('heading', { name: /الملف التعليمي: زيد/ })).toBeVisible();
  let saved: unknown;
  await page.route('**/api/teacher/experience/students/st1/notes', (r) => {
    saved = r.request().postDataJSON();
    return r.fulfill({
      status: 201,
      json: { data: { id: 'n1', body: 'تقدم واضح في القراءة', createdAt: '2099-01-01T00:00:00Z' } },
    });
  });
  await page
    .getByRole('textbox', { name: 'اكتب ملاحظة تعليمية للطالب' })
    .fill('تقدم واضح في القراءة');
  await page.getByRole('button', { name: 'حفظ الملاحظة' }).click();
  await expect(page.getByText('حُفظت الملاحظة.')).toBeVisible();
  expect(saved).toEqual({ courseId: 'c1', body: 'تقدم واضح في القراءة' });
});
test('Batch A submits availability for approval without granting it', async ({ page }) => {
  await page.goto('/teacher/calendar');
  await page.getByRole('button', { name: 'إدارة التفرغ' }).click();
  let proposed: unknown;
  await page.route('**/api/teacher/experience/courses/c1/availability', (r) => {
    proposed = r.request().postDataJSON();
    return r.fulfill({ status: 201, json: { data: { id: 'slot1', approvedAt: null } } });
  });
  await page.getByRole('combobox', { name: 'الدورة' }).selectOption('c1');
  await page.getByLabel('الموعد').fill('2099-01-02T16:30');
  await page.getByLabel('المدة بالدقائق').fill('45');
  await page.getByRole('button', { name: 'إرسال المقترح' }).click();
  await expect(page.getByText('أُرسل الوقت المقترح للموافقة الإدارية.')).toBeVisible();
  expect(proposed).toMatchObject({ durationMinutes: 45 });
});
