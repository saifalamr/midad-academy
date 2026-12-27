import type {Availability} from '../components/AcademicControls';
import { API_URL } from './config';
export type HomeworkQuestion = {
  id: string;
  text: string;
  type: 'MCQ' | 'TRUE_FALSE' | 'MATCHING' | 'ORDERING' | 'AUDIO';
  points: number;
  maxSeconds?: number;
  options?: string[];
  optionImages?: Record<string, string>;
  correctAnswer?: string;
  correctOrder?: string[];
  pairs?: { left: string; right: string; rightImageUrl?: string }[];
  left?: string[];
};
export type HomeworkAnswer = string | string[];
export type Submission = {
  studentId:string;attemptNo:number;late:boolean|null;accepted:boolean;
  id: string;
  studentName?: string;
  answers: Record<string, HomeworkAnswer>;
  grades?: Record<string, number>;
  reviewedAudio?: string[];
  feedback?: string;
  version: number;
  publishedAt: string | null;
  submittedAt: string;
};
export type HomeworkData = {
  timing:Availability;
  history:Submission[];
  session: {
    id: string;
    title: string;
    status: string;
    course: { title: string };
    materials?: { title: string; contentUrl: string }[];
  };
  homework: {
    title: string;
    instructions?: string;
    dueAt?: string | null;
    questions: HomeworkQuestion[];
    version: number;
  } | null;
  submission?: Submission | null;
  submissions?: Submission[];
};
export async function homeworkApi(path: string, options: RequestInit = {}) {
  const response = await fetch(`${API_URL}/api/homework${path}`, {
    ...options,
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${localStorage.getItem('token') ?? sessionStorage.getItem('token')}`,
    },
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.issues?.[0]?.message || result.error || 'تعذر تحميل الواجب');
  return result.data;
}
export const answerLabel = (answer: HomeworkAnswer, english = false) =>
  Array.isArray(answer)
    ? answer.join(' · ')
    : answer === 'true'
      ? english
        ? 'True'
        : 'صح'
      : answer === 'false'
        ? english
          ? 'False'
          : 'خطأ'
        : answer;
