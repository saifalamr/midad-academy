import type { ReactNode } from 'react';

const drawings: Record<string, ReactNode> = {
  star: <path d="m12 2 3 6.2 6.8 1-4.9 4.8 1.2 6.8L12 17.6l-6.1 3.2 1.2-6.8-4.9-4.8 6.8-1L12 2Z" />,
  rocket_launch: <><path d="M5 15c2-7 6-10 14-11-1 8-4 12-11 14l-3-3Z"/><path d="m9 11 4 4M5 15l-2 5 5-2"/></>,
  quiz: <><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 2-2.5 2.5-2.5 4.5M12 17h.01"/></>,
  video_chat: <><rect x="3" y="5" width="14" height="14" rx="2"/><path d="m17 10 4-3v10l-4-3"/></>,
  sports_esports: <><path d="M7 8h10a4 4 0 0 1 3.8 3l1 5a2 2 0 0 1-3 2l-3-2H8l-3 2a2 2 0 0 1-3-2l1-5A4 4 0 0 1 7 8Z"/><path d="M7 11v4m-2-2h4m7-1h.01M18 14h.01"/></>,
  route: <><circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/><path d="M7 19h6a4 4 0 0 0 0-8H11a4 4 0 0 1 0-8h6"/></>,
  pets: <><circle cx="6" cy="8" r="1"/><circle cx="10" cy="5" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="19" cy="8" r="1"/><path d="M12 11c-2 0-5 3-5 5a3 3 0 0 0 4 3c1-.4 1-.4 2 0a3 3 0 0 0 4-3c0-2-3-5-5-5Z"/></>,
  chat: <path d="M4 4h16v12H8l-4 4V4Z"/>,
  expand_more: <path d="m5 9 7 7 7-7"/>,
};

export default function StitchIcon({ name, className = '' }: { name: string; className?: string }) {
  return <svg className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{drawings[name]}</svg>;
}
