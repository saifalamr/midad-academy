// Translate recognized responses at render time so a language change never resubmits a request.
const messages: Record<string, string> = {
 'Coupon unavailable':'الكوبون غير متاح لهذا الطلب',
 'Refresh pricing':'حدّث السعر قبل المتابعة',
 'Order unavailable':'تعذر تعديل الطلب. حدّث الصفحة وتحقق من حالة الدفع.',
 'يجب تسوية الدفعة قبل اعتماد التجديد':'Reconcile the payment before approving the renewal.',
 'Payment requires review':'تحتاج الدفعة إلى مراجعة',
 'Approval required without payment':'يلزم اعتماد التسجيل دون دفع',
 'Renewal unavailable':'التجديد غير متاح',
 'Subscription expired':'انتهى الاشتراك',
  'Application is no longer payable': 'لم يعد الدفع متاحًا لهذا الطلب',
  'Application not found': 'الطلب غير موجود',
  'Checkout amount does not match application': 'مبلغ الدفع لا يطابق الطلب',
  'Checkout information is invalid': 'بيانات الدفع غير صالحة',
  'Checkout session does not belong to this parent': 'جلسة الدفع لا تخص ولي الأمر هذا',
  'No online payment is due': 'لا يوجد مبلغ مستحق للدفع الإلكتروني',
  'Online payment is not available for this application': 'الدفع الإلكتروني غير متاح لهذا الطلب',
  'Payment has not completed yet': 'لم يكتمل الدفع بعد',
  'Payment service is not configured': 'خدمة الدفع غير مهيأة',
  'Purchase information is invalid': 'بيانات الشراء غير صالحة',
  'Seat reservation does not match checkout': 'حجز المقعد لا يطابق بيانات الدفع',
  'You are already enrolled in this course': 'أنت مسجل بالفعل في هذه الدورة',
  'أجب عن جميع الأسئلة': 'Answer all questions',
  'أكد الدفع الفعلي بمرجع أو سجّل سبب إعفاء معتمد':
    'Provide a payment reference or a reason for an approved waiver',
  'إجابة التقييم غير صالحة': 'Invalid assessment answer',
  'اختر الحصة': 'Select a class',
  'اختر طفلًا من حسابك': 'Choose a child from your account',
  'اختر موعدًا قادمًا': 'Select an upcoming appointment',
  'اعتماد الدفع من الإدارة فقط': 'Only administrators can verify payment',
  'اعتماد الطلب من الإدارة فقط': 'Only administrators can approve requests',
  'اكتب مرجع العملية أو سبب الإعفاء': 'Enter a transaction reference or waiver reason',
  'اكتملت المقاعد': 'All seats are taken',
  'اكتملت المقاعد. يبقى الطلب في الانتظار':
    'The course is full. Your request remains on the waitlist.',
  'اكتملت مقاعد الدورة. لا يمكن الدفع حاليًا.':
    'This course is full. Payment is currently unavailable.',
  'الإبلاغ عن الغياب للحصص القادمة فقط': 'Only upcoming classes can be marked absent',
  'التحويل غير متاح لهذا الطلب': 'Bank transfer is unavailable for this request',
  'التقييم غير مسند إليك': 'This assessment is not assigned to you',
  'التقييم غير موجود': 'Assessment not found',
  'التقييم لا يتبع الطفل': 'The assessment does not belong to this child',
  'الحصة لا تتبع الدورة': 'This class does not belong to this course',
  'الدفع مسجل بالفعل': 'Payment already recorded',
  'الدورة غير متاحة للتسجيل': 'Enrollment is unavailable for this course',
  'الدورة غير موجودة': 'Course not found',
  'السؤال غير موجود': 'Question not found',
  'الصورة الرمزية غير مملوكة أو غير معتمدة': 'This avatar is unavailable',
  'الطفل غير موجود': 'Child not found',
  'الطفل مسجل بالفعل؛ للتجديد اختر دورة الشهر القادم':
    'Already enrolled. Choose next month’s course to renew.',
  'الطلب غير موجود': 'Request not found',
  'الطلب متاح لدورات الطفل فقط': 'Only the child’s courses are eligible',
  'الطلب مغلق؛ استخدم طلب انسحاب أو استرجاع للتسجيل المعتمد':
    'Request closed. Use a withdrawal or refund request for an approved enrollment.',
  'العمر لا يطابق تاريخ الميلاد': 'Age does not match date of birth',
  'المعلم غير موجود': 'Teacher not found',
  'الموعد غير متاح': 'Appointment unavailable',
  'انتهت الدورة': 'Course ended',
  'انتهى شهر الدورة؛ اختر دورة قادمة': 'This course month has ended. Select an upcoming course.',
  'تاريخ الميلاد غير صالح': 'Invalid date of birth',
  'تسجيل الدفع أو الاسترجاع متاح للتسجيل المعتمد فقط':
    'Payments and refunds require an approved enrollment',
  'تغير الطلب. حدّث الصفحة قبل المتابعة': 'The request changed. Refresh before continuing.',
  'تغير ربط الطالب': 'Student link changed',
  'تغير ربط الطالب؛ حدّث الصفحة': 'Student link changed. Refresh the page.',
  'تغير ولي أمر الطالب؛ راجع الإدارة': 'The linked parent changed. Contact the academy.',
  'تغيرت السياسات؛ حدّث الصفحة': 'Policies changed. Refresh the page.',
  'تم تحديث الطلب بالفعل': 'Request already updated',
  'تواصل مع الإدارة لإضافة المزيد من الأبناء': 'Contact the academy to add more children',
  'توجد جلسة دفع بالبطاقة قيد التنفيذ؛ انتظر نتيجتها':
    'A card payment is in progress. Wait for the result.',
  'صور الخيارات لا تطابق عدد الخيارات': 'The number of images must match the choices',
  'غير مصرح': 'Access denied',
  'لا تستبدل سجل دفع بإعفاء؛ سجّل الاسترجاع الفعلي أولًا':
    'Record the actual refund before replacing payment with a waiver',
  'لا يوجد دفع مسجل لاسترجاعه': 'No recorded payment to refund',
  'لديك جلسة دفع بالبطاقة قيد التنفيذ': 'A card payment is in progress',
  'لديك طلب دفع قيد التنفيذ. أكمله أو انتظر انتهاءه.':
    'Complete the existing payment or wait for it to expire.',
  'لم تنشر الإدارة أسئلة التقييم بعد': 'No assessment questions have been published yet',
  'لم تُفعّل وسيلة دفع لهذه الدورة': 'No payment method has been enabled for this course',
  'مراجعة المستوى من المعلم فقط': 'Only teachers can review placement',
  'يوجد طلب سابق؛ تواصل مع الإدارة': 'A request already exists. Contact the academy.',
  'تعذر إكمال العملية. حاول مجددًا.': 'Could not complete the request. Try again.',
  'Failed to fetch': 'تعذر الاتصال بالخادم. حاول مرة أخرى.',
};
export function enrollmentError(message: string, en: boolean) {
  if (!message) return '';
  if (message === 'Failed to fetch' && en) return 'Could not connect to the server. Try again.';
  if (/[ء-ي]/.test(message) !== en) return message;
  return (
    messages[message] ||
    (en
      ? 'Could not complete the request. Check the details and try again.'
      : 'تعذر إكمال الطلب. راجع البيانات وحاول مرة أخرى.')
  );
}
