'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

interface AppMenuProps {
  open: boolean;
  onClose: () => void;
}

export function AppMenu({ open, onClose }: AppMenuProps) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('tripmate-theme') : null;
    if (saved === 'dark') {
      document.documentElement.dataset.theme = 'dark';
      document.body.classList.add('dark');
      setDark(true);
    }
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    if (next) {
      document.documentElement.dataset.theme = 'dark';
      document.body.classList.add('dark');
      localStorage.setItem('tripmate-theme', 'dark');
    } else {
      delete document.documentElement.dataset.theme;
      document.body.classList.remove('dark');
      localStorage.setItem('tripmate-theme', 'light');
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Navigation menu"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(10, 26, 18, 0.45)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        justifyContent: 'flex-start',
      }}
    >
      <nav
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(290px, 82vw)',
          height: '100%',
          background: 'var(--card, #ffffff)',
          color: 'var(--ink, #143323)',
          padding: '20px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          boxShadow: '0 12px 36px rgba(0,0,0,0.22)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <strong style={{ fontSize: 20, letterSpacing: '-0.02em' }}>Tripmate</strong>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            style={{
              width: 34,
              height: 34,
              borderRadius: 999,
              border: '1px solid rgba(20,51,35,0.14)',
              background: 'transparent',
              color: 'inherit',
              fontSize: 18,
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        {[
          { href: '/planner', label: 'AI Trip Planner', icon: '🧭' },
          { href: '/trip/trip_001', label: 'Map Explorer', icon: '🗺️' },
          { href: '/dashboard', label: 'Saved Trips', icon: '🗂️' },
          { href: '/destinations', label: 'Destinations', icon: '📍' },
          { href: '/explorer-3d', label: '3D Globe', icon: '🌍' },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={onClose}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '12px 14px',
              borderRadius: 14,
              textDecoration: 'none',
              color: 'inherit',
              fontWeight: 600,
              fontSize: 15,
              background: 'rgba(116, 198, 122, 0.12)',
            }}
          >
            <span aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
          </Link>
        ))}

        <div style={{ marginTop: 'auto', paddingTop: 14, borderTop: '1px solid rgba(20,51,35,0.12)' }}>
          <button
            type="button"
            onClick={toggleTheme}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 14px',
              borderRadius: 14,
              border: '1px solid rgba(20,51,35,0.16)',
              background: 'transparent',
              color: 'inherit',
              fontWeight: 600,
              fontSize: 14,
              cursor: 'pointer',
            }}
          >
            <span>{dark ? '☀️ Light mode' : '🌙 Dark mode'}</span>
            <span style={{ opacity: 0.7 }}>{dark ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
