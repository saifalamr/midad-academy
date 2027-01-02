import { expect, test, type Page } from '@playwright/test';

async function role(page: Page, value: 'ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT') {
  await page.addInitScript(() => localStorage.setItem('token', 'fixture'));
  await page.route('**/api/auth/me', route => route.fulfill({ json: { data: { id: value.toLowerCase(), name: 'مستخدم الاختبار', role: value } } }));
}

test('admin dashboard and nested session actions stay in Stitch administration', async ({ page }) => {
  await role(page, 'ADMIN');
  await page.route('**/api/admin/batch-a/dashboard', route => route.fulfill({ json: { data: { students: 1, parents: 1, teachers: 1, courses: 1, activeEnrollments: 1, todayLessons: 1, liveRooms: 0, monthlyCompletedPayments: [], applications: 1, placements: 1, requests: 0, activity: [] } } }));
  await page.route('**/api/admin/batch-b/overview', route => route.fulfill({ json: { data: { programs: [], assets: [], courses: [], applications: [], sessions: [{ id: 's1', title: 'حصة القراءة', courseId: 'c1', teacherId: 't1', scheduledAt: '2099-01-01T12:00:00Z', durationMinutes: 45, status: 'SCHEDULED', updatedAt: '2099-01-01T12:00:00Z', course: { title: 'دورة القراءة' }, teacher: { user: { name: 'المعلمة سارة' } } }], questions: [], rubrics: [], attempts: [], teachers: [], students: [], games: [] } } }));
  await page.route('**/api/admin/overview', route => route.fulfill({ json: { data: { teachers: [], parents: [{ id: 'p1', user: { name: 'ولي الأمر' } }], students: [], courses: [] } } }));
  await page.route('**/api/admin/batch-a/students/st1/notes', route => route.fulfill({ json: { data: [] } }));
  await page.route('**/api/admin/batch-a/students/st1', route => route.fulfill({ json: { data: { id: 'st1', age: 8, level: 'beginner', user: { id: 'u1', name: 'زيد' }, parent: null, enrollments: [], attendance: 0, rewards: {}, homework: 0, games: 0 } } }));
  await page.route('**/api/reward-inventory/admin/special', route => route.fulfill({ json: { data: [] } }));
  await page.route('**/api/admin/batch-a/security', route => route.fulfill({ json: { data: { name: 'مستخدم الاختبار', email: 'admin@example.test', mfaEnabledAt: '2099-01-01T00:00:00Z', remainingRecoveryCodes: 10, sessions: [] } } }));
  let linked = '';
  let savedAdminName = '';
  await page.route('**/api/admin/students/st1/parent', route => { linked = route.request().postDataJSON().parentId; return route.fulfill({ json: { data: { id: 'st1', parentId: linked } } }); });
  await page.route('**/api/account/profile', route => { savedAdminName = route.request().postDataJSON().name; return route.fulfill({ json: { data: { name: savedAdminName } } }); });
  await page.goto('/admin');
  await page.getByRole('link', { name: /إنشاء دورة/ }).click();
  await expect(page).toHaveURL(/screen=course-builder/);
  await expect(page.locator('.admin-stitch')).toBeVisible();
  await page.goto('/admin?screen=scheduling&sessionId=s1');
  await expect(page.locator('#selected-session')).toContainText('حصة القراءة');
  await expect(page.locator('a[href*="legacy"]')).toHaveCount(0);
  await page.goto('/admin?screen=student-profile&id=st1');
  await page.getByRole('button', { name: 'إدارة ارتباط الأسرة' }).click();
  await page.getByRole('dialog', { name: 'ارتباط الطالب بولي الأمر' }).getByRole('combobox').selectOption('p1');
  await page.getByRole('button', { name: 'حفظ الارتباط' }).click();
  await expect.poll(() => linked).toBe('p1');
  await page.goto('/admin?screen=security');
  await page.getByRole('button', { name: 'إعدادات الحساب' }).click();
  await page.getByRole('dialog', { name: 'إعدادات حساب الإدارة' }).getByRole('textbox', { name: 'الاسم' }).fill('اسم جديد');
  await page.getByRole('button', { name: 'حفظ الاسم' }).click();
  await expect.poll(() => savedAdminName).toBe('اسم جديد');
});

test('teacher More, course content, and nested material routes use Stitch screens', async ({ page }) => {
  await role(page, 'TEACHER');
  await page.route('**/api/teacher/experience', route => route.fulfill({ json: { data: { sessions: [{ id: 's1', courseId: 'c1', title: 'حصة القراءة', status: 'SCHEDULED', course: { title: 'دورة القراءة' } }] } } }));
  await page.route('**/api/teacher/experience/courses/c1', route => route.fulfill({ json: { data: { course: { id: 'c1', title: 'دورة القراءة', content: [{ id: 'l1', title: 'الحروف', type: 'PDF', taught: true }], enrollments: [] }, sessions: [], progress: [] } } }));
  await page.route('**/api/teacher/batch-b/library*', route => route.fulfill({ json: { data: { session: { id: 's1', courseId: 'c1', title: 'حصة القراءة', materials: [], materialsVersion: 0 }, content: [] } } }));
  await page.route('**/api/writing/sessions/s1', route => route.fulfill({ json: { data: { session: { id: 's1', title: 'حصة القراءة', status: 'SCHEDULED', courseTitle: 'دورة القراءة' }, staff: true, tasks: [] } } }));
  await page.route('**/api/writing/library', route => route.fulfill({ json: { data: [] } }));
  await page.goto('/teacher/more');
  await page.getByRole('link', { name: /تقييمات تحديد المستوى/ }).click();
  await expect(page).toHaveURL(/\/teacher\/placement$/);
  await page.goto('/teacher/courses/c1');
  await page.locator('a[href="/teacher/library?courseId=c1"]').click();
  await expect(page).toHaveURL(/\/teacher\/library\?courseId=c1$/);
  await page.goto('/teacher/sessions/s1/materials');
  await expect(page.locator('.teacher-stitch')).toBeVisible();
  await expect(page.locator('#workspace-navigation')).toHaveCount(0);
  await page.goto('/teacher/sessions/s1/writing?embedded=1');
  await expect(page.locator('.teacher-stitch')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'نتدرّب على الكتابة' })).toBeVisible();
});

test('student course lessons and account control stay in Stitch student area', async ({ page }) => {
  await role(page, 'STUDENT');
  const content = { id: 'l1', title: 'الحروف', description: 'مادة معتمدة', order: 1, type: 'PDF', duration: 15, completed: false, unlocked: true, contentUrl: 'https://example.test/lesson.pdf', quiz: null };
  const overview = { student: { id: 'st1', level: 'beginner', totalPoints: 0, user: { name: 'زيد', avatarUrl: null } }, courses: [{ id: 'c1', title: 'دورة القراءة', description: '', teacherName: 'سارة', contents: [content], completed: 0, total: 1, next: content }], rewards: { lifetimeXp: 0, coins: 0, coursePoints: 0 }, notifications: [], unreadCount: 0, achievements: [], upcoming: [] };
  await page.route('**/api/student-experience/overview', route => route.fulfill({ json: { data: overview } }));
  await page.route('**/api/student-experience/courses/c1', route => route.fulfill({ json: { data: { ...overview.courses[0], student: overview.student, course: overview.courses[0] } } }));
  await page.route('**/api/student-experience/lessons/l1', route => route.fulfill({ json: { data: { ...content, courseId: 'c1' } } }));
  let completionRequested = false;
  await page.route('**/api/learning/lessons/l1', route => { completionRequested = route.request().method() === 'PATCH'; return route.fulfill({ json: { data: { completedAt: '2099-01-01T12:00:00Z' } } }); });
  await page.route('**/api/student-experience/lessons/l1/completion', route => route.fulfill({ json: { data: { courseId: 'c1', title: content.title, earned: { xp: 0, coins: 0, coursePoints: 0 } } } }));
  await page.route('**/api/student-experience/profile', route => route.fulfill({ json: { data: { student: { id: 'st1', name: 'زيد', level: 'beginner', avatarUrl: null }, preferences: { language: 'ar', theme: 'light', autoSpeak: false }, rewards: overview.rewards, achievementCount: 0, cosmetics: [], selections: {} } } }));
  await page.route('**/api/pets/current', route => route.fulfill({ json: { data: null } }));
  await page.route('**/api/parent/delegation-status', route => route.fulfill({ json: { data: { active: false } } }));
  let savedStudentName = '';
  await page.route('**/api/account/profile', route => { savedStudentName = route.request().postDataJSON().name; return route.fulfill({ json: { data: { name: savedStudentName } } }); });
  await page.goto('/student/courses/c1');
  await page.locator('a[href="/student/lessons/l1"]').first().click();
  await expect(page).toHaveURL(/\/student\/lessons\/l1$/);
  await expect(page.getByRole('link', { name: 'فتح مواد الدرس' })).toBeVisible();
  await page.getByRole('button', { name: 'إكمال الدرس' }).click();
  await expect.poll(() => completionRequested).toBe(true);
  await page.goto('/student/profile');
  await page.getByRole('button', { name: 'إعدادات الحساب' }).click();
  await expect(page.getByRole('dialog', { name: 'إعدادات الحساب' })).toBeVisible();
  await page.getByRole('dialog', { name: 'إعدادات الحساب' }).getByRole('textbox', { name: 'الاسم' }).fill('زيد الجديد');
  await page.getByRole('button', { name: 'حفظ الاسم' }).click();
  await expect.poll(() => savedStudentName).toBe('زيد الجديد');
});

test('parent dashboard lesson details and monitoring stay in Stitch parent area', async ({ page }) => {
  await role(page, 'PARENT');
  const child = { id: 'st1', name: 'زيد', avatarUrl: null, age: 8, level: 'beginner', totalPoints: 0, coins: 0, coursePoints: 0, lessonsCompleted: 0, totalLessons: 1, materialProgress: [], recentSessions: [], courses: [{ id: 'c1', title: 'دورة القراءة', teacherName: 'سارة', teacherAvatarUrl: null, upcomingSessions: [{ id: 's1', title: 'حصة القراءة', scheduledAt: '2099-01-01T12:00:00Z', status: 'SCHEDULED' }] }], reports: [], homework: [], pet: null, achievements: [] };
  await page.route('**/api/parent/overview', route => route.fulfill({ json: { data: { children: [child] } } }));
  await page.route('**/api/parent/family-calendar', route => route.fulfill({ json: { data: { children: [{ id: 'st1', name: 'زيد' }], courses: [{ id: 'c1', title: 'دورة القراءة' }], events: [{ id: 's1', sessionId: 's1', studentId: 'st1', studentName: 'زيد', courseId: 'c1', courseTitle: 'دورة القراءة', teacherName: 'سارة', format: 'GROUP', title: 'حصة القراءة', scheduledAt: '2099-01-01T12:00:00Z', durationMinutes: 45, status: 'SCHEDULED', makeupForId: null }] } } }));
  for (const path of ['subscriptions', 'schedule-requests', 'payments', 'notifications']) await page.route(`**/api/parent/${path}`, route => route.fulfill({ json: { data: [] } }));
  await page.goto('/parent');
  await page.locator('a[href="/parent/calendar?sessionId=s1"]').click();
  await expect(page).toHaveURL(/\/parent\/calendar\?sessionId=s1$/);
  await expect(page.getByRole('region', { name: 'تفاصيل الحصة المحددة' })).toContainText('حصة القراءة');
  await expect(page.locator('#workspace-navigation')).toHaveCount(0);
});

test('cross-role navigation returns each user to the authorized Stitch home', async ({ browser }) => {
  for (const [value, foreign, home] of [
    ['ADMIN', '/teacher/more', '/admin'],
    ['TEACHER', '/student/profile', '/teacher'],
    ['STUDENT', '/parent/children', '/student'],
    ['PARENT', '/admin', '/parent'],
  ] as const) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await role(page, value);
    await page.goto(foreign);
    await expect(page).toHaveURL(new RegExp(`${home}$`));
    await context.close();
  }
});
