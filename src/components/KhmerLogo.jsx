import React from 'react';
import { getAppLogo } from '../utils/format';

export function KhmerLogo({
  title = 'ហាងខ្មែរ',
  subtitle = 'កម្មវិធីគ្រប់គ្រងហាងឯកជន',
  logoUrl = '',
  logoPresetId = '',
  forceAppLogo = false,
}) {
  const preset = !logoUrl ? getAppLogo(logoPresetId) : null;
  const resolvedImg = forceAppLogo
    ? '/app-logo.png'
    : logoUrl || preset?.src || '/app-logo.png';

  return (
    <div className="flex items-center gap-2.5 select-none min-w-0 w-full">
      {resolvedImg ? (
        <img
          src={resolvedImg}
          alt={title}
          className="w-10 h-10 rounded-xl object-cover border-2 border-amber-200/70 shadow-md bg-white shrink-0"
        />
      ) : (
        <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--brand-primary)] via-[var(--brand-hover)] to-[#D99B26] p-0.5 shadow-md shrink-0">
          <div className="w-full h-full rounded-[10px] bg-white/10 backdrop-blur-sm flex items-center justify-center">
            <svg viewBox="0 0 36 36" className="w-6 h-6 text-white" fill="none">
              <path
                d="M9 13C9 11.8954 9.89543 11 11 11H25C26.1046 11 27 11.8954 27 13V27C27 28.6569 25.6569 30 24 30H12C10.3431 30 9 28.6569 9 27V13Z"
                stroke="currentColor"
                strokeWidth="2.3"
                fill="rgba(255,255,255,0.16)"
              />
              <path
                d="M14 11V9C14 6.79086 15.7909 5 18 5C20.2091 5 22 6.79086 22 9V11"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
              <path
                d="M18 16C19.6 18.2 21.5 19.6 21.5 21.5C21.5 23.4 19.9 25 18 25C16.1 25 14.5 23.4 14.5 21.5C14.5 19.6 16.4 18.2 18 16Z"
                fill="#FDE68A"
              />
            </svg>
          </div>
        </div>
      )}
      <div className="leading-tight min-w-0">
        <div className="font-extrabold text-base sm:text-lg tracking-tight flex items-center gap-1.5 truncate">
          <span className="truncate">{title}</span>
          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-300/25 border border-amber-200/40 shrink-0">
            KH
          </span>
        </div>
        <div className="text-[11px] opacity-90 font-medium truncate">
          {subtitle}
        </div>
      </div>
    </div>
  );
}
