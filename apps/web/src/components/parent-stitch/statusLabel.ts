export function statusLabel(value: string, en: boolean) {
  const values: Record<string, [string, string]> = {
    PRACTICING: ['قيد التدريب', 'Practicing'],
    MASTERED: ['متقن', 'Mastered'],
    NEEDS_SUPPORT: ['يحتاج دعمًا', 'Needs support'],
    GOOD: ['جيد', 'Good'],
    EXCELLENT: ['ممتاز', 'Excellent'],
    NOT_ASSESSED: ['غير مقيم', 'Not assessed'],
    NOT_ASSIGNED: ['غير مكلف', 'Not assigned'],
    COMPLETED: ['مكتمل', 'Completed'],
    PARTIAL: ['جزئي', 'Partial'],
    NOT_DONE: ['غير مكتمل', 'Not done'],
    OPEN: ['قيد المراجعة', 'Under review'],
    APPROVED: ['مقبول', 'Approved'],
    REJECTED: ['مرفوض', 'Rejected'],
  };
  return values[value]?.[en ? 1 : 0] ?? value;
}
