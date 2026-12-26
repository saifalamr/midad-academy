'use client';
import { useClassroomLabels } from '@/components/classroom-labels';

import MidadLogo from '@/components/MidadLogo';
import { PopupNotice, showPopup } from '@/components/FeedbackProvider';
import ClassroomMicrophones, {
  ClassroomPresence,
  useSpeakingPermission,
} from '@/components/ClassroomMicrophones';
import ClassroomCompletion from '@/components/ClassroomCompletion';
import ClassroomParticipants from '@/components/ClassroomParticipants';
import ClassClock from '@/components/ClassClock';
import ClassWriting from '@/components/ClassWriting';
import CameraVideo from '@/components/CameraVideo';
import Link from 'next/link';
import Icon, { type IconName } from '@/components/Icon';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  LiveKitRoom,
  StartAudio,
  type LocalUserChoices,
  useTracks,
  ParticipantTile,
  useLocalParticipant,
  RoomAudioRenderer,
  DisconnectButton,
  useRoomContext,
  useRemoteParticipants,
} from '@livekit/components-react';
import '@livekit/components-styles';
import type { TrackReferenceOrPlaceholder } from '@livekit/components-react';
import {
  Track,
  RoomEvent,
  DisconnectReason,
  VideoPresets,
  AudioPresets,
  type RoomOptions,
  type RemoteParticipant,
} from 'livekit-client';
import Whiteboard, {
  PALETTE,
  type Tool,
  type EraserMode,
  type WhiteboardHandle,
} from '@/components/Whiteboard';
import './classroom.css';
import './classroom-organization.css';
import './classroom-stitch-live.css';
import ClassroomLobby, { type LessonInfo } from '@/components/ClassroomLobby';
import ClassroomWaitingRoom from '@/components/ClassroomWaitingRoom';
import ClassroomGameLauncher from '@/components/ClassroomGameLauncher';
import ClassroomGameExperience from '@/components/ClassroomGameExperience';
import ClassroomMaterialsPanel, { type ClassroomMaterial } from '@/components/ClassroomMaterialsPanel';
import ClassroomHandwritingPanel from '@/components/ClassroomHandwritingPanel';
import { useAuth } from '@/components/AuthProvider';
import { API_URL } from '@/lib/config';

// Video tiles are small. Avoid capturing and decoding HD on mobile, while
// letting LiveKit select visible layers and pause unused encodings.
const CLASSROOM_MEDIA_OPTIONS: RoomOptions = {
  adaptiveStream: { pixelDensity: 1 },
  dynacast: true,
  videoCaptureDefaults: { resolution: VideoPresets.h360.resolution },
  publishDefaults: {
    simulcast: true,
    videoEncoding: VideoPresets.h360.encoding,
    videoSimulcastLayers: [VideoPresets.h180],
    audioPreset: AudioPresets.speech,
  },
};

function authFetch(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem('token') ?? sessionStorage.getItem('token');
  return fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
}

function CallIcon({
  name,
  off = false,
}: {
  name: 'mic' | 'camera' | 'screen' | 'draw' | 'hand' | 'react' | 'leave';
  off?: boolean;
}) {
  const paths = {
    mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z M5 10v2a7 7 0 0 0 14 0v-2 M12 19v3 M8 22h8',
    camera: 'M3 6h12v12H3z M15 10l6-3v10l-6-3',
    screen: 'M3 4h18v13H3z M8 21h8 M12 17v4',
    draw: 'M4 16l12-12 4 4L8 20H4z M13 7l4 4',
    hand: 'M8 12V5a2 2 0 0 1 4 0v6 M12 11V4a2 2 0 0 1 4 0v7 M16 11V7a2 2 0 0 1 4 0v8c0 5-3 7-7 7-3 0-5-2-7-5l-3-4a2 2 0 0 1 3-2l2 2',
    react: 'M8 10h.01 M16 10h.01 M8 15q4 4 8 0 M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20',
    leave: 'M3 15v-4q9-8 18 0v4l-5-1v-3q-4-2-8 0v3z',
  };
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
      {off && <path d="M3 3l18 18" />}
    </svg>
  );
}

function getRole(trackRef: TrackReferenceOrPlaceholder): string {
  try {
    return JSON.parse(trackRef.participant.metadata ?? '{}').role ?? 'student';
  } catch {
    return 'student';
  }
}

type RaisedHand = { identity: string; name: string };
const reactionIcons: Record<string, IconName> = {
  '\u{1f44d}': 'thumbsUp',
  '\u{2764}\u{fe0f}': 'heart',
  '\u{1f44f}': 'applause',
  '\u{1f389}': 'celebration',
};
type Reaction = { id: string; emoji: string; x: number };
type DocType = 'pdf' | 'image' | 'youtube' | 'video' | 'html';
type SharedDoc = { url: string; name: string; docType: DocType; htmlContent?: string };
type CourseContentItem = { id: string; title: string; type: string; contentUrl: string };
type ShareTab = 'plan' | 'content' | 'url' | 'html' | 'file';

function getYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    const host = parsed.hostname.replace(/^www\./, '');
    const id =
      host === 'youtu.be'
        ? parsed.pathname.slice(1)
        : ['youtube.com', 'm.youtube.com'].includes(host)
          ? parsed.searchParams.get('v') || parsed.pathname.split('/')[2]
          : null;
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

function detectDocType(url: string): DocType {
  const clean = url.split('?')[0].toLowerCase();
  if (getYouTubeId(url)) return 'youtube';
  if (/\.(jpe?g|png|gif|webp|svg)$/.test(clean)) return 'image';
  if (/\.(mp4|webm|ogg|mov)$/.test(clean)) return 'video';
  return 'pdf';
}

// ── PDF viewer — renders pages with PDF.js onto a canvas ─────────────────────
// The teacher drives the page; students receive page updates over the data
// channel and follow along. Rendering client-side avoids the Google Docs
// viewer, which is unreliable for cross-origin URLs.
function PdfViewer({
  url,
  page,
  isTeacher,
  onPageChange,
}: {
  url: string;
  page: number;
  isTeacher: boolean;
  onPageChange?: (page: number) => void;
}) {
  const { ui, problem, count } = useClassroomLabels();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let cleanup: (() => void) | undefined;
    async function render() {
      setLoading(true);
      setError('');
      const pdfjsLib = await import('pdfjs-dist');
      // pdfjs v4+ ships an ESM worker (.mjs). jsDelivr mirrors npm, so this
      // always resolves to the exact installed version's worker file.
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
      const task = pdfjsLib.getDocument({ url });
      cleanup = () => {
        void task.destroy();
      };
      if (cancelled) {
        cleanup();
        return;
      }
      const pdf = await task.promise;
      if (cancelled) return;
      setTotalPages(pdf.numPages);
      const pageObj = await pdf.getPage(Math.min(page, pdf.numPages));
      if (cancelled) return;
      const viewport = pageObj.getViewport({ scale: 1.5 });
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d')!;
      await pageObj.render({ canvas, canvasContext: ctx, viewport }).promise;
      setLoading(false);
    }
    render().catch(() => {
      if (!cancelled) {
        setLoading(false);
        setError('تعذر فتح الملف. تحقق من الرابط وإمكانية الوصول إليه.');
      }
    });
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [url, page]);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 8,
        overflow: 'auto',
        padding: 12,
      }}
    >
      {error && (
        <PopupNotice role="alert" style={{ color: '#f87171' }}>
          {problem(error)}
        </PopupNotice>
      )}
      {loading && <p style={{ color: '#8ea0bb', fontSize: 13 }}>{ui("جارٍ تحميل الصفحة")} {count(page)}…</p>}
      <canvas
        ref={canvasRef}
        style={{
          maxWidth: '100%',
          boxShadow: '0 4px 20px rgba(0,0,0,.3)',
          borderRadius: 8,
          display: loading ? 'none' : 'block',
        }}
      />
      {isTeacher && totalPages > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            background: 'rgba(16,30,52,.9)',
            padding: '8px 16px',
            borderRadius: 999,
            position: 'sticky',
            bottom: 8,
          }}
        >
          <button
            className="bb-ic"
            aria-label={ui("الصفحة السابقة")}
            onClick={() => onPageChange?.(Math.max(1, page - 1))}
            disabled={page <= 1}
          >
            <Icon name="left" />
          </button>
          <span style={{ color: '#fff', fontSize: 13, fontWeight: 700 }}>
            {count(page)} / {count(totalPages)}
          </span>
          <button
            className="bb-ic"
            aria-label={ui("الصفحة التالية")}
            onClick={() => onPageChange?.(Math.min(totalPages, page + 1))}
            disabled={page >= totalPages}
          >
            <Icon name="right" />
          </button>
        </div>
      )}
      {!isTeacher && totalPages > 0 && (
        <div
          style={{
            color: '#8ea0bb',
            fontSize: 12,
            padding: '4px 12px',
            background: 'rgba(16,30,52,.7)',
            borderRadius: 999,
          }}
        >
          {ui("صفحة")} {count(page)} {ui("من")} {count(totalPages)} {ui("· التنقل بإدارة المعلم")}
        </div>
      )}
    </div>
  );
}

// ── Inner classroom UI (inside LiveKitRoom context) ──────────────────────────

function ClassroomContent({
  roomId,
  sessionId,
  title,
  isTeacher,
  isObserver,
  individual,
  onLeave,
  onEnd,
}: {
  title?: string;
  roomId: string;
  sessionId?: string;
  isTeacher: boolean;
  isObserver: boolean;
  individual: boolean;
  onLeave: () => void;
  onEnd: () => void;
}) {
  const { ui, dir, problem, count } = useClassroomLabels();
  const cameraTracks = useTracks([{ source: Track.Source.Camera, withPlaceholder: true }], {
    onlySubscribed: false,
  });
  const teacherTrack = cameraTracks.find((t) => getRole(t) === 'teacher');
  const studentTracks = cameraTracks.filter((t) => getRole(t) === 'student');
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant();
  const room = useRoomContext();
  const canSpeak = useSpeakingPermission(isTeacher, isObserver);
  const remoteParticipants = useRemoteParticipants();
  const participantCount = cameraTracks.filter((t) =>
    ['teacher', 'student'].includes(getRole(t))
  ).length;
  const [classError, setClassError] = useState('');
  const [batchBPanel, setBatchBPanel] = useState<'games' | 'materials' | 'writing' | 'liveGame' | null>(null);
  const [liveGame, setLiveGame] = useState<{ id: string; mode: string; game: { id: string; title: string } } | null>(null);
  const [gameOpen, setGameOpen] = useState(false);
  const [openedGameId, setOpenedGameId] = useState('');
  const refreshLiveGame = useCallback(async () => {
    if (isObserver) return;
    const response = await authFetch(`/api/sessions/games/live/${roomId}`, { cache: 'no-store' });
    if (!response.ok) return;
    const json = await response.json();
    setLiveGame(json.data ?? null);
  }, [roomId, isObserver]);
  useEffect(() => {
    if (isObserver) return;
    let active = true;
    const check = () => { if (active && document.visibilityState !== 'hidden') void refreshLiveGame().catch(() => {}); };
    check();
    const timer = window.setInterval(check, 4000);
    document.addEventListener('visibilitychange', check);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, [isObserver, refreshLiveGame]);
  useEffect(() => { if (liveGame && gameOpen) setOpenedGameId(liveGame.id); }, [liveGame, gameOpen]);
  const [endingClass, setEndingClass] = useState(false);
  const [showEndModal, setShowEndModal] = useState(false);
  const [endPreview, setEndPreview] = useState<{ startedAt: string | null; participants: number; completedActivities: number; serverTime: string } | null>(null);
  useEffect(() => {
    if (!showEndModal) return;
    const controller = new AbortController();
    authFetch(`/api/sessions/end-preview/${encodeURIComponent(roomId)}`, { signal: controller.signal, cache: 'no-store' })
      .then(async response => { if (response.ok) setEndPreview((await response.json()).data); })
      .catch(() => {});
    return () => controller.abort();
  }, [showEndModal, roomId]);
  const [showParticipants, setShowParticipants] = useState(false);
  const [groupLayout, setGroupLayout] = useState(false);
  const finishClass = async () => {
    if (endingClass) return;
    setEndingClass(true);
    try {
      const res = await authFetch('/api/sessions/end', {
        method: 'POST',
        body: JSON.stringify({ roomName: roomId }),
      });
      if (!res.ok) throw new Error('End failed');
      setShowEndModal(false);
      onEnd();
    } catch {
      showPopup(ui('تعذر إنهاء الحصة للجميع. أعد المحاولة.'));
    } finally {
      setEndingClass(false);
    }
  };
  const [reconnecting, setReconnecting] = useState(false);
  const screenTracks = useTracks([Track.Source.ScreenShare]);
  const screenTrack = screenTracks.find((t) => getRole(t) === 'teacher');
  function publish(payload: Uint8Array) {
    void localParticipant
      .publishData(payload, { reliable: true })
      .catch(() => setClassError('تعذر إرسال التحديث. تحقق من الاتصال.'));
  }

  // ── رفع اليد ───────────────────────────────────────────────────────────
  const [raisedHands, setRaisedHands] = useState<RaisedHand[]>([]);

  // ── Emoji reactions ───────────────────────────────────────────────────────
  const [reactions, setReactions] = useState<Reaction[]>([]);

  // Stable helper — adds a floating emoji then removes it after the animation.
  const addReaction = useCallback((emoji: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    const x = 15 + Math.random() * 70; // 15-85% of screen width
    setReactions((prev) => [...prev, { id, emoji, x }]);
    setTimeout(() => setReactions((prev) => prev.filter((r) => r.id !== id)), 2100);
  }, []);

  // ── إذن الرسم ────────────────────────────────────────────────────
  // Starts true for teachers. Students start view-only; teacher can grant
  // or revoke per-student drawing access via the data channel.
  const [drawPermission, setDrawPermission] = useState(isTeacher);
  const [permittedStudents, setPermittedStudents] = useState<Set<string>>(new Set());
  const [showPermPicker, setShowPermPicker] = useState(false);

  // ── Whiteboard tools (left/right sidebars control the Whiteboard canvas) ──
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState(PALETTE[0]);
  const [lineWidth, setLineWidth] = useState(3);
  const [eraserMode, setEraserMode] = useState<EraserMode>('object');
  const [eraserSize, setEraserSize] = useState(24);
  const [zoom, setZoom] = useState(1);
  const whiteboardRef = useRef<WhiteboardHandle>(null);

  // ── Document sharing ──────────────────────────────────────────────────────
  const [sharedDoc, setSharedDoc] = useState<SharedDoc | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [sessionContent, setSessionContent] = useState<CourseContentItem[]>([]);
  const [planLoadError, setPlanLoadError] = useState('');
  const [courseContent, setCourseContent] = useState<CourseContentItem[]>([]);
  const [manualUrl, setManualUrl] = useState('');
  const [manualName, setManualName] = useState('');
  const [htmlContent, setHtmlContent] = useState('');
  const [view, setView] = useState<'board' | 'content' | 'screen'>('board');
  const [boardFocused, setBoardFocused] = useState(false);
  const [pipHidden, setPipHidden] = useState(false);
  const [pipPosition, setPipPosition] = useState({ x: 12, y: 60 });
  const pipDrag = useRef<{ pointerId: number; x: number; y: number; startX: number; startY: number } | null>(null);
  const movePip = useCallback((x: number, y: number) => {
    setPipPosition({
      x: Math.max(8, Math.min(x, window.innerWidth - Math.min(220, window.innerWidth - 16) - 8)),
      y: Math.max(8, Math.min(y, window.innerHeight - 190)),
    });
  }, []);
  useEffect(() => {
    if (!boardFocused) return;
    const clampPip = () => movePip(pipPosition.x, pipPosition.y);
    window.addEventListener('resize', clampPip);
    return () => window.removeEventListener('resize', clampPip);
  }, [boardFocused, movePip, pipPosition.x, pipPosition.y]);
  const classroomRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) setBoardFocused(false);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);
  const [uploading, setUploading] = useState(false);
  const [sharing, setSharing] = useState(false);
  const shareInFlight = useRef(false);
  const [contentNotice, setContentNotice] = useState('');
  const [contentLoading, setContentLoading] = useState(false);
  const [contentLoadError, setContentLoadError] = useState('');
  const contentController = useRef<AbortController | null>(null);
  const contentBusy = uploading || sharing;
  const [shareTab, setShareTab] = useState<ShareTab>('plan');
  const [shareError, setShareError] = useState('');

  // ── PDF page sync — teacher drives the page, students follow ──────────────
  const [pdfPage, setPdfPage] = useState(1);

  // Reset zoom + PDF page whenever the shared content changes.
  useEffect(() => {
    setZoom(1);
  }, [sharedDoc?.url]);

  const refreshSequence = useRef(0);
  const refreshState = useCallback(async () => {
    const sequence = ++refreshSequence.current;
    try {
      const res = await authFetch(`/api/sessions/state/${roomId}`);
      if (!res.ok) throw new Error();
      const { data } = await res.json();
      if (sequence !== refreshSequence.current) return;
      setSharedDoc(data.sharedDoc);
      setPdfPage(data.pdfPage);
      setDrawPermission(data.canDraw);
      setPermittedStudents(new Set(data.permittedStudents));
    } catch {
      setClassError('تعذر تحديث محتوى الحصة. أعد الاتصال.');
    }
  }, [roomId]);
  useEffect(() => {
    void refreshState();
    const disconnected = (participant: RemoteParticipant) =>
      setRaisedHands((prev) => prev.filter((h) => h.identity !== participant.identity));
    const reconnect = () => setReconnecting(true);
    const connected = () => {
      setReconnecting(false);
      void refreshState();
    };
    room.on(RoomEvent.RoomMetadataChanged, refreshState);
    room.on(RoomEvent.Reconnecting, reconnect);
    room.on(RoomEvent.Reconnected, connected);
    room.on(RoomEvent.ParticipantDisconnected, disconnected);
    return () => {
      room.off(RoomEvent.RoomMetadataChanged, refreshState);
      room.off(RoomEvent.Reconnecting, reconnect);
      room.off(RoomEvent.Reconnected, connected);
      room.off(RoomEvent.ParticipantDisconnected, disconnected);
      // Invalidate outstanding requests when this room subscription ends.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      refreshSequence.current++;
    };
  }, [room, refreshState]);
  async function saveState(body: { sharedDoc?: SharedDoc | null; pdfPage?: number }) {
    try {
      const res = await authFetch(`/api/sessions/state/${roomId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('تعذر تحديث محتوى الحصة. تحقق من الاتصال وأعد المحاولة.');
      await refreshState();
      publish(new TextEncoder().encode(JSON.stringify({ type: 'state-changed' })));
      return true;
    } catch (error) {
      setClassError(error instanceof Error ? error.message : 'تعذر حفظ محتوى الحصة');
      return false;
    }
  }

  // ── Data channel: receive raise-hand, draw-permission, reaction, doc-share, pdf-page ───
  useEffect(() => {
    const onData = (payload: Uint8Array, sender?: RemoteParticipant) => {
      try {
        if (payload.byteLength > 40000) return;
        const msg = JSON.parse(new TextDecoder().decode(payload)) as {
          type: string;
          identity: string;
          name?: string;
          canDraw?: boolean;
          emoji?: string;
          url?: string;
          docType?: DocType;
          htmlContent?: string;
          page?: number;
        };

        let senderRole = '';
        try {
          senderRole = JSON.parse(sender?.metadata ?? '{}').role;
        } catch {}
        if (
          ['draw-permission', 'share-doc', 'stop-share', 'pdf-page', 'state-changed'].includes(
            msg.type
          ) &&
          senderRole !== 'teacher'
        )
          return;
        if (msg.type === 'state-changed' || msg.type === 'draw-permission') {
          void refreshState();
          return;
        }
        if (msg.type === 'raise-hand') {
          if (!sender || msg.identity !== sender.identity) return;
          setRaisedHands((prev) =>
            prev.some((h) => h.identity === msg.identity)
              ? prev
              : [...prev, { identity: msg.identity, name: msg.name ?? msg.identity }]
          );
        } else if (msg.type === 'reaction') {
          if (
            sender &&
            ['\u{1f44d}', '\u{2764}\u{fe0f}', '\u{1f44f}', '\u{1f389}'].includes(msg.emoji ?? '')
          )
            addReaction(msg.emoji!);
        }
      } catch {
        /* malformed message — ignore */
      }
    };

    room.on(RoomEvent.DataReceived, onData);
    return () => {
      room.off(RoomEvent.DataReceived, onData);
    };
  }, [room, localParticipant.identity, addReaction, refreshState]);

  const loadCourseContent = useCallback(async () => {
    contentController.current?.abort();
    const controller = new AbortController();
    contentController.current = controller;
    setContentLoading(true);
    setContentLoadError('');
    setPlanLoadError('');
    const results = await Promise.allSettled([
      authFetch(`/api/sessions/materials/live/${roomId}`, { signal: controller.signal }).then(
        async (res) => {
          if (!res.ok) throw new Error();
          return (await res.json()).data.materials as CourseContentItem[];
        }
      ),
      authFetch(`/api/courses/${roomId}/lessons`, { signal: controller.signal }).then(
        async (res) => {
          if (!res.ok) throw new Error();
          return (await res.json()).data as CourseContentItem[];
        }
      ),
    ]);
    if (controller.signal.aborted) return;
    if (results[0].status === 'fulfilled') setSessionContent(results[0].value);
    else {
      setSessionContent([]);
      setPlanLoadError('تعذر تحميل خطة الحصة. أعد المحاولة.');
    }
    if (results[1].status === 'fulfilled')
      setCourseContent(results[1].value.filter((item) => item.type !== 'EXERCISE'));
    else {
      setCourseContent([]);
      setContentLoadError('تعذر تحميل منهج الدورة. أعد المحاولة.');
    }
    setContentLoading(false);
  }, [roomId]);
  useEffect(() => {
    if (isTeacher) void loadCourseContent();
    return () => contentController.current?.abort();
  }, [isTeacher, loadCourseContent]);

  function openShareModal() {
    if (contentBusy) return;
    setShareError('');
    setManualUrl('');
    setManualName('');
    setHtmlContent('');
    setShareTab('plan');
    setShowShareModal(true);
    void loadCourseContent();
  }

  async function shareDocument(url: string, name: string, docType: DocType, html = '') {
    if (shareInFlight.current) return false;
    shareInFlight.current = true;
    setSharing(true);
    setShareError('');
    try {
      const ok = await saveState({
        sharedDoc: { url, name, docType, ...(docType === 'html' ? { htmlContent: html } : {}) },
        pdfPage: 1,
      });
      if (ok) {
        setShowShareModal(false);
        setView('content');
        setContentNotice(`${ui("تمت مشاركة:")} ${name}`);
      } else setShareError('تعذر مشاركة المحتوى. بياناتك باقية هنا؛ أعد المحاولة.');
      return ok;
    } finally {
      shareInFlight.current = false;
      setSharing(false);
    }
  }

  function handleShareUrl() {
    const url = manualUrl.trim();
    try {
      if (!['http:', 'https:'].includes(new URL(url).protocol)) throw new Error();
    } catch {
      setShareError('اكتب رابط HTTP أو HTTPS صالحًا');
      return;
    }
    shareDocument(url, manualName.trim() || 'محتوى الحصة', detectDocType(url));
  }

  async function uploadFile(file: File) {
    setShareError('');
    if (file.size > 10 * 1024 * 1024) {
      setShareError('اختر ملفًا أصغر من 10 ميجابايت');
      return;
    }
    setUploading(true);
    try {
      if (/\.html?$/i.test(file.name)) {
        const html = await file.text();
        if (!html.trim() || html.length > 32000)
          throw new Error('ملف HTML يجب أن يحتوي محتوى وألا يتجاوز 32 ألف حرف');
        await shareDocument('', file.name, 'html', html);
      } else {
        if (
          ![
            'application/pdf',
            'image/jpeg',
            'image/png',
            'image/gif',
            'image/webp',
            'image/svg+xml',
          ].includes(file.type)
        )
          throw new Error('اختر PDF أو صورة أو ملف HTML');
        const body = new FormData();
        body.append('file', file);
        const token = localStorage.getItem('token') ?? sessionStorage.getItem('token');
        const res = await fetch(`${API_URL}/api/upload`, {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body,
        });
        const json = await res.json();
        if (!res.ok)
          throw new Error(
            json.error?.includes('not configured')
              ? 'خدمة رفع الملفات تحتاج إعداد التخزين. يمكنك الآن مشاركة رابط الملف أو إضافة HTML.'
              : 'تعذر رفع الملف. حاول مرة أخرى'
          );
        await shareDocument(
          json.data.url,
          file.name,
          file.type.startsWith('image/') ? 'image' : 'pdf'
        );
      }
    } catch (e) {
      setShareError(e instanceof Error ? e.message : 'تعذر رفع الملف');
    } finally {
      setUploading(false);
    }
  }

  const sharedContentIdentity = sharedDoc
    ? JSON.stringify([sharedDoc.url, sharedDoc.name, sharedDoc.docType, sharedDoc.htmlContent])
    : '';
  const sharedScreenIdentity = screenTrack?.publication?.trackSid ?? '';
  useEffect(() => {
    setView(sharedContentIdentity ? 'content' : 'board');
    setZoom(1);
  }, [sharedContentIdentity]);
  useEffect(() => {
    if (sharedScreenIdentity) setView('screen');
    else setView((current) => (current === 'screen' ? 'board' : current));
  }, [sharedScreenIdentity]);

  function handleShareHtml() {
    if (!htmlContent.trim() || htmlContent.length > 32000) {
      setShareError('أضف HTML لا يتجاوز 32 ألف حرف');
      return;
    }
    shareDocument('', manualName.trim() || 'نشاط تفاعلي', 'html', htmlContent);
  }

  async function stopSharing() {
    if (shareInFlight.current || uploading) return;
    shareInFlight.current = true;
    setSharing(true);
    try {
      if (await saveState({ sharedDoc: null, pdfPage: 1 }))
        setContentNotice(ui('تم إيقاف عرض المحتوى للطلاب.'));
    } finally {
      shareInFlight.current = false;
      setSharing(false);
    }
  }
  function goPdfPage(page: number) {
    void saveState({ pdfPage: Math.max(1, page) });
  }

  // ── Emoji reaction: broadcast to all, also show locally ──────────────────
  function handleReaction(emoji: string) {
    const payload = new TextEncoder().encode(
      JSON.stringify({ type: 'reaction', identity: localParticipant.identity, emoji })
    );
    publish(payload);
    addReaction(emoji); // show on the sender's screen immediately
  }

  // ── رفع اليد: student broadcasts their name to all participants ─────────
  function handleRaiseHand() {
    const payload = new TextEncoder().encode(
      JSON.stringify({
        type: 'raise-hand',
        identity: localParticipant.identity,
        name: localParticipant.name ?? localParticipant.identity,
      })
    );
    publish(payload);
  }

  // ── إذن الرسم: teacher sends targeted grant / revoke ─────────────
  async function sendDrawPermission(identity: string, grant: boolean) {
    const res = await authFetch('/api/sessions/drawing-permission', {
      method: 'POST',
      body: JSON.stringify({ roomName: roomId, studentId: identity, canDraw: grant }),
    });
    if (!res.ok) {
      setClassError('تعذر تغيير صلاحية الرسم');
      return;
    }
    await refreshState();
    const payload = new TextEncoder().encode(
      JSON.stringify({ type: 'draw-permission', identity, canDraw: grant })
    );
    publish(payload);
  }

  function grantDraw(identity: string) {
    void sendDrawPermission(identity, true).catch(() => setClassError('تعذر تغيير صلاحية الرسم'));
    setShowPermPicker(false);
  }

  function revokeDraw(identity: string) {
    void sendDrawPermission(identity, false).catch(() => setClassError('تعذر تغيير صلاحية الرسم'));
  }

  // ── Derived view helpers ──────────────────────────────────────────────────
  const teacherName =
    teacherTrack?.participant.name ?? teacherTrack?.participant.identity ?? 'Teacher';
  // Images are annotated on top → the ink layer stays interactive and the
  // content layer ignores pointer events. For PDFs, video, YouTube and HTML the
  // content layer is interactive (per role) and the ink layer isn't.
  const contentVisible = view === 'content' && !!sharedDoc;
  const annotatable = view !== 'screen' && (!contentVisible || sharedDoc?.docType === 'image');
  const inkInteractive = !isObserver && drawPermission && annotatable;
  const raisedSet = new Set(raisedHands.map((h) => h.identity));
  const showZoom = contentVisible && sharedDoc?.docType === 'image';
  const boardTool = (value: Tool, label: string, icon: ReactNode) => (
    <button
      type="button"
      className={`wb-tool ${tool === value ? 'on' : ''}`}
      title={label}
      aria-label={label}
      aria-pressed={tool === value}
      disabled={!inkInteractive}
      onClick={(event) => {
        setTool(value);
        event.currentTarget.closest('details')?.removeAttribute('open');
      }}
    >
      {icon}<span>{label}</span>
    </button>
  );

  // Pointer-events for the shared-content layer:
  //  • image → none (so the teacher draws on top via the ink layer)
  //  • pdf   → teacher can navigate/scroll; students are locked out (follow only)
  //  • html / video / youtube → interactive for everyone
  const sharedPointer: 'none' | 'auto' =
    !sharedDoc || (isObserver && sharedDoc.docType === 'html')
      ? 'none'
      : sharedDoc.docType === 'image'
        ? 'none'
        : sharedDoc.docType === 'pdf'
          ? isTeacher
            ? 'auto'
            : 'none'
          : 'auto';

  return (
    <div ref={classroomRef} dir={dir} className={`midad room classroom-v2 stitch-live${isTeacher ? ' stitch-teacher' : ' stitch-student'}${individual ? ' stitch-individual' : groupLayout ? ' stitch-group' : ''}${isObserver ? ' classroom-observer' : ''}${boardFocused ? ' board-focused' : ''}${liveGame && !isTeacher ? ' stitch-game-active' : ''}${screenTrack && view === 'screen' ? ' stitch-screen-mode' : ''}`}>
      {isObserver && <header className="observer-stitch-header"><div className="observer-stitch-inner"><div className="flex items-center gap-gutter-sm"><span className="text-primary-gold" aria-hidden="true"><Icon name="eye" size={20} /></span><h1 className="font-title text-title-md">{ui("مراقبة ولي الأمر (للقراءة فقط)")}</h1></div><div className="flex items-center gap-gutter-sm"><span className="hidden sm:inline-flex items-center gap-1 px-gutter-md py-1 rounded-full bg-light-surface-container-lowest/15 font-label text-label-sm"><Icon name="lock" size={16} />{ui("صوت وكاميرا ولي الأمر معطّلان")}</span><button type="button" onClick={onLeave} className="min-h-10 px-gutter-md rounded-full bg-light-error text-light-on-error font-label text-label-sm">{ui("مغادرة المراقبة")}</button></div></div></header>}
      <RoomAudioRenderer />
      {isTeacher && batchBPanel === 'games' && sessionId && <ClassroomGameLauncher sessionId={sessionId} courseId={roomId} onClose={() => setBatchBPanel(null)} onLaunch={() => { void refreshLiveGame(); }} />}
      {isTeacher && batchBPanel === 'liveGame' && liveGame && <ClassroomGameExperience assignmentId={liveGame.id} isTeacher onClose={() => setBatchBPanel(null)} onEnded={() => { void refreshLiveGame(); }} />}
      {isTeacher && batchBPanel === 'materials' && <ClassroomMaterialsPanel materials={sessionContent as ClassroomMaterial[]} activeUrl={sharedDoc?.url} onClose={() => setBatchBPanel(null)} onPresent={async item => {
        const type: DocType = item.type === 'PDF' ? 'pdf' : item.type === 'VIDEO' ? detectDocType(item.contentUrl) : 'image';
        if (!(await shareDocument(item.contentUrl, item.title, type))) throw new Error('تعذر مشاركة المادة المعتمدة');
      }} />}
      {!isObserver && batchBPanel === 'writing' && sessionId && <ClassroomHandwritingPanel sessionId={sessionId} isTeacher={isTeacher} mediaTracks={[teacherTrack, ...studentTracks].filter((track): track is TrackReferenceOrPlaceholder => !!track)} onClose={() => setBatchBPanel(null)} />}
      {!isTeacher && gameOpen && openedGameId && <ClassroomGameExperience assignmentId={openedGameId} isTeacher={false} onClose={() => { setGameOpen(false); setOpenedGameId(''); }} />}

      {/* ── Raised-hand notifications (teacher-only, fixed overlay) ── */}
      {isTeacher && raisedHands.length > 0 && (
        <div className="rh-list">
          {raisedHands.map((h) => (
            <div key={h.identity} className="rh-toast">
              <span>
                <Icon name="hand" /> <b>{h.name}</b> {ui("رفع يده")}
              </span>
              <button
                className="rh-dismiss"
                aria-label={ui("تجاهل")}
                onClick={() =>
                  setRaisedHands((prev) => prev.filter((x) => x.identity !== h.identity))
                }
              >
                <Icon name="close" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* ── Drawing-permission picker (teacher-only modal) ── */}
      {isTeacher && showPermPicker && (
        <div
          className="perm-picker-bg"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPermPicker(false);
          }}
        >
          <div className="perm-picker">
            <h4>
              <Icon name="edit" /> {ui("إذن الرسم")}
            </h4>
            {remoteParticipants.length === 0 ? (
              <p style={{ color: '#8ea0bb', fontSize: 14 }}>{ui("لم ينضم أحد بعد.")}</p>
            ) : (
              <div className="perm-picker-list">
                {remoteParticipants
                  .filter((p) => {
                    try {
                      return JSON.parse(p.metadata ?? '{}').role === 'student';
                    } catch {
                      return false;
                    }
                  })
                  .map((p) => {
                    const granted = permittedStudents.has(p.identity);
                    return (
                      <div key={p.identity} className="perm-item">
                        <span className="perm-item-name">{p.name ?? p.identity}</span>
                        {granted ? (
                          <button
                            className="perm-btn-revoke"
                            onClick={() => revokeDraw(p.identity)}
                          >
                            {ui("سحب الإذن")}
                          </button>
                        ) : (
                          <button className="perm-btn-grant" onClick={() => grantDraw(p.identity)}>
                            {ui("السماح")}
                          </button>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
            <button className="perm-close" onClick={() => setShowPermPicker(false)}>
              {ui("إغلاق")}
            </button>
          </div>
        </div>
      )}

      {/* ── Room top bar ── */}
      <header className="room-top">
        {boardFocused && <div className="stitch-focused-header"><MidadLogo alt={ui("مداد")} /><span>{ui("السبورة التعاونية")}</span><button type="button" onClick={() => whiteboardRef.current?.exportImage()}><span className="material-symbols-outlined" aria-hidden="true">download</span>{ui("تصدير السبورة")}</button>{isTeacher && <button type="button" onClick={() => { if (window.confirm(ui('مسح جميع الرسومات؟ يمكنك التراجع بعد المسح.'))) whiteboardRef.current?.clear(); }}><span className="material-symbols-outlined" aria-hidden="true">delete_sweep</span>{ui("مسح اللوح")}</button>}</div>}
        {screenTrack && view === 'screen' && <div className="stitch-screen-notice"><span className="material-symbols-outlined" aria-hidden="true">present_to_all</span><span>{isTeacher ? `${ui("أنت تشارك شاشتك الآن مع")} ${studentTracks.length === 1 ? ui('طالب واحد') : `${studentTracks.length} ${ui("طلاب")}`}` : ui('المعلم يشارك شاشته الآن')}</span>{isTeacher && <button type="button" onClick={() => void localParticipant.setScreenShareEnabled(false).catch(() => setClassError('تعذر إيقاف مشاركة الشاشة'))}>{ui("إيقاف المشاركة")}</button>}</div>}
        <div className="rt-left">
          <MidadLogo className="classroom-logo" alt={ui("مداد")} />
          <span className="stitch-role-badge">{individual ? ui('فصل فردي') : isTeacher ? ui('فصل المعلم') : isObserver ? ui('مشاهدة الحصة') : ui('فصل الطالب')}</span>
          <button className="rt-back" onClick={onLeave} aria-label={ui("مغادرة الفصل")}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <div>
            <div className="rt-title ar">{title || ui('فصل مداد المباشر')}</div>
            <div className="rt-sub">{ui("نتعلم ونشارك معًا")}</div>
          </div>
        </div>
        <div className="rt-center">
          <span className="badge-live">
            <span className="dot"></span> {ui("مباشر")}
          </span>
          <span className="rt-count">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M16 19v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="3" />
              <path d="M22 19v-2a4 4 0 0 0-3-3.9" />
            </svg>
            {participantCount}
          </span>
        </div>
        <div className="rt-right">
          {!individual && !isObserver && <button type="button" className="stitch-layout-toggle" aria-pressed={groupLayout} onClick={() => setGroupLayout(value => !value)}>{groupLayout ? ui('عرض النشاط') : ui('عرض جماعي')}</button>}
          {isTeacher && (
            <button
              className="rt-leave btn btn-sm"
              disabled={endingClass}
              onClick={() => void finishClass()}
            >
              {endingClass ? ui('جارٍ إنهاء الحصة…') : ui('إنهاء الحصة')}
            </button>
          )}
          {!isTeacher && <button className="rt-leave btn btn-sm" onClick={onLeave}>{ui("مغادرة")}</button>}
        </div>
      </header>

      <ClassroomPresence courseId={roomId} isObserver={isObserver} />
      <ClassClock courseId={roomId} editable={isTeacher} />
      <ClassWriting courseId={roomId} />
      {/* ── Video strip ── */}
      <div
        className={`video-strip${boardFocused ? ' focus-call-pip' : ''}${boardFocused && pipHidden ? ' focus-call-hidden' : ''}`}
        style={boardFocused ? { left: pipPosition.x, top: pipPosition.y } : undefined}
        aria-label={ui("مكالمة الطلاب")}
      >
        {boardFocused && (
          <div className="focus-call-head">
            <div
              className="focus-call-drag"
              role="group"
              tabIndex={0}
              aria-label={ui("حرّك مكالمة الطلاب بأسهم لوحة المفاتيح أو بالسحب")}
              onKeyDown={(event) => {
                const delta = event.shiftKey ? 40 : 12;
                const directions: Record<string, [number, number]> = {
                  ArrowLeft: [-delta, 0], ArrowRight: [delta, 0], ArrowUp: [0, -delta], ArrowDown: [0, delta],
                };
                const direction = directions[event.key];
                if (direction) { event.preventDefault(); movePip(pipPosition.x + direction[0], pipPosition.y + direction[1]); }
              }}
              onPointerDown={(event) => {
                pipDrag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, startX: pipPosition.x, startY: pipPosition.y };
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={(event) => {
                const drag = pipDrag.current;
                if (drag?.pointerId === event.pointerId)
                  movePip(drag.startX + event.clientX - drag.x, drag.startY + event.clientY - drag.y);
              }}
              onPointerUp={() => { pipDrag.current = null; }}
              onPointerCancel={() => { pipDrag.current = null; }}
            >{ui("مكالمة الطلاب · اسحب للتحريك")}</div>
            {isTeacher && <button type="button" onClick={() => setPipHidden(true)} aria-label={ui("إخفاء مكالمة الطلاب")}>{ui("إخفاء")}</button>}
          </div>
        )}
        <div className="vtile vteacher">
          {teacherTrack ? (
            <CameraVideo trackRef={teacherTrack} />
          ) : (
            <div className="vph">
              <span>{ui("بانتظار المعلم…")}</span>
            </div>
          )}
          <div className="vlabel">
            <span
              className={`vmic ${teacherTrack?.participant.isMicrophoneEnabled ? 'on' : ''}`}
            ></span>
            {ui("المعلم")}
            <span className="vhost">{ui("المضيف")}</span>
          </div>
        </div>

        {isTeacher && !groupLayout && <div className="stitch-student-list-heading"><strong>{ui("الطلاب (")}{count(studentTracks.length)})</strong><span>{count(raisedHands.length)} {ui("أيدٍ مرفوعة")}</span></div>}
        {(isTeacher || isObserver || groupLayout ? studentTracks : studentTracks.filter(track => track.participant.identity === localParticipant.identity)).slice(0, groupLayout ? 8 : 4).map((track) => (
          <div key={track.participant.identity} className="vtile">
            <CameraVideo trackRef={track} />
            <div className="vlabel">
              <span className={`vmic ${track.participant.isMicrophoneEnabled ? 'on' : ''}`}></span>
              {track.participant.name ?? track.participant.identity}
            </div>
            {raisedSet.has(track.participant.identity) && (
              <span className="vhand">
                <Icon name="hand" />
              </span>
            )}
          </div>
        ))}

        {studentTracks.length > (groupLayout ? 8 : 4) && (
          <div className="vtile vmore">
            <span>+{studentTracks.length - (groupLayout ? 8 : 4)}</span>
          </div>
        )}
      </div>

      {/* ── Whiteboard area ── */}
      <div className="board-wrap">
        {!isObserver && <nav className="stitch-mode-switcher" aria-label={ui("أنشطة الحصة")}>
          <button type="button" aria-pressed={view === 'board'} onClick={() => { setView('board'); setZoom(1); }}><span className="material-symbols-outlined" aria-hidden="true">draw</span>{ui("السبورة التفاعلية")}</button>
          <button type="button" aria-pressed={view === 'content'} onClick={() => {
            if (isTeacher) { setBatchBPanel('materials'); void loadCourseContent(); }
            else if (sharedDoc) { setView('content'); setZoom(1); }
          }} disabled={!sharedDoc && !isTeacher}><span className="material-symbols-outlined" aria-hidden="true">folder_open</span>{ui("المواد التعليمية")}</button>
          {sessionId && <button type="button" onClick={() => setBatchBPanel('writing')}><span className="material-symbols-outlined" aria-hidden="true">gesture</span>{ui("الخط العربي")}</button>}
          {isTeacher && sessionId && <button type="button" onClick={() => setBatchBPanel('games')}><span className="material-symbols-outlined" aria-hidden="true">sports_esports</span>{ui("إطلاق لعبة")}</button>}
          {isTeacher && liveGame && <button type="button" onClick={() => setBatchBPanel('liveGame')}><span className="material-symbols-outlined" aria-hidden="true">monitoring</span>{ui("متابعة اللعبة")}</button>}
          {isTeacher && <button type="button" aria-pressed={!!screenTrack && view === 'screen'} onClick={() => {
            if (screenTrack) setView('screen');
            else void localParticipant.setScreenShareEnabled(true).catch(() => setClassError('تعذر مشاركة الشاشة. قد لا يدعمها متصفح الجوال.'));
          }}><span className="material-symbols-outlined" aria-hidden="true">present_to_all</span>{ui("مشاركة الشاشة")}</button>}
          <span className="stitch-draw-status">{drawPermission ? ui('صلاحية الرسم مفعّلة') : ui('صلاحية الرسم مغلقة')}</span>
        </nav>}
        {!isTeacher && liveGame && <div className="stitch-live-game-banner"><span className="material-symbols-outlined" aria-hidden="true">sports_esports</span><span>{liveGame.game.title}</span><button type="button" onClick={() => { setOpenedGameId(liveGame.id); setGameOpen(true); }}>{ui("ابدأ اللعبة")}</button></div>}
        {/* Keep daily tools visible; shapes and board management stay one tap away. */}
        {!isObserver && (
          <div className="wb-toolbar" role="toolbar" aria-label={ui("أدوات السبورة")}>
            <div className="wb-tool-row">
              {boardTool('pen', ui('قلم'), <Icon name="edit" />)}
              {boardTool('eraser', ui('ممحاة'), <Icon name="eraser" />)}
              {boardTool('text', ui('نص'), <span className="wb-text-icon" aria-hidden="true">T</span>)}
              {boardTool('select', ui('تحديد'), <Icon name="cursor" />)}
              <details className="board-tool-menu">
                <summary className={['highlighter','rectangle','circle','line'].includes(tool) ? 'on' : ''} aria-label={ui("أدوات إضافية")}>
                  <Icon name="plus" /><span>{ui("أدوات")}</span>
                </summary>
                <div className="board-tool-popover" role="group" aria-label={ui("أدوات الرسم الإضافية")}>
                  {boardTool('highlighter', ui('تظليل'), <Icon name="edit" />)}
                  {boardTool('rectangle', ui('مستطيل'), <span className="wb-shape-icon" aria-hidden="true">▭</span>)}
                  {boardTool('circle', ui('دائرة'), <span className="wb-shape-icon" aria-hidden="true">○</span>)}
                  {boardTool('line', ui('خط'), <span className="wb-shape-icon" aria-hidden="true">╱</span>)}
                </div>
              </details>
              <span className="wb-sep" aria-hidden="true" />
              <button type="button" disabled={!inkInteractive} className="wb-tool" title={ui("تراجع")} aria-label={ui("تراجع")} onClick={() => whiteboardRef.current?.undo()}>
                <Icon name="undo" /><span>{ui("تراجع")}</span>
              </button>
              <details className="board-tool-menu">
                <summary aria-label={ui("خيارات السبورة")}><Icon name="menu" /><span>{ui("خيارات")}</span></summary>
                <div className="board-tool-popover" role="group" aria-label={ui("خيارات السبورة")}>
                  <button type="button" disabled={!inkInteractive} className="wb-tool" onClick={(event) => {
                    whiteboardRef.current?.redo();
                    event.currentTarget.closest('details')?.removeAttribute('open');
                  }}>
                    <Icon name="redo" /><span>{ui("إعادة")}</span>
                  </button>
                  <button type="button" className="wb-tool" onClick={(event) => {
                    whiteboardRef.current?.exportImage();
                    event.currentTarget.closest('details')?.removeAttribute('open');
                  }}>
                    <Icon name="download" /><span>{ui("حفظ صورة")}</span>
                  </button>
                  <button type="button" disabled={!inkInteractive} className="wb-tool" onClick={() => {
                    if (window.confirm(ui('مسح جميع الرسومات؟ يمكنك التراجع بعد المسح.'))) whiteboardRef.current?.clear();
                  }}>
                    <Icon name="trash" /><span>{ui("مسح السبورة")}</span>
                  </button>
                </div>
              </details>
            </div>
            {boardFocused && <div className="stitch-focused-palette" aria-label={ui("ألوان وسُمك السبورة")}><span className="material-symbols-outlined" aria-hidden="true">format_list_numbered_rtl</span><span>{ui("ألوان الخط العربي")}</span><div className="stitch-focused-palette-controls">{PALETTE.slice(0, 4).map(shade => <button key={shade} type="button" aria-label={`${ui("لون")} ${shade}`} aria-pressed={color === shade} disabled={!inkInteractive} onClick={() => setColor(shade)} style={{ background: shade }} />)}<label>{ui("السُّمك")} <input type="range" min={1} max={20} value={lineWidth} disabled={!inkInteractive} onChange={event => setLineWidth(Number(event.target.value))} /><output>{lineWidth}px</output></label></div></div>}
          </div>
        )}

        <div className="board-stage">
          {/* Board header: what's being shared + page nav + zoom + share */}
          <div className="board-bar">
            <div className="bb-left">
              {sharedDoc ? (
                <>
                  <span className="badge-live">
                    <span className="dot"></span> {ui("معروض للطلاب")}
                  </span>
                  <span className="bb-name">{sharedDoc.name}</span>
                  <span className="bb-by">
                    <span className="bb-avatar">{teacherName.charAt(0).toUpperCase()}</span>
                    {teacherName}
                  </span>
                </>
              ) : (
                <span className="bb-name">{ui("السبورة")}</span>
              )}
            </div>

            <div className="bb-right">
              <button
                type="button"
                className="board-focus-toggle"
                aria-label={boardFocused ? ui('عرض الحصة') : ui('توسيع السبورة')}
                aria-pressed={boardFocused}
                onClick={() => {
                  if (boardFocused) {
                    setBoardFocused(false);
                    if (document.fullscreenElement === classroomRef.current) void document.exitFullscreen();
                  } else {
                    setPipHidden(false);
                    setPipPosition({ x: 12, y: 60 });
                    setBoardFocused(true);
                    if (window.innerWidth > 700) void classroomRef.current?.requestFullscreen?.().catch(() => {});
                  }
                }}
              >
                <Icon name={boardFocused ? 'close' : 'expand'} />
                <span>{boardFocused ? ui('عرض الحصة') : ui('توسيع السبورة')}</span>
              </button>
              {boardFocused && pipHidden && isTeacher && (
                <button type="button" className="board-focus-toggle" onClick={() => setPipHidden(false)}>
                  {ui("إظهار مكالمة الطلاب")}
                </button>
              )}
              {isTeacher && sharedDoc && (
                <button
                  className="stop-content-share"
                  disabled={contentBusy}
                  onClick={() => void stopSharing()}
                  title={ui("إيقاف مشاركة المحتوى")}
                >
                  <Icon name="close" />
                  <span>{ui("إيقاف المشاركة")}</span>
                </button>
              )}
              {showZoom && (
                <>
                  <button
                    className="bb-ic"
                    title={ui("تصغير")}
                    aria-label={ui("تصغير المحتوى")}
                    onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))}
                    disabled={zoom <= 1}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <circle cx="11" cy="11" r="7" />
                      <path d="M21 21l-4-4M8 11h6" />
                    </svg>
                  </button>
                  <button
                    className="bb-ic"
                    title={ui("تكبير")}
                    aria-label={ui("تكبير المحتوى")}
                    onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}
                    disabled={zoom >= 2.5}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <circle cx="11" cy="11" r="7" />
                      <path d="M21 21l-4-4M11 8v6M8 11h6" />
                    </svg>
                  </button>
                </>
              )}

              {/* PDF page controls now live inside PdfViewer itself. */}

              {isTeacher && (
                <button
                  className="bb-chip"
                  title={ui("مواد الحصة")}
                  disabled={contentBusy}
                  onClick={openShareModal}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
                  </svg>
                  {ui("مواد الحصة")}
                </button>
              )}
            </div>
          </div>

          {/* The board itself: shared content layer + transparent ink canvas on top */}
          <nav className="workspace-tabs" aria-label={ui("مساحة الحصة")}>
            <button
              aria-pressed={view === 'board'}
              onClick={() => {
                setView('board');
                setZoom(1);
              }}
            >
              {ui("السبورة")}
            </button>
            {sharedDoc && (
              <button
                aria-pressed={view === 'content'}
                onClick={() => {
                  setView('content');
                  setZoom(1);
                }}
              >
                {ui("المحتوى")}
              </button>
            )}
            {screenTrack && (
              <button
                aria-pressed={view === 'screen'}
                onClick={() => {
                  setView('screen');
                  setZoom(1);
                }}
              >
                {ui("الشاشة المشتركة")}
              </button>
            )}
            <span>{drawPermission ? ui('يمكنك الرسم') : ui('مشاهدة · اطلب إذن الرسم')}</span>
          </nav>
          <div className="board-paper">
            <div className="board-zoom" style={{ transform: `scale(${zoom})` }}>
              {/* shared content layer — sits UNDER the ink so the teacher draws on top */}
              {contentVisible && sharedDoc && (
                <div className="board-shared" style={{ pointerEvents: sharedPointer }}>
                  {sharedDoc.docType === 'youtube' ? (
                    (() => {
                      const videoId = getYouTubeId(sharedDoc.url);
                      return videoId ? (
                        <iframe
                          src={`https://www.youtube.com/embed/${videoId}`}
                          title={sharedDoc.name}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : (
                        <a
                          className="btn btn-gold"
                          href={sharedDoc.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {ui("فتح الفيديو في نافذة جديدة")}
                        </a>
                      );
                    })()
                  ) : sharedDoc.docType === 'video' ? (
                    // eslint-disable-next-line jsx-a11y/media-has-caption
                    <video src={sharedDoc.url} controls />
                  ) : sharedDoc.docType === 'image' ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={sharedDoc.url} alt={sharedDoc.name} />
                  ) : sharedDoc.docType === 'html' ? (
                    // HTML تفاعلي lesson — sandboxed so pasted markup can't
                    // touch the parent page; scripts/forms are allowed so the
                    // lesson can be interactive for both teacher and students.
                    <iframe
                      tabIndex={isObserver ? -1 : undefined}
                      srcDoc={sharedDoc.htmlContent}
                      title={sharedDoc.name}
                      sandbox="allow-scripts allow-forms"
                      style={{ width: '100%', height: '100%', border: 'none', borderRadius: 10 }}
                    />
                  ) : (
                    // PDFs render client-side with PDF.js onto a canvas. The
                    // teacher navigates pages; students follow over the data
                    // channel. Page controls live inside PdfViewer itself.
                    <PdfViewer
                      url={sharedDoc.url}
                      page={pdfPage}
                      isTeacher={isTeacher}
                      onPageChange={(p) => goPdfPage(p)}
                    />
                  )}
                </div>
              )}

              {/* ink layer — transparent fabric canvas overlaying the content */}
              <div
                className="board-ink"
                style={{
                  pointerEvents: inkInteractive ? 'auto' : 'none',
                  visibility: annotatable ? 'visible' : 'hidden',
                }}
              >
                <Whiteboard
                  ref={whiteboardRef}
                  roomId={roomId}
                  canDraw={inkInteractive}
                  tool={tool}
                  color={color}
                  lineWidth={lineWidth}
                  eraserMode={eraserMode}
                  eraserSize={eraserSize}
                  overlay={contentVisible}
                />
              </div>
            </div>

            {view === 'board' && (
              <div className="board-guide ar">
                {isObserver
                  ? ui('مشاهدة فقط · السبورة تتحدث مع المعلم')
                  : !drawPermission
                    ? ui('مشاهدة فقط · المعلم يتحكم بإذن الرسم')
                    : tool === 'text'
                      ? ui('اضغط على السبورة، اكتب النص ثم اضغط تثبيت النص أو Enter')
                      : tool === 'select'
                        ? ui('اضغط على الشكل لتحريكه أو تغيير حجمه')
                        : ui('اختر أداة ثم ارسم على السبورة')}
              </div>
            )}
            {!isObserver && contentVisible && annotatable && (
              <div className="board-guide ar">
                <Icon name="edit" /> {ui("اكتب فوق المحتوى")}
              </div>
            )}

            {view === 'screen' && screenTrack && (
              <div className="workspace-screen">
                <ParticipantTile trackRef={screenTrack} style={{ height: '100%' }} />
              </div>
            )}
            {/* shared-materials dock (teacher-only) */}
            {isTeacher && (
              <div className="board-dock">
                <span className="dock-label">{ui("خطة الحصة")}</span>
                {sessionContent.map((c) => {
                  const dt =
                    c.type === 'VIDEO' && !getYouTubeId(c.contentUrl)
                      ? 'video'
                      : detectDocType(c.contentUrl);
                  const active = sharedDoc?.url === c.contentUrl;
                  const cls =
                    dt === 'image' ? 'img' : dt === 'video' || dt === 'youtube' ? 'aud' : 'doc';
                  const label = (
                    <Icon
                      name={
                        dt === 'image'
                          ? 'file'
                          : dt === 'video' || dt === 'youtube'
                            ? 'video'
                            : 'file'
                      }
                    />
                  );
                  return (
                    <button
                      key={c.id}
                      className={`dock-item ${active ? 'on' : ''}`}
                      title={active ? `${ui("إيقاف مشاركة")} ${c.title}` : c.title}
                      onClick={() =>
                        active ? stopSharing() : shareDocument(c.contentUrl, c.title, dt)
                      }
                    >
                      <span className={`dk-ic ${cls}`}>{label}</span>
                    </button>
                  );
                })}
                <button
                  className="dock-add"
                  title={ui("مواد الحصة")}
                  disabled={contentBusy}
                  onClick={openShareModal}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Color palette + line width — right sidebar */}
        {!isObserver && (
          <div className="wb-colors" aria-label={ui("خصائص أداة السبورة")}>
            <span className="tool-caption">
              {tool === 'eraser'
                ? ui('الممحاة')
                : tool === 'text'
                  ? ui('النص')
                  : tool === 'pen'
                    ? ui('القلم · اللون والسُمك')
                    : tool === 'highlighter'
                      ? ui('التظليل · اللون والسُمك')
                      : ui('الشكل · اللون والسُمك')}
            </span>
            {tool === 'eraser' && (
              <div className="eraser-options">
                <select
                  aria-label={ui("نوع الممحاة")}
                  value={eraserMode}
                  onChange={(e) => setEraserMode(e.target.value as EraserMode)}
                >
                  <option value="object">{ui("مسح الشكل كاملًا")}</option>
                  <option value="partial">{ui("مسح جزء من الشكل")}</option>
                </select>
                {eraserMode === 'partial' && (
                  <input
                    aria-label={ui("حجم الممحاة")}
                    type="range"
                    min="8"
                    max="100"
                    value={eraserSize}
                    onChange={(e) => setEraserSize(Number(e.target.value))}
                  />
                )}
              </div>
            )}

            {tool !== 'eraser' &&
              PALETTE.map((c) => (
                <button
                  key={c}
                  className={`wb-color ${color === c ? 'on' : ''}`}
                  style={{
                    background: c,
                    boxShadow: c === '#ffffff' ? 'inset 0 0 0 1px #ccc' : undefined,
                  }}
                  onClick={() => setColor(c)}
                  aria-label={`${ui("لون")} ${c}`}
                  aria-pressed={color === c}
                  disabled={!inkInteractive}
                />
              ))}
            {tool !== 'eraser' && (
              <label className="tool-size">
                {ui("السُمك")}{' '}
                <input
                  disabled={!inkInteractive}
                  type="range"
                  min={1}
                  max={20}
                  value={lineWidth}
                  onChange={(e) => setLineWidth(Number(e.target.value))}
                  className="wb-width"
                  aria-label={ui("سُمك الخط")}
                />
                <output>{lineWidth}</output>
              </label>
            )}
          </div>
        )}
      </div>

      {boardFocused && isTeacher && <aside className="stitch-whiteboard-permissions" aria-label={ui("صلاحيات الرسم للطلاب")}><div className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-md border border-light-outline-variant/50 flex flex-col gap-gutter-sm"><h1 className="font-title text-title-md text-primary-navy dark:text-dark-on-surface">{ui("صلاحيات الرسم للطلاب")}</h1><div className="flex flex-col gap-gutter-xs">{studentTracks.map(track => {
        const allowed = permittedStudents.has(track.participant.identity);
        return <div key={track.participant.identity} className={`p-gutter-sm rounded-xl flex items-center justify-between gap-gutter-sm ${allowed ? 'bg-pastel-mint/60' : 'bg-soft-canvas'}`}><span className="font-label text-label-sm text-primary-navy truncate">{track.participant.name || track.participant.identity}</span><button type="button" onClick={() => allowed ? revokeDraw(track.participant.identity) : grantDraw(track.participant.identity)} className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${allowed ? 'bg-light-success text-light-on-success' : 'bg-soft-blue text-primary-navy'}`}>{allowed ? ui('مسموح') : ui('السماح')}</button></div>;
      })}{!studentTracks.length && <p>{ui("لا يوجد طلاب متصلون الآن.")}</p>}</div></div></aside>}

      {contentNotice && (
        <div className="classroom-notice" role="status">
          <Icon name="check" />
          <span>{ui(contentNotice)}</span>
          <button aria-label={ui("إغلاق إشعار المحتوى")} onClick={() => setContentNotice('')}>
            <Icon name="close" />
          </button>
        </div>
      )}
      {reconnecting && (
        <div role="status" style={{ color: '#fbbf24', textAlign: 'center' }}>
          {ui("نعيد الاتصال بالحصة…")}
        </div>
      )}
      {classError && (
        <PopupNotice role="alert" style={{ color: '#f87171', textAlign: 'center' }}>
          {problem(classError)} <button onClick={() => setClassError('')}>{ui("إغلاق")}</button>
        </PopupNotice>
      )}
      <StartAudio className="classroom-start-audio" label={ui("تشغيل صوت الحصة")} />
      {/* ── Room controls ── */}
      <div className="room-controls" aria-label={ui("أدوات المكالمة")}>
        {isTeacher && <ClassroomMicrophones courseId={roomId} />}
        {isObserver && (
          <span className="observer-notice" dir={dir}>
            {ui("وضع المشاهدة · بدون كاميرا أو ميكروفون أو تفاعل")}
          </span>
        )}
        {!isObserver && (
          <>
            <button
              className={`rc-btn ${!isMicrophoneEnabled ? 'rc-off' : ''}`}
              aria-pressed={isMicrophoneEnabled}
              disabled={!canSpeak}
              title={!canSpeak ? ui('ارفع يدك وانتظر إذن المعلم لتشغيل المايك') : undefined}
              onClick={() => {
                void localParticipant
                  .setMicrophoneEnabled(!isMicrophoneEnabled)
                  .catch(() =>
                    setClassError('تعذر تشغيل الميكروفون. تحقق من إذن المتصفح والجهاز.')
                  );
              }}
            >
              <CallIcon name="mic" off={!isMicrophoneEnabled} />
              <span>
                {!canSpeak
                  ? ui('المايك مقفول من المعلم')
                  : isMicrophoneEnabled
                    ? ui('كتم الصوت')
                    : ui('تشغيل الصوت')}
              </span>
            </button>

            <button
              className={`rc-btn ${!isCameraEnabled ? 'rc-off' : ''}`}
              aria-pressed={isCameraEnabled}
              onClick={() => {
                void localParticipant
                  .setCameraEnabled(!isCameraEnabled)
                  .catch(() => setClassError('تعذر تشغيل الكاميرا. تحقق من إذن المتصفح والجهاز.'));
              }}
            >
              <CallIcon name="camera" off={!isCameraEnabled} />
              <span>{isCameraEnabled ? ui('إيقاف الكاميرا') : ui('تشغيل الكاميرا')}</span>
            </button>

            <details className="call-more">
              <summary>
                <Icon name="menu" />
                <span>{ui("المزيد")}</span>
              </summary>
              <div className="call-more-menu">
                {' '}
                {isTeacher && (
                  <button
                    className="rc-btn"
                    onClick={() => {
                      void localParticipant
                        .setScreenShareEnabled(!localParticipant.isScreenShareEnabled)
                        .catch(() =>
                          setClassError('تعذر مشاركة الشاشة. قد لا يدعمها متصفح الجوال.')
                        );
                    }}
                  >
                    <CallIcon name="screen" />
                    <span>{ui("الشاشة")}</span>
                  </button>
                )}{' '}
                {/* Students: رفع اليد sends a data-channel message to the teacher */}
                {!isTeacher && (
                  <button className="rc-btn" onClick={handleRaiseHand}>
                    <CallIcon name="hand" />
                    <span>{ui("رفع اليد")}</span>
                  </button>
                )}
                {/* Teacher: open the drawing-permission picker */}
                {isTeacher && (
                  <button className="rc-btn" onClick={() => setShowPermPicker(true)}>
                    <CallIcon name="draw" />
                    <span>{ui("إذن الرسم")}</span>
                  </button>
                )}
                {isTeacher && <button className="rc-btn" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); setShowParticipants(true); }}><Icon name="menu" /><span>{ui("المشاركون والصلاحيات")}</span></button>}
                <button className="rc-btn" onClick={() => handleReaction('\u{1f44d}')}>
                  <CallIcon name="react" />
                  <span>{ui("تفاعل")}</span>
                </button>
              </div>
            </details>
          </>
        )}

        {isTeacher ? (
          <button type="button" disabled={endingClass} onClick={() => setShowEndModal(true)} aria-label={endingClass ? ui('جارٍ الإنهاء…') : ui('إنهاء الحصة للجميع')} className="rc-btn rc-leave">
            <CallIcon name="leave" />
            <span>{endingClass ? ui('جارٍ الإنهاء…') : ui(dir === 'ltr' ? 'إنهاء الحصة' : 'إنهاء الحصة للجميع')}</span>
          </button>
        ) : (
          <DisconnectButton onClick={onLeave} className="rc-btn rc-leave">
            <CallIcon name="leave" />
            <span>{ui("مغادرة")}</span>
          </DisconnectButton>
        )}
      </div>

      {isTeacher && showParticipants && <ClassroomParticipants courseId={roomId} onClose={() => setShowParticipants(false)} />}
      {isTeacher && showEndModal && <div role="presentation" className="fixed inset-0 z-[90] min-h-[1024px] bg-primary-navy flex items-center justify-center p-page-margin" onClick={event => { if (event.target === event.currentTarget && !endingClass) setShowEndModal(false); }}><section role="dialog" aria-modal="true" aria-labelledby="end-class-title" dir={dir} className="w-full max-w-[560px] bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-xl border border-light-outline-variant/50 shadow-xl text-center flex flex-col items-center gap-gutter-lg"><div className="w-full flex items-center gap-gutter-sm text-start"><span className="w-14 h-14 shrink-0 rounded-full bg-light-error-container text-light-error flex items-center justify-center" aria-hidden="true"><CallIcon name="leave" /></span><div><h1 id="end-class-title" className="font-headline text-headline-md text-primary-navy dark:text-dark-on-surface">{ui("إنهاء الحصة للجميع؟")}</h1><p className="font-body text-body-md text-light-on-surface-variant">{ui("سيتم إغلاق الفصل المباشر لجميع الطلاب وأولياء الأمور المراقبين.")}</p></div></div><div className="grid grid-cols-3 gap-gutter-sm w-full">{[[ui("مدة الحصة"), endPreview?.startedAt ? `${Math.max(0, Math.round((new Date(endPreview.serverTime).getTime() - new Date(endPreview.startedAt).getTime()) / 60000))} ${ui("دقيقة")}` : "—"], [ui("المشاركون"), endPreview ? `${endPreview.participants} ${ui("طلاب")}` : "—"], [ui("الأنشطة المكتملة"), endPreview ? `${endPreview.completedActivities} ${ui("أنشطة")}` : "—"]].map(([label, value]) => <div key={label} className="rounded-2xl bg-soft-canvas p-gutter-sm flex flex-col gap-gutter-xs"><span className="font-label text-label-sm">{label}</span><strong className="font-title text-title-md text-primary-navy">{value}</strong></div>)}</div><div className="w-full flex flex-col sm:flex-row gap-gutter-sm"><button type="button" disabled={endingClass} onClick={() => void finishClass()} className="flex-1 min-h-12 px-gutter-lg rounded-full bg-light-error text-light-on-error font-label text-label-lg">{endingClass ? ui('جارٍ الإنهاء…') : ui('إنهاء الحصة للجميع')}</button><button type="button" disabled={endingClass} onClick={() => setShowEndModal(false)} className="flex-1 min-h-12 px-gutter-lg rounded-full bg-soft-blue text-primary-navy font-label text-label-lg">{ui("إلغاء والعودة للفصل")}</button></div></section></div>}

      {/* ── Floating emoji reactions ── */}
      {reactions.map((r) => (
        <div key={r.id} className="reaction-float" style={{ left: `${r.x}%`, bottom: '90px' }}>
          <Icon name={reactionIcons[r.emoji] ?? 'thumbsUp'} size={40} />
        </div>
      ))}

      {/* ── Share Document modal (teacher-only) ── */}
      {isTeacher && showShareModal && (
        <div
          className="modal-bg"
          onClick={(e) => {
            if (!contentBusy && e.target === e.currentTarget) setShowShareModal(false);
          }}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-modal-title"
          >
            <div className="modal-head">
              <div>
                <h3 id="share-modal-title">{ui("مواد هذه الحصة")}</h3>
              </div>
              <button
                className="modal-x"
                disabled={contentBusy}
                aria-label={ui("إغلاق إضافة المحتوى")}
                onClick={() => setShowShareModal(false)}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>

            {/* Tab switcher */}
            <div className="share-tabs">
              {(
                [
                  ['plan', ui('خطة الحصة')],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`btn btn-sm ${shareTab === key ? 'btn-gold' : 'btn-outline'}`}
                  disabled={contentBusy}
                  onClick={() => {
                    setShareTab(key);
                    setShareError('');
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="modal-body">
              {(shareTab === 'content' || shareTab === 'plan') && (
                <div className="field">
                  <label>
                    {shareTab === 'plan'
                      ? ui('مواد هذه الحصة حسب ترتيب الإدارة')
                      : ui('كل مواد منهج الدورة')}
                  </label>
                  {contentLoading ? (
                    <p role="status">{ui("جارٍ تحميل مواد الدورة…")}</p>
                  ) : (shareTab === 'plan' ? planLoadError : contentLoadError) ? (
                    <PopupNotice role="alert">
                      <p>{ui(shareTab === 'plan' ? planLoadError : contentLoadError)}</p>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => void loadCourseContent()}
                      >
                        {ui("إعادة تحميل المواد")}
                      </button>
                    </PopupNotice>
                  ) : (shareTab === 'plan' ? sessionContent : courseContent).length === 0 ? (
                    <p style={{ fontSize: 13, color: 'var(--ink-3)' }}>
                      {shareTab === 'plan'
                        ? ui('لم تخصص الإدارة مواد لهذه الحصة بعد. اطلب إضافتها قبل استخدامها.')
                        : ui('لا توجد ملفات في الدورة بعد.')}
                    </p>
                  ) : (
                    <div className="share-list">
                      {(shareTab === 'plan' ? sessionContent : courseContent).map((c, index) => {
                        const docType =
                          c.type === 'VIDEO' && !getYouTubeId(c.contentUrl)
                            ? 'video'
                            : detectDocType(c.contentUrl);
                        const icon =
                          docType === 'youtube' || docType === 'video' ? (
                            <>
                              <Icon name="video" />
                            </>
                          ) : docType === 'image' ? (
                            <>
                              <Icon name="file" />
                            </>
                          ) : (
                            <>
                              <Icon name="file" />
                            </>
                          );
                        return (
                          <button
                            key={c.id}
                            type="button"
                            className="share-list-item"
                            disabled={contentBusy}
                            onClick={() => shareDocument(c.contentUrl, c.title, docType)}
                          >
                            {icon} {shareTab === 'plan' ? `${index + 1}. ` : ''}
                            {c.title}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {shareTab === 'file' && (
                <div className="field">
                  <label htmlFor="class-file">{ui("PDF أو صورة أو HTML")}</label>
                  <input
                    id="class-file"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.svg,.html,.htm"
                    disabled={contentBusy}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void uploadFile(file);
                      e.target.value = '';
                    }}
                  />
                  <p role="status">
                    {uploading
                      ? ui('جارٍ رفع الملف ومشاركته…')
                      : ui('حتى 10 ميجابايت. HTML حتى 32 ألف حرف.')}
                  </p>
                </div>
              )}
              {shareTab === 'url' && (
                <>
                  <div className="field">
                    <label htmlFor="doc-url">{ui("رابط PDF أو صورة أو فيديو يوتيوب")}</label>
                    <input
                      id="doc-url"
                      className="input"
                      type="text"
                      placeholder="https://…"
                      value={manualUrl}
                      onChange={(e) => setManualUrl(e.target.value)}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="doc-name">
                      {ui("اسم المحتوى")}{' '}
                      <span className="muted" style={{ fontSize: 12 }}>
                        {ui("(اختياري)")}
                      </span>
                    </label>
                    <input
                      id="doc-name"
                      className="input"
                      type="text"
                      placeholder={ui("مثال: ورقة التدريب")}
                      value={manualName}
                      onChange={(e) => setManualName(e.target.value)}
                    />
                  </div>
                </>
              )}

              {shareTab === 'html' && (
                <>
                  <div className="field">
                    <label htmlFor="html-content">{ui("درس HTML")}</label>
                    <textarea
                      id="html-content"
                      className="input"
                      rows={8}
                      placeholder={ui("الصق محتوى درس HTML هنا…")}
                      value={htmlContent}
                      onChange={(e) => setHtmlContent(e.target.value)}
                      style={{
                        height: 'auto',
                        minHeight: 160,
                        padding: '12px 16px',
                        fontFamily: 'monospace',
                        fontSize: 13,
                      }}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="html-name">
                      {ui("اسم المحتوى")}{' '}
                      <span className="muted" style={{ fontSize: 12 }}>
                        {ui("(اختياري)")}
                      </span>
                    </label>
                    <input
                      id="html-name"
                      className="input"
                      type="text"
                      placeholder={ui("مثال: نشاط تفاعلي")}
                      value={manualName}
                      onChange={(e) => setManualName(e.target.value)}
                    />
                  </div>
                </>
              )}

              {sharing && <p role="status">{ui("جارٍ مشاركة المحتوى مع الطلاب…")}</p>}
              {shareError && (
                <PopupNotice role="alert" className="auth-error">
                  {problem(shareError)}
                </PopupNotice>
              )}
            </div>

            <div className="modal-foot">
              <button
                className="btn btn-outline"
                type="button"
                disabled={contentBusy}
                onClick={() => setShowShareModal(false)}
              >
                {ui("إلغاء")}
              </button>
              {shareTab === 'url' && (
                <button
                  className="btn btn-gold"
                  type="button"
                  disabled={contentBusy}
                  onClick={handleShareUrl}
                >
                  {ui("مشاركة")}
                </button>
              )}
              {shareTab === 'html' && (
                <button
                  className="btn btn-gold"
                  type="button"
                  disabled={contentBusy}
                  onClick={handleShareHtml}
                >
                  {ui("مشاركة")}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Page shell — fetches LiveKit token then mounts the room ─────────────────

export default function ClassroomPage() {
  const { ui, dir, problem } = useClassroomLabels();
  const params = useParams();
  const router = useRouter();
  const roomId = params.roomId as string;
  const { user, status } = useAuth();
  const isObserver = user?.role === 'PARENT' || user?.role === 'ADMIN';
  const [lesson, setLesson] = useState<LessonInfo | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    authFetch('/api/sessions/upcoming', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) return;
        const json = await res.json();
        if (controller.signal.aborted) return;
        const matches = (json.data as LessonInfo[]).filter((item) => item.courseId === roomId);
        setLesson(matches.find((item) => item.status === 'LIVE') ?? matches[0] ?? null);
      })
      .catch(() => {
        /* Session details are optional; joining stays available. */
      });
    return () => controller.abort();
  }, [roomId]);

  const [token, setToken] = useState<string | null>(null);
  const reconnectAttempts = useRef(0);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [livekitUrl, setLivekitUrl] = useState('');
  const [choices, setChoices] = useState<LocalUserChoices | null>(null);
  const [error, setError] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [waitingMessage, setWaitingMessage] = useState('');
  const [staleClass, setStaleClass] = useState(false);
  const [recoveringClass, setRecoveringClass] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [exit, setExit] = useState<'left' | 'ended' | 'removed' | null>(null);

  useEffect(() => {
    if (!choices || exit) return;
    if (!user) {
      router.push('/login');
      return;
    }
    const currentRole = user.role.toLowerCase();
    setRole(currentRole);

    const controller = new AbortController();
    let active = true;
    fetch(
      `${API_URL}/api/sessions/${currentRole === 'teacher' ? 'create' : ['parent', 'admin'].includes(currentRole) ? 'observe' : 'join'}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ roomName: roomId }),
        signal: controller.signal,
      }
    )
      .then(async (res) => {
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          if (currentRole === 'student' && res.status === 409) {
            setError('');
            setWaiting(true);
            return;
          }
          const oldRoom = currentRole === 'teacher' && res.status === 409 &&
            json.error === 'This class has ended; start a new scheduled session';
          setStaleClass(oldRoom);
          setError(
            res.status === 409
              ? currentRole === 'teacher'
                ? oldRoom
                  ? 'انقطع اتصال الحصة القديمة وبقيت مسجّلة مباشرة. أنهِ الجلسة العالقة، ثم حدّد حصة جديدة من الإدارة.'
                  : 'لا توجد حصة مباشرة. حدّد موعدًا جديدًا من إدارة الأكاديمية ثم ابدأ الحصة من صفحة المعلم.'
                : 'الحصة غير مباشرة الآن. انتظر بدء المعلم للحصة ثم أعد المحاولة.'
              : res.status === 503
                ? 'الحصة غير متاحة مؤقتًا. أعد المحاولة لاحقًا أو تواصل مع الأكاديمية.'
                : res.status === 403
                  ? 'هذا الحساب ليس مسجّلًا في هذه الحصة. ارجع إلى صفوفك وتأكد من الدورة.'
                  : 'تعذر دخول الحصة. أعد المحاولة أو تواصل مع الأكاديمية.'
          );
          return;
        }
        setStaleClass(false);
        setWaiting(false);
        setToken(json.data.token);
        setLivekitUrl(json.data.livekitUrl);
      })
      .catch((err) => {
        if (!active || err.name === 'AbortError') return;
        setError('تعذر الاتصال بالخادم. تحقق من الإنترنت وأعد المحاولة.');
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [roomId, router, choices, attempt, exit, user]);

  useEffect(() => {
    if (!waiting || exit || user?.role !== 'STUDENT') return;
    let active = true;
    const check = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const response = await authFetch(`/api/sessions/readiness/${roomId}`, { cache: 'no-store' });
        if (!active) return;
        if (response.status === 403 || response.status === 401) {
          setWaiting(false);
          setError('انتهى وصولك لهذه الحصة. ارجع إلى صفوفك.');
          return;
        }
        if (!response.ok) return;
        const result = await response.json();
        setWaitingMessage(result.data?.status === 'UNAVAILABLE'
          ? 'لا توجد حصة مجدولة متاحة الآن. يمكنك العودة إلى صفوفك.'
          : 'ننتظر المعلم لفتح الفصل. ستدخل تلقائيًا عند بدء الحصة.');
        if (result.data?.status === 'LIVE') {
          setWaiting(false);
          setAttempt(value => value + 1);
        }
      } catch { /* A transient network failure does not cancel the waiting room. */ }
    };
    const timer = window.setInterval(() => void check(), 4000);
    const visible = () => { if (document.visibilityState === 'visible') void check(); };
    document.addEventListener('visibilitychange', visible);
    void check();
    return () => { active = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', visible); };
  }, [waiting, exit, user?.role, roomId]);

  const goDashboard = useCallback(() => {
    router.push(user ? `/${user.role.toLowerCase()}` : '/login');
  }, [router, user]);

  const handleLeave = useCallback(() => setExit((value) => value ?? 'left'), []);
  const handleEnd = useCallback(() => setExit('ended'), []);

  function retryJoin() {
    setToken(null);
    setError('');
    setStaleClass(false);
    setAttempt((value) => value + 1);
  }

  async function endStaleClass() {
    if (recoveringClass) return;
    setRecoveringClass(true);
    try {
      const response = await authFetch('/api/sessions/end', {
        method: 'POST',
        body: JSON.stringify({ roomName: roomId }),
      });
      if (!response.ok) throw new Error('Recovery failed');
      setExit('ended');
    } catch {
      setError('تعذر إنهاء الجلسة العالقة. أعد المحاولة أو تواصل مع الإدارة.');
    } finally {
      setRecoveringClass(false);
    }
  }

  const handleDisconnected = useCallback(
    (reason?: DisconnectReason) => {
      if (reason === DisconnectReason.CLIENT_INITIATED) {
        handleLeave();
        return;
      }
      if (reason === DisconnectReason.ROOM_DELETED || reason === DisconnectReason.ROOM_CLOSED) {
        setExit('ended');
        return;
      }
      if (reason === DisconnectReason.PARTICIPANT_REMOVED) {
        void authFetch('/api/sessions/upcoming', { cache: 'no-store' }).then(async response => {
          if (!response.ok) throw new Error('Unable to verify classroom state');
          const result = await response.json();
          setExit(Array.isArray(result.data) && result.data.some((item: { courseId: string; status: string }) => item.courseId === roomId && item.status === 'LIVE') ? 'removed' : 'ended');
        }).catch(() => setExit('removed'));
        return;
      }
      if (reason !== DisconnectReason.DUPLICATE_IDENTITY && reconnectAttempts.current < 3) {
        reconnectAttempts.current += 1;
        setError('انقطع الاتصال. نحاول إعادتك إلى الحصة تلقائيًا…');
        reconnectTimer.current = setTimeout(() => {
          setToken(null);
          setAttempt(value => value + 1);
        }, 1000 * reconnectAttempts.current);
        return;
      }
      setError(
        reason === DisconnectReason.DUPLICATE_IDENTITY
          ? 'تم فتح الحصة بحسابك في جهاز أو نافذة أخرى. أغلقها هناك قبل إعادة الدخول.'
          : 'انقطع الاتصال بالحصة. تحقق من الإنترنت ثم أعد الدخول.'
      );
    },
    [handleLeave, roomId]
  );
  useEffect(() => () => { if (reconnectTimer.current) clearTimeout(reconnectTimer.current); }, []);
  useEffect(() => { if (exit && reconnectTimer.current) clearTimeout(reconnectTimer.current); }, [exit]);
  // A provider disconnect event can be delayed or arrive with an unexpected
  // reason. The API's committed session state is the fallback source of truth:
  // unmounting LiveKitRoom also stops the student's camera and microphone.
  useEffect(() => {
    if (!token || exit || role === 'teacher') return;
    const controller = new AbortController();
    let checking = false;
    const checkEnded = async () => {
      if (checking) return;
      checking = true;
      try {
        const response = await authFetch('/api/sessions/upcoming', {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!response.ok || controller.signal.aborted) return;
        const { data } = await response.json();
        if (
          !controller.signal.aborted &&
          Array.isArray(data) &&
          !data.some((session: { courseId: string; status: string }) => session.courseId === roomId && session.status === 'LIVE')
        ) setExit('ended');
      } catch {
        // A network error is not evidence that the teacher ended the class.
      } finally {
        checking = false;
      }
    };
    const timer = window.setInterval(() => void checkEnded(), 4000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void checkEnded();
    };
    document.addEventListener('visibilitychange', onVisible);
    void checkEnded();
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [token, exit, role, roomId]);
  const handleRoomError = useCallback(
    () => setError('تعذر الاتصال بالحصة. تحقق من الإنترنت وأعد الدخول.'),
    []
  );
  const cameraCapture = useMemo(
    () => (!isObserver && choices?.videoEnabled ? { deviceId: choices.videoDeviceId } : false),
    [isObserver, choices?.videoEnabled, choices?.videoDeviceId]
  );
  const audioCapture = useMemo(
    () =>
      role === 'teacher' && choices?.audioEnabled ? { deviceId: choices.audioDeviceId } : false,
    [role, choices?.audioEnabled, choices?.audioDeviceId]
  );

  if (exit === 'ended' && (role === 'student' || role === 'teacher'))
    return <ClassroomCompletion courseId={roomId} role={role} />;

  if (exit)
    return (
      <main className="midad classroom-lobby" dir={dir}>
        <section className="lobby-state classroom-exit">
          <div className="exit-icon">
            <Icon name={exit === 'removed' ? 'warning' : 'check'} size={30} />
          </div>
          <h1>
            {exit === 'ended'
              ? ui('انتهت الحصة')
              : exit === 'removed'
                ? ui('تم إغلاق دخولك للحصة')
                : ui('غادرت الحصة')}
          </h1>
          <p>
            {exit === 'ended'
              ? ui('شكرًا لمشاركتك. يمكنك متابعة مواد الدورة من لوحة التحكم.')
              : exit === 'removed'
                ? ui('تواصل مع المعلم إذا كنت تحتاج العودة. يمكنك الرجوع إلى صفوفك الآن.')
                : isObserver
                  ? ui('انتهت المشاهدة. يمكنك العودة ما دامت الحصة مستمرة.')
                  : ui('تم قطع اتصالك بالكاميرا والميكروفون. يمكنك العودة ما دامت الحصة مستمرة.')}
          </p>
          {lesson && <strong>{lesson.title}</strong>}
          <div className="exit-actions">
            <button className="btn btn-gold" onClick={goDashboard}>
              {ui("الرجوع للوحة التحكم")}
            </button>
            {exit === 'left' && (
              <button
                className="btn btn-outline"
                onClick={() => {
                  setChoices(null);
                  setToken(null);
                  setError('');
                  setExit(null);
                }}
              >
                {isObserver ? ui('العودة للمشاهدة') : ui('العودة لتجهيز الحصة')}
              </button>
            )}
            {role === 'student' && (
              <Link
                className="btn btn-gold"
                href={`/student/homework${lesson?.id ? '/' + lesson.id : ''}`}
              >
                {ui("واجب الحصة")}
              </Link>
            )}
            {role === 'teacher' && (
              <Link
                className="btn btn-gold"
                href={`/teacher/reports?course=${encodeURIComponent(roomId)}`}
              >
                {ui("كتابة تقارير الطلاب")}
              </Link>
            )}
            {!isObserver && (
              <Link className="btn btn-outline" href={`/courses/${roomId}/lessons`}>
                {ui("مواد الدورة")}
              </Link>
            )}
          </div>
        </section>
      </main>
    );

  if (error) {
    return (
      <main dir={dir} className="midad min-h-screen bg-light-surface dark:bg-dark-surface flex items-center justify-center p-page-margin">
        <article className="w-full max-w-[560px] bg-light-error-container/30 rounded-2xl p-gutter-lg border border-light-error/40 flex flex-col gap-gutter-sm text-start">
          <span className="self-start px-gutter-sm py-0.5 rounded-full bg-light-error text-light-on-error font-label text-label-sm">{ui("حالة الاتصال")}</span>
          <h1 className="font-title text-title-md text-light-on-error-container">{ui("تعذر دخول الفصل الآن")}</h1>
          <p role="alert" className="font-body text-body-md text-light-on-error-container">{problem(error)}</p>
          <button className="min-h-11 px-gutter-md rounded-full bg-primary-gold text-deep-navy font-label text-label-md" onClick={retryJoin}>{ui("إعادة دخول الحصة")}</button>
          {staleClass && role === 'teacher' && (
            <button className="min-h-11 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-md" disabled={recoveringClass} onClick={() => void endStaleClass()}>
              {recoveringClass ? ui('جارٍ إنهاء الجلسة…') : ui('إنهاء الجلسة العالقة')}
            </button>
          )}
          <button className="min-h-11 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-md" onClick={goDashboard}>
            {ui("الرجوع للوحة التحكم")}
          </button>
        </article>
      </main>
    );
  }

  if (status === 'loading')
    return (
      <main className="midad classroom-lobby">
        <p role="status">{ui("جارٍ تحميل الحساب…")}</p>
      </main>
    );
  if (!choices && isObserver)
    return (
      <main className="midad classroom-lobby" dir={dir}>
        <section className="lobby-state">
          <Icon name="eye" size={36} />
          <h1>{user.role === 'ADMIN' ? ui('مراقبة الحصة') : ui('مشاهدة حصة طفلك')}</h1>
          <p>
            {ui("يمكنك متابعة صوت الحصة والكاميرا والمحتوى والسبورة. دخولك للمشاهدة فقط، بدون كاميرا أو ميكروفون أو تفاعل.")}
          </p>
          <button
            className="btn btn-gold"
            onClick={() =>
              setChoices({
                audioEnabled: false,
                videoEnabled: false,
                audioDeviceId: '',
                videoDeviceId: '',
                username: user.name,
              })
            }
          >
            {ui("دخول للمشاهدة")}
          </button>
          <button className="btn btn-outline" onClick={goDashboard}>
            {user.role === 'ADMIN' ? ui('الرجوع لإدارة الأكاديمية') : ui('الرجوع لصفحة ولي الأمر')}
          </button>
        </section>
      </main>
    );
  if (!choices)
    return (
      <ClassroomLobby
        lesson={lesson}
        name={user?.name || ui('مشارك')}
        onJoin={setChoices}
        onBack={goDashboard}
      />
    );

  if (waiting && user?.role === 'STUDENT')
    return <ClassroomWaitingRoom
      name={user.name}
      lesson={lesson}
      choices={choices}
      onLeave={goDashboard}
      onRetry={() => setAttempt(value => value + 1)}
      message={ui(waitingMessage)}
    />;

  if (!token) {
    return (
      <div
        className="midad classroom-lobby"
        style={{ alignItems: 'center', justifyContent: 'center' }}
      >
        <div className="lobby-state">
          <div
            aria-hidden="true"
            className="animate-spin"
            style={{
              width: 32,
              height: 32,
              border: '2px solid #e7d8b9',
              borderTopColor: '#c9922a',
              borderRadius: '50%',
              margin: '0 auto 12px',
            }}
          />
          <p style={{ fontSize: 14, color: '#60728a' }}>{ui("جارٍ دخول الحصة…")}</p>
          <button
            className="btn btn-outline"
            onClick={() => {
              setChoices(null);
              setToken(null);
              setError('');
            }}
          >
            {isObserver ? ui('العودة للمشاهدة') : ui('العودة لتجهيز الأجهزة')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <LiveKitRoom
      key={attempt}
      serverUrl={livekitUrl}
      token={token}
      connect
      options={CLASSROOM_MEDIA_OPTIONS}
      video={cameraCapture}
      audio={audioCapture}
      onDisconnected={handleDisconnected}
      onConnected={() => { reconnectAttempts.current = 0; setError(''); }}
      onError={handleRoomError}
      style={{ height: '100dvh' }}
    >
      <ClassroomContent
        title={lesson?.title}
        sessionId={lesson?.id}
        roomId={roomId}
        isTeacher={role === 'teacher'}
        isObserver={isObserver}
        individual={!!lesson?.individualStudentId}
        onLeave={handleLeave}
        onEnd={handleEnd}
      />
    </LiveKitRoom>
  );
}
