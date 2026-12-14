import React from 'react';
const labels: Record<string, string> = {
  'بوابة المعلم': 'Teacher Portal',
  الرئيسية: 'Home',
  الجدول: 'Calendar',
  الطلاب: 'Students',
  'المحتوى التعليمي': 'Learning content',
  المحتوى: 'Content',
  المزيد: 'More',
  'رسائل أولياء الأمور': 'Parent messages',
  'تنقل المعلم': 'Teacher navigation',
  'تنقل الجوال للمعلم': 'Teacher mobile navigation',
  'تقويم التدريس': 'Teaching calendar',
  'الحصص الفردية والجماعية، تقييمات تحديد المستوى، وإدارة أوقات التفرغ.':
    'Individual and group lessons, placement assessments, and availability.',
  يومي: 'Daily',
  أسبوعي: 'Weekly',
  شهري: 'Monthly',
  'إدارة التفرغ': 'Manage availability',
  'اقتراح وقت تفرغ لحصة فردية': 'Propose an individual lesson slot',
  'يصبح الموعد متاحاً بعد موافقة الإدارة.':
    'The slot becomes available after administrator approval.',
  الدورة: 'Course',
  'اختر الدورة': 'Select a course',
  الموعد: 'Date and time',
  'المدة بالدقائق': 'Duration in minutes',
  'إرسال المقترح': 'Submit proposal',
  'جارٍ الإرسال…': 'Submitting…',
  'بانتظار الموافقة': 'Pending approval',
  'تحديد مستوى': 'Placement',
  مكتملة: 'Completed',
  ملغاة: 'Canceled',
  قادمة: 'Upcoming',
  'لا توجد مواعيد في الفترة المحددة.': 'No appointments in this period.',
  'دوراتي التدريسية': 'My teaching courses',
  'الدورات المسندة إليك، نسب إنجاز المنهج، والطلاب المسجلون.':
    'Assigned courses, curriculum progress, and enrolled students.',
  'دورة فردية': 'Individual course',
  مجموعة: 'Group',
  'تقدم المنهج': 'Curriculum progress',
  'فتح مساحة الدورة': 'Open course workspace',
  'تحضير الحصة': 'Prepare lesson',
  'هيكل المنهج والوحدات': 'Curriculum and units',
  'عرض المحتوى': 'View content',
  'المواد التعليمية والواجبات المسندة': 'Assigned materials and homework',
  دوراتي: 'My courses',
  'منهج الأكاديمية المعتمد': 'Approved academy curriculum',
  'لم تضف الإدارة محتوى لهذه الدورة بعد.': 'No approved content has been added yet.',
  'لا توجد مواد أو واجبات مسندة.': 'No assigned materials or homework.',
  'الطلاب المسجلون': 'Enrolled students',
  'دليل الطلاب': 'Student directory',
  'البحث والتصفية حسب الدورة أو المستوى، ومتابعة التقييمات المعلقة.':
    'Search by student or course, filter levels, and follow pending evaluations.',
  'ابحث باسم الطالب...': 'Search student or course...',
  'كل المستويات': 'All levels',
  'عرض الملف التعليمي': 'View student profile',
  'لا يوجد طلاب مطابقون.': 'No matching students.',
  'لا توجد حصص مكتملة': 'No completed lessons',
  'التقارير محدّثة': 'Reports up to date',
  'الملف التعليمي': 'Student profile',
  'توصية الترقية': 'Level recommendation',
  'تقييم المهارات اللغوية': 'Language skills assessment',
  'التقييمات السابقة': 'Previous evaluations',
  'ملاحظات المعلم وتوصية المستوى': 'Teacher notes and level recommendation',
  'اكتب ملاحظة تعليمية للطالب': 'Write an educational note',
  'حفظ الملاحظة': 'Save note',
  'عرض التقارير': 'View reports',
  'الملاحظات السابقة': 'Previous notes',
  'لا توجد تقييمات مهارات منشورة.': 'No published skill assessments.',
  'لا توجد تقارير منشورة بعد.': 'No published reports yet.',
  'جدول التدريس اليوم': 'Today’s teaching schedule',
  'عرض الجدول الكامل': 'View full calendar',
  'إجمالي الطلاب': 'Total students',
  'واجبات بانتظار التصحيح': 'Homework awaiting review',
  'تقييمات طلاب معلقة': 'Pending student evaluations',
  'تقييمات تحديد مستوى': 'Placement assessments',
  'تقارير حصص': 'Lesson reports',
  'تقييمات مسندة': 'Assigned assessments',
  'لا توجد حصة قادمة': 'No upcoming lesson',
  'بدء الفصل الدراسي': 'Start classroom',
  'تحضير الدرس': 'Prepare lesson',
  'لا توجد حصص اليوم.': 'No lessons today.',
  'لا توجد رسائل بعد.': 'No messages yet.',
  'إجراءات سريعة': 'Quick actions',
  'تصحيح الواجبات المعلقة': 'Review pending homework',
  'مراجعة تحديد المستوى': 'Review placement',
  'مراجعة النتائج': 'Review results',
  'عرض التحضير': 'View preparation',
  'جارٍ البدء…': 'Starting…',
  'جارٍ تحميل البيانات…': 'Loading data…',
  'العودة': 'Back',
  'حفظ التحضير': 'Save preparation',
  'المواد التعليمية المختارة': 'Selected learning materials',
  '+ إضافة من المكتبة': '+ Add from library',
  'ألعاب تعليمية للحصة': 'Lesson games',
  'اختيار لعبة': 'Choose game',
  'الواجب المقترح بعد الحصة': 'Homework after the lesson',
  'تجهيز وإسناد الواجب': 'Prepare and assign homework',
  'مكتبة المحتوى التعليمي': 'Learning content library',
  'مواد معتمدة من إدارة الأكاديمية: حروف، مفردات، قراءة، صوتيات، وأوراق عمل.': 'Academy approved letters, vocabulary, reading, audio, and worksheets.',
  'الكل': 'All',
  'الحروف والمفردات': 'Letters and vocabulary',
  'القراءة': 'Reading',
  'الصوتيات': 'Audio',
  'أوراق عمل': 'Worksheets',
  'معاينة': 'Preview',
  'استماع': 'Listen',
  'إضافة للدرس': 'Add to lesson',
  'مضافة للدرس': 'Added to lesson',
  'مكتبة الألعاب التعليمية': 'Educational game library',
  'اختر من الألعاب المعتمدة من الأكاديمية لتشغيلها في الفصل أو إسنادها كواجب منزلي.': 'Select academy approved games for classroom play or homework.',
  'إضافة للحصة': 'Add to lesson',
  'إسناد كواجب': 'Assign as homework',
  'إسناد اللعبة': 'Assign game',
  'إسناد إلى': 'Assign to',
  'جميع طلاب الحصة': 'All lesson students',
  'تأكيد الإسناد': 'Confirm assignment',
  'إلغاء': 'Cancel',
  'إدارة الواجبات': 'Homework management',
  'متابعة التسليمات، تصحيح الأنشطة، ونشر النتائج للطلاب وأولياء الأمور.': 'Track submissions, grade activities, and publish results to students and parents.',
  'إنشاء واجب جديد': 'Create homework',
  'بانتظار التصحيح': 'Awaiting grading',
  'مسندة': 'Assigned',
  'مسودة': 'Draft',
  'منشورة النتائج': 'Published results',
  'تصحيح الواجب': 'Grade homework',
  'عرض الواجب': 'View homework',
  'عنوان الواجب': 'Homework title',
  'تعليمات الواجب للطفل': 'Instructions for the child',
  'تاريخ الاستحقاق': 'Due date',
  'مكوّنات الواجب والأنشطة': 'Homework activities',
  'حفظ كمسودة': 'Save draft',
  'نشر وإسناد الواجب': 'Publish and assign',
  'إغلاق': 'Close',
  'الدرجة النهائية والملاحظات': 'Final score and feedback',
  'الدرجة المعتمدة': 'Approved score',
  'ملاحظة المعلم للطالب وولي الأمر': 'Feedback for student and parent',
  'نشر النتيجة': 'Publish result',
  'تعديل الأسئلة': 'Edit question grades',
  'إخفاء': 'Hide',
  'إجابة صحيحة': 'Correct answer',
  'يحتاج مراجعة': 'Needs review',
  'لا توجد مواد معتمدة في هذا القسم.': 'No approved materials in this category.',
  'لا توجد ألعاب منشورة ومعتمدة لهذه الدورة بعد.': 'No approved published games for this course yet.',
  'لا توجد واجبات في هذا القسم.': 'No homework in this section.',
  'لم تُضف مواد للحصة بعد.': 'No lesson materials selected yet.',
  'لم تُسند ألعاب لهذه الحصة.': 'No games assigned to this lesson.',
  'لم يجهز واجب لهذه الحصة بعد.': 'No homework prepared for this lesson yet.',
  'عرض تفاعلي': 'Interactive display',
  'ملف صوتي': 'Audio file',
  'ورقة عمل': 'Worksheet',
  'نشاط الفصل': 'Classroom activity',
  'واجب منزلي': 'Homework',
  'نوع السؤال': 'Question type',
  'نص السؤال': 'Question text',
  'الدرجة': 'Score',
  'الخيارات — كل خيار بسطر': 'Choices — one per line',
  'الإجابة الصحيحة': 'Correct answer',
  'الترتيب الصحيح — كل كلمة بسطر': 'Correct order — one word per line',
  'الأزواج الصحيحة — كل زوج بسطر، مثل: أ = أسد': 'Correct pairs — one pair per line, such as A = Apple',
  'الحد الأقصى للتسجيل بالثواني': 'Maximum recording seconds',
  '+ تمرين خط يدوي': '+ Handwriting activity',
  '+ لعبة تعليمية': '+ Educational game',
  'حذف': 'Remove',
  'اختر': 'Choose',
  'صحيح': 'True',
  'خطأ': 'False',
  'صحيح أو خطأ': 'True or false',
  'اختيار من متعدد': 'Multiple choice',
  'مطابقة كلمات': 'Word matching',
  'ترتيب جمل': 'Sentence ordering',
  'نشاط صوتي': 'Audio activity',
  'معاينة الواجب': 'Homework preview',
  'اختر الحصة': 'Select a lesson',
  'اختر حصة مسندة إليك لإعداد المواد والأنشطة المعتمدة.': 'Select an assigned lesson to prepare approved materials and activities.',
  'لا توجد حصص قادمة لإعدادها.': 'No upcoming lessons to prepare.',
  'الأسئلة المقيمة:': 'Graded questions:',


};
function translate(text: string) {
  const value = text.trim();
  if (!value) return text;
  const direct = labels[value];
  if (direct) return text.replace(value, direct);
  return text
    .replace('الحصة القادمة:', 'Next lesson:').replace('الحصة القادمة •', 'Next lesson •').replace('تحضير الدرس:', 'Lesson preparation:').replace('تصحيح واجب:', 'Grade homework:').replace('إجابة الطالب:', 'Student answer:').replace('الصحيح:', 'Correct:').replace('صعوبة:', 'Difficulty:').replace('السؤال ', 'Question ')
    .replace('مرحباً،', 'Welcome,')
    .replace('تبدأ خلال', 'Starts in')
    .replace('دقيقة', 'minutes')
    .replace('اليوم', 'Today')
    .replace('مساءً', 'PM')
    .replace('صباحاً', 'AM')
    .replace('طلاب', 'students')
    .replace('طالباً', 'students')
    .replace('واجبات', 'assignments')
    .replace('تقارير', 'reports')
    .replace('حضور', 'Attendance')
    .replace('تمارين خط يدوي', 'handwriting exercises')
    .replace('في ', 'in ')
    .replace('دورات نشطة', 'active courses')
    .replace('المستوى ', 'Level ')
    .replace('الدرس ', 'Lesson ')
    .replace('قادم', 'upcoming')
    .replace('تم تدريسه', 'taught');
}
export function localizeTeacher(node: React.ReactNode, english: boolean): React.ReactNode {
  if (!english) return node;
  if (typeof node === 'string') return translate(node);
  if (Array.isArray(node)) return React.Children.toArray(node).map((child) => localizeTeacher(child, english));
  if (!React.isValidElement<Record<string, unknown>>(node)) return node;
  const props: Record<string, unknown> = {};
  if (node.props.dir === 'rtl') {
    props.dir = 'ltr';
    props.lang = 'en';
  }
  for (const key of ['placeholder', 'aria-label', 'title'] as const)
    if (typeof node.props[key] === 'string') props[key] = translate(node.props[key]);
  if (node.props.children !== undefined)
    props.children = localizeTeacher(node.props.children as React.ReactNode, english);
  return React.cloneElement(node, props);
}
