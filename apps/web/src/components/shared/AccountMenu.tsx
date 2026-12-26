'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '../AuthProvider';
import { useLanguage } from './LanguageProvider';

const paths = {
  ADMIN: ['/account', '/admin?screen=security'],
  TEACHER: ['/account', '/teacher/security'],
  PARENT: ['/parent/settings', '/parent/settings#security'],
  STUDENT: ['/student/profile', '/student/profile?settings=security'],
};

export default function AccountMenu({
  children,
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  const { user, logout } = useAuth();
  const { english, dir } = useLanguage();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  if (!user) return null;
  const [account, security] = paths[user.role];
  const label = english ? 'Account menu' : 'قائمة الحساب';
  const item =
    'flex items-center w-full min-h-11 rounded-xl px-3 text-start hover:bg-soft-blue focus-visible:bg-soft-blue dark:hover:bg-dark-surface-container-high dark:focus-visible:bg-dark-surface-container-high';
  return (
    <div
      ref={root}
      dir={dir}
      className="relative shrink-0"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={label}
        onClick={() => setOpen(!open)}
        className={
          className ??
          'w-10 h-10 inline-flex items-center justify-center rounded-full bg-primary-gold text-deep-navy font-bold'
        }
      >
        {children ?? user.name.charAt(0)}
      </button>
      {open && (
        <div
          role="navigation"
          id={id}
          aria-label={label}
          className="absolute end-0 top-full mt-2 z-50 w-52 p-2 rounded-2xl shadow-xl bg-white text-primary-navy dark:bg-dark-surface-container dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-sm"
        >
          <Link prefetch={false} className={item} href={account} onClick={() => setOpen(false)}>
            {english ? 'Account settings' : 'إعدادات الحساب'}
          </Link>
          <Link prefetch={false} className={item} href={security} onClick={() => setOpen(false)}>
            {english ? 'Security settings' : 'إعدادات الأمان'}
          </Link>
          <button
            type="button"
            className={item}
            onClick={async () => {
              setOpen(false);
              trigger.current?.focus();
              if (await logout()) router.replace('/login');
            }}
          >
            {english ? 'Sign out' : 'تسجيل الخروج'}
          </button>
        </div>
      )}
    </div>
  );
}
