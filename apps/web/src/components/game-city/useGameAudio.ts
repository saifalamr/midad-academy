import {instructional} from './AdventureArt';
import { useCallback, useEffect, useRef, useState } from 'react';

export function useGameAudio(itemId: string | undefined, english: boolean) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [volume, setVolume] = useState(1);
  const [heard, setHeard] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'ended' | 'failed' | 'muted'>(
    'idle'
  );
  const stop = useCallback(() => {
    const previous = audio.current;
    audio.current = null;
    previous?.pause();
    setState('idle');
  }, []);
  useEffect(() => stop, [itemId, stop]);
  const play = (url?: string | null, slow = false) => {
    stop();
    if (!url) return;
    if (localStorage.getItem('midad-game-audio-enabled') === 'false') {
      setState('muted');
      return;
    }
    const clip = new Audio();
    audio.current = clip;
    clip.volume = volume;
    clip.playbackRate = slow ? 0.75 : 1;
    setState('loading');
    const failed = () => {
      if (audio.current === clip) setState('failed');
    };
    clip.onerror = failed;
    clip.onplaying = () => {
      if (audio.current === clip) setState('playing');
    };
    clip.onended = () => {
      if (audio.current !== clip) return;
      setState('ended');
      setHeard(itemId ?? '');
    };
    instructional(clip)
    clip.src = url;
    void clip.play().catch(failed);
  };
  const labels = english
    ? {
        idle: '',
        loading: 'Loading audio…',
        playing: 'Playing',
        ended: 'Playback finished',
        failed: 'Recording unavailable. Try again.',
        muted: 'Audio muted. Enable sound in Pause.',
      }
    : {
        idle: '',
        loading: 'جارٍ تحميل الصوت…',
        playing: 'جارٍ التشغيل',
        ended: 'انتهى التشغيل',
        failed: 'التسجيل غير متاح. أعد المحاولة.',
        muted: 'الصوت مكتوم. فعّله من شاشة الإيقاف.',
      };
  return {
    play,
    stop,
    heard: !!itemId && heard === itemId,
    playing:state==='playing',label: labels[state],
    volume,
    change: (value: number) => {
      setVolume(value);
      if (audio.current) audio.current.volume = value;
    },
  };
}
