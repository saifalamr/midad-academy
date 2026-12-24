import { notFound } from 'next/navigation';
import InfoContent, { type Info } from './InfoContent';
const pages: Record<string, Info> = {
  about: {
    title: 'About Midad Academy',
    description:
      'A place for children to practise Arabic with a teacher and for families to follow learning progress.',
    sections: [
      [
        'Live learning',
        'Scheduled video lessons bring teachers and enrolled students together. Shared materials and a collaborative whiteboard support practice.',
      ],
      [
        'Connected families',
        'The academy creates child accounts and links them to their parent. Parents can see attendance and learning activity.',
      ],
    ],
  },
  curriculum: {
    title: 'Learning at Midad',
    description: 'Choose a course that matches your child’s age group and learning needs.',
    sections: [
      [
        'Read, write and speak',
        'The academy prepares the curriculum and assigns the course teacher. Check the course month, description and age group before contacting the academy.',
      ],
      [
        'Practice and feedback',
        'Courses can include videos, PDFs, multiple-choice quizzes and written answers reviewed by the teacher.',
      ],
    ],
  },
  teachers: {
    title: 'Meet your course teacher',
    description: 'Each available course displays its teacher’s name.',
    sections: [
      [
        'Find a teacher',
        'Browse the course catalogue, read the description and choose the course that fits your learning needs.',
      ],
      [
        'Joining as a teacher',
        'The academy creates teacher accounts and assigns monthly courses to them.',
      ],
    ],
  },
  help: {
    title: 'Help centre',
    description: 'Getting started with your Midad account.',
    sections: [
      [
        'Students',
        'Use the username and password provided by the academy. Your assigned courses appear on your dashboard. Join when your teacher starts the session.',
      ],
      [
        'Parents',
        'Register with your email, WhatsApp number and password. Contact the academy to choose a course. The academy creates and links your child’s account.',
      ],
      [
        'Teachers',
        'The academy assigns your courses, curriculum and session times. View materials and start scheduled classes from your dashboard. End class closes the room for everyone.',
      ],
      [
        'Account access',
        'Use Forgot password on the login page. If you cannot receive the reset email, contact the academy.',
      ],
    ],
  },
  contact: {
    title: 'Contact the academy',
    description: 'Ask the academy team about enrollment, teaching or account support.',
    sections: [
      [
        'Course questions',
        'Include the course title and your account email when contacting the academy. Do not share your password or payment card details.',
      ],
    ],
  },
  terms: {
    title: 'Using Midad Academy',
    description: 'Platform usage information for students, parents and teachers.',
    sections: [
      [
        'Accounts',
        'Keep your login details private. Parents should supervise children’s use of the platform. Teacher and child accounts are created by the academy.',
      ],
      [
        'Enrollment',
        'Courses run in monthly groups. Parents contact the academy, which completes enrollment. Ask the academy about payment, cancellation and refund conditions; there is no automatic recurring billing in the platform.',
      ],
      [
        'Classroom conduct',
        'Respect other participants and your teacher. Share only materials you are permitted to use. Teachers control classroom access and drawing permissions.',
      ],
    ],
  },
  privacy: {
    title: 'Your information at Midad',
    description: 'How the platform uses account and learning information.',
    sections: [
      [
        'Account and learning data',
        'The platform stores your name, email, account role, encrypted password hash, enrollments, quiz answers, grades and recorded attendance. This supports account access and learning reports.',
      ],
      [
        'Parent access',
        'A linked parent can see a child’s progress. The academy manages the link between each child and their parent.',
      ],
      [
        'Service providers',
        'Live classrooms use LiveKit, uploaded materials use Cloudinary, and card payments use Stripe. The platform does not store your full payment card number.',
      ],
      [
        'Help with your data',
        'Contact the academy team to ask about your information, corrections or account removal. Do not include passwords in support requests.',
      ],
    ],
  },
};
const arabic: typeof pages = {
  about: {
    title: 'عن مداد',
    description: 'مساحة يتدرّب فيها الأطفال على العربية مع معلّم ويتابع فيها الأهل تقدّمهم.',
    sections: [
      [
        'التعلّم المباشر',
        'يجتمع المعلّم والطلاب المسجّلون في حصص فيديو مجدولة، ويتدرّبون باستخدام المواد المشتركة والسبورة التفاعلية.',
      ],
      [
        'متابعة الأسرة',
        'تنشئ الأكاديمية حسابات الأطفال وتربطها بحساب ولي الأمر ليتمكن من متابعة الحضور والنشاط التعليمي.',
      ],
    ],
  },
  curriculum: {
    title: 'التعلّم في مداد',
    description: 'اختر دورة تناسب عمر طفلك واحتياجاته التعليمية.',
    sections: [
      [
        'القراءة والكتابة والمحادثة',
        'تُعدّ الأكاديمية المنهج وتعيّن معلّم الدورة. راجع شهر الدورة ووصفها والفئة العمرية قبل التواصل مع الأكاديمية.',
      ],
      [
        'التدريب والملاحظات',
        'قد تشمل الدورات مقاطع فيديو وملفات PDF واختبارات اختيار من متعدد وإجابات كتابية يراجعها المعلّم.',
      ],
    ],
  },
  teachers: {
    title: 'المعلّمون',
    description: 'تجد اسم المعلّم في كل دورة متاحة.',
    sections: [
      ['البحث عن معلّم', 'تصفّح الدورات واقرأ وصفها واختر ما يناسب احتياجاتك التعليمية.'],
      ['الانضمام كمعلّم', 'تنشئ الأكاديمية حسابات المعلّمين وتسند إليهم الدورات الشهرية.'],
    ],
  },
  help: {
    title: 'المساعدة',
    description: 'البدء باستخدام حسابك في مداد.',
    sections: [
      [
        'الطلاب',
        'استخدم اسم المستخدم وكلمة المرور اللذين زوّدتك بهما الأكاديمية. تظهر دوراتك في لوحة التحكم. انضم عند بدء المعلّم للحصة.',
      ],
      [
        'أولياء الأمور',
        'سجّل بالبريد الإلكتروني ورقم واتساب وكلمة المرور. تواصل مع الأكاديمية لاختيار دورة وإنشاء حساب طفلك وربطه بحسابك.',
      ],
      [
        'المعلّمون',
        'تحدّد الأكاديمية دوراتك ومنهجك ومواعيد حصصك. اعرض المواد وابدأ الحصص المجدولة من لوحة التحكم. إنهاء الحصة يغلق الغرفة للجميع.',
      ],
      [
        'الدخول إلى الحساب',
        'اختر «نسيت كلمة المرور» في صفحة الدخول. تواصل مع الأكاديمية إذا لم تصلك رسالة الاستعادة.',
      ],
    ],
  },
  contact: {
    title: 'تواصل معنا',
    description: 'اسأل فريق الأكاديمية عن التسجيل أو التدريس أو الدعم الفني لحسابك.',
    sections: [
      [
        'الاستفسار عن دورة',
        'اذكر عنوان الدورة والبريد الإلكتروني لحسابك عند التواصل مع الأكاديمية. لا تشارك كلمة المرور أو بيانات بطاقة الدفع.',
      ],
    ],
  },
  terms: {
    title: 'شروط استخدام أكاديمية مداد',
    description: 'معلومات استخدام المنصة للطلاب وأولياء الأمور والمعلّمين.',
    sections: [
      [
        'الحسابات',
        'حافظ على سرية بيانات الدخول. ينبغي لأولياء الأمور الإشراف على استخدام الأطفال للمنصة. تنشئ الأكاديمية حسابات المعلّمين والأطفال.',
      ],
      [
        'التسجيل',
        'تُعقد الدورات في مجموعات شهرية. يتواصل أولياء الأمور مع الأكاديمية لإتمام التسجيل. اسأل الأكاديمية عن شروط الدفع والإلغاء والاسترداد. لا توجد فواتير دورية تلقائية في المنصة.',
      ],
      [
        'السلوك في الفصل',
        'احترم المعلّم والمشاركين الآخرين وشارك فقط المواد المسموح لك باستخدامها. يتحكم المعلّمون في دخول الفصل وصلاحيات الرسم.',
      ],
    ],
  },
  privacy: {
    title: 'معلوماتك في مداد',
    description: 'كيف تستخدم المنصة معلومات الحساب والتعلّم.',
    sections: [
      [
        'بيانات الحساب والتعلّم',
        'تخزّن المنصة اسمك وبريدك الإلكتروني ودورك وبصمة كلمة المرور المشفّرة وتسجيلاتك وإجابات الاختبارات والدرجات والحضور، لتوفير الدخول إلى الحساب وتقارير التعلّم.',
      ],
      [
        'وصول ولي الأمر',
        'يمكن لولي الأمر المرتبط بالطفل متابعة تقدّمه. تدير الأكاديمية الربط بين الطفل وولي أمره.',
      ],
      [
        'مقدّمو الخدمات',
        'تستخدم الفصول المباشرة LiveKit والمواد المرفوعة Cloudinary وعمليات الدفع بالبطاقة Stripe. لا تخزّن المنصة رقم بطاقتك الكامل.',
      ],
      [
        'المساعدة بشأن بياناتك',
        'تواصل مع فريق الأكاديمية للاستفسار عن معلوماتك أو تصحيحها أو حذف الحساب. لا تُدرج كلمات المرور في طلبات الدعم.',
      ],
    ],
  },
};
export function generateStaticParams() {
  return Object.keys(pages).map((info) => ({ info }));
}
export default async function InfoPage({ params }: { params: Promise<{ info: string }> }) {
  const { info } = await params;
  if (!Object.hasOwn(pages, info)) notFound();
  return <InfoContent en={pages[info]} ar={arabic[info]} />;
}
