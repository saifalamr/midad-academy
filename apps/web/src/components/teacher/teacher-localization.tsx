import React from 'react';
const labels: Record<string, string> = {
  'التدريس والمحتوى': 'Teaching and content',
  'التقييم والمتابعة': 'Assessment and progress',
  'التواصل والحساب': 'Communication and account',
  'ولي الأمر:': 'Parent:',
  'أمس': 'Yesterday',
  'قبل يومين': 'Two days ago',
  'الآن': 'Now',
  'فتح صندوق الرسائل': 'Open messages',
  'تقارير الحصص': 'Lesson reports',
  'ملاحظات المعلمة وتوصية المستوى': 'Teacher notes and level recommendation',
  'ترقية المستوى': 'Advance level',
  'لم يوجد هذا التسليم ضمن حصصك.': 'This submission is not in your lessons.',
  'مسودة تقرير تقدم جديد': 'New progress report draft',
  'اختر الطالب والدورة': 'Choose student and course',
  'حفظ المسودة': 'Save draft',
  'جارٍ التحميل…': 'Loading…',
  'عنوان التقرير': 'Report title',
  'إرفاق ملف': 'Attach file',
  'تحديد كمقروء': 'Mark as read',
  'إعداد المصادقة مطلوب عند تسجيل الدخول': 'Set up authentication at your next sign-in',
  'نُشر التقرير لولي الأمر.': 'The report was published for the parent.',
  'حُفظت المسودة.': 'Draft saved.',
  'حُفظت المسودة': 'Draft saved',
  'لا توجد دورات مسندة إليك.': 'No courses assigned to you.',
  'أُرسل الوقت المقترح للموافقة الإدارية.': 'The proposed time was sent for approval.',
  'حُفظت الملاحظة.': 'Note saved.',
  'أضيفت المادة إلى الدرس': 'Material added to the lesson',
  'أُسندت اللعبة كواجب': 'Game assigned as homework',
  'أُسندت اللعبة للحصة': 'Game assigned to the lesson',
  'نُشر الواجب وأُسند للطلاب': 'Homework published and assigned to students',
  'نُشرت النتيجة للطالب وولي الأمر': 'The result was published for the student and parent',
  'حُفظ التصحيح كمسودة': 'Grading saved as a draft',
  'نُشر تقييم الخط للطالب وولي أمره.': 'Handwriting assessment published for the student and parent.',
  'نُشرت النتيجة للطالب وولي الأمر.': 'The result was published for the student and parent.',
  'حُفظت توصية التدريب في ملف الطالب.': 'Practice recommendation saved in the student profile.',
  'اعتمد المستوى الجديد وأُبلغ الطالب.': 'The new level was approved and the student notified.',
  'حُفظت المراجعة مع الاحتفاظ بسجل دخول الفصل.': 'Review saved; the classroom entry record was retained.',
  'لم يؤكد الحضور': 'Attendance not confirmed',
  'تقارير تقدم الطلاب': 'Student progress reports',
  'تقارير مبنية على السجلات التعليمية المنشورة والمتحققة.': 'Reports based on published, verified learning records.',
  'إنشاء تقرير جديد': 'Create a new report',
  'بيانات متحققة': 'Verified data',
  'المهارات': 'Skills',
  'الحضور': 'Attendance',
  'الواجبات المصححة': 'Graded homework',
  'معاينة التقرير': 'Preview report',
  'التواصل مع أولياء الأمور': 'Parent communication',
  'محادثات منظمة ومرتبطة بملف كل طالب لمتابعة التقدم والواجبات.': 'Student-linked conversations about progress and homework.',
  'تواصل مُشرف من إدارة الأكاديمية — جميع الرسائل والمرفقات محفوظة في سجل الطالب.': 'Academy-supervised communication. Messages and attachments are recorded.',
  'محادثات الطلاب': 'Student conversations',
  'ابحث باسم الطالب أو ولي الأمر...': 'Search for student or parent...',
  'ملف الطالب': 'Student profile',
  'اختر محادثة.': 'Choose a conversation.',
  'ردود سريعة:': 'Quick replies:',
  'تم استلام الواجب وتقييمه': 'Homework received and graded',
  'تذكير بموعد الحصة القادمة': 'Upcoming lesson reminder',
  'إرفاق تقرير التقدم': 'Attach progress report',
  'إرسال': 'Send',
  'إشعارات المعلم': 'Teacher notifications',
  'تحديد الكل كمقروء': 'Mark all as read',
  'جديد': 'New',
  'حساب المعلم والأمان': 'Teacher account and security',
  'حساب المعلم': 'Teacher account',
  'البريد الأكاديمي': 'Academy email',
  'لغة لوحة التحكم': 'Dashboard language',
  'الأمان الإلزامي والجلسات النشطة': 'Mandatory security and sessions',
  'المصادقة الثنائية (2FA)': 'Two-factor authentication (2FA)',
  'مفعّلة': 'Enabled',
  'مطلوبة': 'Required',
  'الجلسات النشطة': 'Active sessions',
  'يمكنك إبطال جميع الجلسات المسجلة.': 'You can revoke all other signed-in sessions.',
  'إنهاء الجلسات الأخرى': 'End other sessions',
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
  'لا توجد بيانات متاحة بعد.': 'No data available yet.',
  العودة: 'Back',
  'حفظ التحضير': 'Save preparation',
  'المواد التعليمية المختارة': 'Selected learning materials',
  '+ إضافة من المكتبة': '+ Add from library',
  'ألعاب تعليمية للحصة': 'Lesson games',
  'اختيار لعبة': 'Choose game',
  'الواجب المقترح بعد الحصة': 'Homework after the lesson',
  'تجهيز وإسناد الواجب': 'Prepare and assign homework',
  'مكتبة المحتوى التعليمي': 'Learning content library',
  'مواد معتمدة من إدارة الأكاديمية: حروف، مفردات، قراءة، صوتيات، وأوراق عمل.':
    'Academy approved letters, vocabulary, reading, audio, and worksheets.',
  الكل: 'All',
  'الحروف والمفردات': 'Letters and vocabulary',
  القراءة: 'Reading',
  الصوتيات: 'Audio',
  'أوراق عمل': 'Worksheets',
  معاينة: 'Preview',
  استماع: 'Listen',
  'إضافة للدرس': 'Add to lesson',
  'مضافة للدرس': 'Added to lesson',
  'مكتبة الألعاب التعليمية': 'Educational game library',
  'اختر من الألعاب المعتمدة من الأكاديمية لتشغيلها في الفصل أو إسنادها كواجب منزلي.':
    'Select academy approved games for classroom play or homework.',
  'إضافة للحصة': 'Add to lesson',
  'إسناد كواجب': 'Assign as homework',
  'إسناد اللعبة': 'Assign game',
  'إسناد إلى': 'Assign to',
  'جميع طلاب الحصة': 'All lesson students',
  'تأكيد الإسناد': 'Confirm assignment',
  إلغاء: 'Cancel',
  'إدارة الواجبات': 'Homework management',
  'متابعة التسليمات، تصحيح الأنشطة، ونشر النتائج للطلاب وأولياء الأمور.':
    'Track submissions, grade activities, and publish results to students and parents.',
  'إنشاء واجب جديد': 'Create homework',
  'بانتظار التصحيح': 'Awaiting grading',
  مسندة: 'Assigned',
  مسودة: 'Draft',
  'منشورة النتائج': 'Published results',
  'تصحيح الواجب': 'Grade homework',
  'عرض الواجب': 'View homework',
  'عنوان الواجب': 'Homework title',
  'تعليمات الواجب للطفل': 'Instructions for the child',
  'تاريخ الاستحقاق': 'Due date',
  'مكوّنات الواجب والأنشطة': 'Homework activities',
  'حفظ كمسودة': 'Save draft',
  'نشر وإسناد الواجب': 'Publish and assign',
  إغلاق: 'Close',
  'الدرجة النهائية والملاحظات': 'Final score and feedback',
  'الدرجة المعتمدة': 'Approved score',
  'ملاحظة المعلم للطالب وولي الأمر': 'Feedback for student and parent',
  'نشر النتيجة': 'Publish result',
  'تعديل الأسئلة': 'Edit question grades',
  إخفاء: 'Hide',
  'إجابة صحيحة': 'Correct answer',
  'يحتاج مراجعة': 'Needs review',
  'لا توجد مواد معتمدة في هذا القسم.': 'No approved materials in this category.',
  'لا توجد ألعاب منشورة ومعتمدة لهذه الدورة بعد.':
    'No approved published games for this course yet.',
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
  الدرجة: 'Score',
  'الخيارات — كل خيار بسطر': 'Choices — one per line',
  'الإجابة الصحيحة': 'Correct answer',
  'الترتيب الصحيح — كل كلمة بسطر': 'Correct order — one word per line',
  'الأزواج الصحيحة — كل زوج بسطر، مثل: أ = أسد':
    'Correct pairs — one pair per line, such as A = Apple',
  'الحد الأقصى للتسجيل بالثواني': 'Maximum recording seconds',
  '+ تمرين خط يدوي': '+ Handwriting activity',
  '+ لعبة تعليمية': '+ Educational game',
  حذف: 'Remove',
  اختر: 'Choose',
  صحيح: 'True',
  خطأ: 'False',
  'صحيح أو خطأ': 'True or false',
  'اختيار من متعدد': 'Multiple choice',
  'مطابقة كلمات': 'Word matching',
  'ترتيب جمل': 'Sentence ordering',
  'نشاط صوتي': 'Audio activity',
  'معاينة الواجب': 'Homework preview',
  'اختر الحصة': 'Select a lesson',
  'اختر حصة مسندة إليك لإعداد المواد والأنشطة المعتمدة.':
    'Select an assigned lesson to prepare approved materials and activities.',
  'لا توجد حصص قادمة لإعدادها.': 'No upcoming lessons to prepare.',
  'الأسئلة المقيمة:': 'Graded questions:',
  'تقييم الخط والكتابة': 'Handwriting assessment',
  'محاولات الطلاب من حصصك فقط.': 'Submissions from your lessons.',
  'تقييم الخط': 'Assess handwriting',
  'عرض التقييم': 'View assessment',
  'مؤشر آلي استرشادي': 'Automated guidance only',
  'مقارنة كتابة الطالب بالحرف المرجعي': 'Compare handwriting with the reference',
  'قلم تصحيح': 'Correction pen',
  'إضافة تعليق على اللوحة': 'Comment on the canvas',
  'الحرف المرجعي': 'Reference letters',
  'كتابة الطالب المرسلة': 'Submitted handwriting',
  'رسم الطالب': 'Student drawing',
  'القرار التعليمي النهائي': 'Final educational decision',
  'التقييم الآلي استرشادي فقط؛ المعلمة تعتمد النتيجة النهائية.':
    'Automated guidance is advisory; the teacher makes the final decision.',
  'ملاحظات الخط والنقاط': 'Handwriting feedback',
  'اعتماد الخط ونشر النتيجة': 'Approve and publish result',
  'طلب محاولة أخرى من الطالب': 'Request another attempt',
  'تقييمات تحديد المستوى': 'Placement assessments',
  'جلسات التقييم المجانية المجدولة مع مراجعة نتائج الاختبار التفاعلي المبدئي.':
    'Scheduled free assessments and review of initial interactive results.',
  'بانتظار التقييم': 'Awaiting assessment',
  'الاختبار: غير مصحح': 'Test: not graded',
  'راجع مهارات القراءة والنطق مع الطالب في الموعد المحدد.':
    'Review reading and pronunciation with the student at the scheduled time.',
  'بدء التقييم': 'Start assessment',
  'عرض التقرير': 'View report',
  'جدول التقييمات': 'Assessment schedule',
  'قائمة تقييم المهارات الأربع': 'Four skill assessment checklist',
  'لم تنشر الإدارة معايير التقييم بعد.': 'An administrator has not published assessment criteria.',
  'اختر التقييم': 'Select a rating',
  'ملاحظات المعلمة لولي الأمر': 'Teacher notes for the parent',
  'إجابات الاختبار المبدئي': 'Initial test answers',
  'المستوى التعليمي الموصى به': 'Recommended educational level',
  'التوصية المعتمدة': 'Approved recommendation',
  'اختر المستوى': 'Select a level',
  'اعتماد وإرسال النتيجة لولي الأمر': 'Approve and send result to parent',
  'ترقية مستوى الطالب': 'Student level advancement',
  'المستوى الحالي': 'Current level',
  'معيار الترقية المعتمد': 'Approved advancement criteria',
  'الدروس المكتملة': 'Completed lessons',
  'المهارات المتقنة': 'Mastered skills',
  'المستوى المقترح': 'Proposed level',
  'توصية المعلمة': 'Teacher recommendation',
  'التوصية بتدريب إضافي أولاً': 'Recommend more practice first',
  'لم تُعد الإدارة معيار ترقية لهذا المستوى والدورة بعد.':
    'An administrator has not configured advancement for this course and level.',
  'إدارة الحضور والغياب': 'Attendance management',
  'يُحتسب الحضور ومدة البقاء تلقائياً من الفصل الافتراضي مع إمكانية التعديل وإضافة ملاحظات.':
    'Attendance and time in class come from the virtual classroom; teachers can review and add notes.',
  حاضرة: 'Present',
  حاضر: 'Present',
  متأخر: 'Late',
  غائب: 'Absent',
  بعذر: 'Excused',
  ملاحظة: 'Note',
  حفظ: 'Save',
  'تقييم المعلمة وملاحظة ولي الأمر': 'Teacher evaluation and parent note',
  'الأنشطة المكتملة': 'Completed activities',
  'أداء الألعاب': 'Game performance',
  'المشاركة والتفاعل': 'Participation and engagement',
  'لا توجد أنشطة مسجلة': 'No activities recorded',
  'لا توجد نتائج': 'No results',
  'لم تقيّم بعد': 'Not assessed',
  'ملخص التقدم المرسل لولي الأمر': 'Progress summary for the parent',
  'تفاصيل التقييم': 'Evaluation details',
  الأداء: 'Performance',
  المشاركات: 'Participation',
  الواجب: 'Homework',
  'لم يقيّم': 'Not assessed',
  ممتاز: 'Excellent',
  جيد: 'Good',
  'يحتاج دعماً': 'Needs support',
  'لم يسند': 'Not assigned',
  مكتمل: 'Completed',
  جزئي: 'Partial',
  'غير مكتمل': 'Incomplete',
  'نشر التقرير لولي الأمر': 'Publish report for parent',
  'يُحفظ التقرير بعد اكتمال الحصة.': 'The report can be saved after the lesson is complete.',
};
function translate(text: string) {
  const value = text.trim();
  if (!value) return text;
  const direct = labels[value];
  if (direct) return text.replace(value, direct);
  return text
    .replace('ولي الأمر:', 'Parent:')
    .replace('غير مقروءة', 'unread')
    .replace('اكتب رسالة لولي أمر الطالب', 'Write a message to the parent of')
    .replace('الملف التعليمي:', 'Student profile:')
    .replace('الدرجة النهائية من مجموع درجات الأسئلة', 'Final grade from the question scores')
    .replace('تقييم الخط:', 'Handwriting assessment:')
    .replace('تقييم تحديد المستوى:', 'Placement assessment:')
    .replace('تقرير الحصة:', 'Lesson report:')
    .replace('اعتماد الترقية ل', 'Approve advancement to ')
    .replace('مدة الحضور التلقائية:', 'Verified attendance:')
    .replace('التوصية:', 'Recommendation:')
    .replace('قادم •', 'Upcoming •')
    .replace('مكتمل •', 'Completed •')
    .replace('حضر ', 'Attended ')
    .replace('الدروس المكتملة:', 'Completed lessons:')
    .replace('الحصة القادمة:', 'Next lesson:')
    .replace('الحصة القادمة •', 'Next lesson •')
    .replace('تحضير الدرس:', 'Lesson preparation:')
    .replace('تصحيح واجب:', 'Grade homework:')
    .replace('إجابة الطالب:', 'Student answer:')
    .replace('الصحيح:', 'Correct:')
    .replace('صعوبة:', 'Difficulty:')
    .replace('السؤال ', 'Question ')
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
  if (Array.isArray(node))
    return React.Children.toArray(node).map((child) => localizeTeacher(child, english));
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
