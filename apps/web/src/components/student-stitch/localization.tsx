'use client';
import React, { useEffect, useState } from 'react';

// The auth language choice carries into the student area. Course titles and
// descriptions remain authored content, so they are displayed in their source language.
const words: Record<string, string> = {
  'واحة الطالب': 'Student Oasis', 'الرئيسية': 'Home', 'رحلة التعلم': 'Learning Journey', 'رحلتي': 'My Journey',
  'مدينة الألعاب': 'Game City', 'الألعاب': 'Games', 'متجر المكافآت': 'Rewards Store', 'المتجر': 'Store',
  'ملفي': 'My Profile', 'الإشعارات': 'Notifications', 'دوراتي': 'My Courses', 'دوراتي التعليمية': 'My Courses',
  'خريطة رحلة التعلم': 'Learning Journey Map', 'خريطة رحلتي': 'My Journey Map',
  'تقدم دروسك': 'Lesson progress', 'استعرض دوراتي': 'Browse my courses', 'عرض الجدول': 'View schedule',
  'الحصة بدأت': 'Class is live', 'حصة قادمة': 'Upcoming class', 'لا توجد حصة قادمة': 'No upcoming class',
  'جدول الحصص': 'Class schedule', 'الفصل متاح الآن': 'Class is available', 'تابع موعد الحصة': 'Track class time',
  'انضم للفصل الآن': 'Join class now', 'مدينة الألعاب قريباً': 'Game City coming soon', 'قريباً': 'Coming soon',
  'استكشف قريباً': 'Explore soon', 'تابع رحلتك التعليمية': 'Continue your learning journey',
  'العب الآن': 'Play now', 'مغامرة صيد الحروف وقصر القصص بانتظارك!': 'Letter adventures and stories await!',
  'واجباتي': 'My homework', 'واجباتي اليوم': 'My homework today', 'استعرض واجباتك الحالية': 'View current homework',
  'ابدأ الواجب': 'Start homework', 'أحدث الإنجازات': 'Recent achievements', 'لا توجد أوسمة بعد': 'No badges yet',
  'رسالة من صديقك نور': 'A message from Noor', 'محطات رحلتك': 'Journey milestones',
  'مكتمل': 'Completed', 'الحالي': 'Current', 'مقفل': 'Locked', 'مراجعة': 'Review', 'ابدأ الآن': 'Start now',
  'ابدأ المحطة الحالية': 'Start current milestone',
  'جميع مساراتك المسجلة مع معلميك ومواعيد حصصك القادمة.': 'Your enrolled courses, teachers, and upcoming classes.',
  'جماعية': 'Group', 'فردية': 'Individual', 'دورة جماعية': 'Group course', 'حصة فردية': 'Individual class',
  'دورة تعليمية': 'Learning course', 'واصل التعلم': 'Continue learning', 'دخول مساحة الدورة': 'Open course workspace',
  'المواد التعليمية': 'Learning materials', 'لا توجد مواد منشورة حالياً.': 'No published materials yet.',
  'أنشطة تفاعلية': 'Interactive activities', 'افتح تدريب الكتابة': 'Open handwriting practice',
  'واجب الوحدة': 'Unit homework', 'حل الواجب الآن': 'Start homework now', 'متابعة الدرس الحالي': 'Continue current lesson',
  'مراجعة الدروس': 'Review lessons', 'ابدأ الدرس': 'Start lesson', 'قيد التعلم': 'In progress',
  'اعرض أنشطة الكتابة المرتبطة بواجباتك الحالية.': 'View writing activities in your current homework.',
  'اعرض الواجبات المنشورة لهذه الدورة.': 'View published homework for this course.',
  'لا توجد دروس متاحة بعد.': 'No lessons available yet.', 'لم تُنشر دروس لهذه الدورة بعد.': 'No lessons have been published yet.',
  'لا توجد دورات في هذا التصنيف.': 'No courses in this category.',
  'أهلاً يا': 'Hello,', '! مغامرة اليوم بانتظارك': '! Your adventure awaits today',
  'الدرس': 'Lesson', 'درس': 'lesson', 'درساً': 'lessons', 'دروس مكتملة': 'lessons completed',
  'تحدي اليوم': 'Today’s challenge', 'الكل (': 'All (', 'مع': 'With',
  'استعرض جدول حصصك': 'View your class schedule', 'ستظهر حصصك هنا عند جدولتها': 'Your scheduled classes will appear here',
  'استكشف دوراتك وابدأ رحلة التعلم.': 'Explore your courses and start your learning journey.',
  'أكمل دروسك لتتعرف على إنجازاتك.': 'Complete lessons to discover your achievements.',
  'ستظهر رحلتك بعد التسجيل في دورة.': 'Your journey appears after you enroll in a course.',
  'محطات': 'Milestones for',
  'الدروس المكتملة': 'Completed lessons', 'دروس الدورة': 'Course lessons',
  'الدرس الحالي': 'Current lesson', 'مكتملة': 'Completed', 'دروس': 'lessons', 'دقائق': 'minutes',
  '«واصل رحلتك يا': '“Keep learning,', '! الدروس الجديدة بانتظارك.»': '! New lessons await you.”',
  'جدولي والحصص المباشرة': 'My Schedule and Live Classes',
  'الأسبوع الحالي •': 'This week •',
  'بتوقيت الرياض (GMT+3)': 'Riyadh time (GMT+3)',
  الأحد: 'Sunday',
  الإثنين: 'Monday',
  الثلاثاء: 'Tuesday',
  الأربعاء: 'Wednesday',
  الخميس: 'Thursday',
  الجمعة: 'Friday',
  السبت: 'Saturday',
  'دخول الفصل المباشر': 'Join live classroom',
  'مراجعة الدرس والمواد': 'Review lesson and materials',
  'تُفتح قبل الموعد بـ 15 دقيقة': 'Opens 15 minutes before class',
  'لا توجد حصص مجدولة حالياً.': 'No classes scheduled yet.',
  'استمع إلى النطق': 'Listen to pronunciation',
  'واصل التعلم!': 'Keep learning!',
  'اختر إجابتك ثم انتقل إلى السؤال التالي.': 'Choose an answer, then continue.',
  السابق: 'Previous',
  'البطاقة التالية': 'Next card',
  'تسليم الإجابات': 'Submit answers',
  'جارٍ التسليم…': 'Submitting…',
  'لا توجد أسئلة منشورة لهذا الدرس.': 'No questions have been published for this lesson.',
  'مركز الواجبات': 'Homework Center',
  'واجبات الكتابة (': 'Writing homework (',
  'أكمل واجباتك وتابع ملاحظات معلمك.': 'Complete homework and read your teacher’s feedback.',
  'قيد الانتظار (': 'Pending (',
  'المكتملة (': 'Completed (',
  'واجبات تحتاج إتمامك': 'Homework to finish',
  'واجبات مكتملة وملاحظات المعلمة': 'Completed homework and teacher feedback',
  'ابدأ الواجب الآن': 'Start homework',
  'متابعة الواجب': 'Continue homework',
  'لا توجد واجبات بانتظارك حالياً.': 'No homework is waiting.',
  'لم تسلم واجبات بعد.': 'No homework submitted yet.',
  'بانتظار مراجعة المعلم': 'Awaiting teacher review',
  'عرض النتيجة': 'View result',
  'عرض التسليم': 'View submission',
  'تشغيل الصوت': 'Play audio',
  'رتّب الكلمات لتكوين جملة مفيدة:': 'Put the words in order to make a sentence:',
  'اضغط على الكلمات بالترتيب': 'Tap the words in order',
  'تخطي مؤقتاً': 'Skip for now',
  'السؤال التالي': 'Next question',
  'تسليم الواجب': 'Submit homework',
  'تم تسليم الواجب • بانتظار مراجعة المعلم': 'Homework submitted • awaiting teacher review',
  اختيار: 'Choice',
  'ترتيب الكلمات': 'Word order',
  توصيل: 'Matching',
  'تسجيل صوتي': 'Audio recording',
  'تدريب الكتابة والخط': 'Handwriting practice', 'العودة': 'Back', 'الحرف المرجعي': 'Reference letter',
  'اتبع المسارات التي راجعها معلمك ثم أرسل محاولتك.': 'Follow the teacher-reviewed paths, then submit your attempt.',
  'تتبّع الحرف المرجعي بإصبعك أو قلمك ثم أرسل محاولتك لمراجعة المعلم.': 'Trace the reference letter with your finger or pen, then submit it for teacher review.',
  'استمع لنطق الحرف': 'Hear the letter', 'تراجع': 'Undo', 'مسح اللوحة': 'Clear board',
  'يدعم اللمس والقلم الذكي والفأرة': 'Supports touch, stylus and mouse',
  'إعادة المحاولة': 'Try again', 'تحقق من التتبّع': 'Check tracing', 'إرسال كتابتي': 'Submit my writing',
  'شاهد طريقة الكتابة': 'Watch the writing guide',
  'تم تسليم كتابتي': 'Writing submitted', 'جارٍ الإرسال…': 'Submitting…',
  'تقدمي ومهاراتي': 'My Progress and Skills', 'المستوى': 'Level', 'الدروس': 'Lessons',
  'الكتابة': 'Writing', 'الاختبارات': 'Quizzes', 'المهارات': 'Skills',
  'مكتملة بنجاح': 'Successfully completed', 'محطاتي المنجزة': 'My milestones',
  'ستظهر محطاتك عند إكمال الدروس والمهارات.': 'Your milestones appear as you complete lessons and skills.',
  'أحدث وسام مفتوح': 'Latest badge unlocked', 'أوسمتك بانتظارك': 'Your badges await',
  'الإنجازات والأوسمة': 'Achievements and Badges',
  'ستظهر أوسمتك هنا بعد تحقيق شروطها المعتمدة.': 'Your badges appear here when you meet their approved conditions.',
  'مفتوح': 'Earned', 'لم يُفتح بعد': 'Not earned yet',
  'لا توجد أوسمة في هذا التصنيف بعد.': 'No badges in this filter yet.',
};
export function useStudentLanguage() {
  const [english, setEnglish] = useState(false);
  useEffect(() => { setEnglish(localStorage.getItem('midad-auth-language') === 'en'); }, []);
  return english;
}
export function localizeStudent(node: React.ReactNode, english: boolean): React.ReactNode {
  if (!english) return node;
  if (typeof node === 'string') {
    const trimmed = node.trim();
    if (!trimmed) return node;
    const translated = words[trimmed] || (trimmed.startsWith('الدرس ') ? trimmed.replace('الدرس ', 'Lesson ') : trimmed.startsWith('الكل (') ? trimmed.replace('الكل (', 'All (') : trimmed.startsWith('شاهد أوسمتي (') ? trimmed.replace('شاهد أوسمتي (', 'View my badges (') : trimmed.startsWith('واصل التعلم: ') ? trimmed.replace('واصل التعلم: ', 'Continue learning: ') : trimmed.startsWith('تابع ') ? trimmed.replace('تابع ', 'Continue ').replace(' من حيث توقفت، واكتشف درسك التالي.', ' where you left off and discover your next lesson.') : undefined);
    return translated ? node.replace(trimmed, translated) : node;
  }
  if (Array.isArray(node)) return node.map(child => localizeStudent(child, english));
  if (!React.isValidElement<{ children?: React.ReactNode; dir?: string; lang?: string }>(node)) return node;
  const props: { children?: React.ReactNode; dir?: string; lang?: string } = {};
  if (node.props.dir === 'rtl') { props.dir = 'ltr'; props.lang = 'en'; }
  if (node.props.children !== undefined) props.children = localizeStudent(node.props.children, english);
  return React.cloneElement(node, props);
}
