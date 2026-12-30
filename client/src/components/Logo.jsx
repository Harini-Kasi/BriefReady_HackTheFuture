import React from 'react';

export function Logo({ size = 28 }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" fill="#147D64" />
        <path
          d="M10.5 8.5H18.5L22.5 12.5V22.5C22.5 23.0523 22.0523 23.5 21.5 23.5H10.5C9.94772 23.5 9.5 23.0523 9.5 22.5V9.5C9.5 8.94772 9.94772 8.5 10.5 8.5Z"
          stroke="#FFFFFF"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path d="M18 8.5V13H22.5" stroke="#FFFFFF" strokeWidth="1.5" strokeLinejoin="round" />
        <path
          d="M12.75 17.5L15 19.75L19.5 15.25"
          stroke="#EAF7F1"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="text-[18px] font-semibold tracking-[-0.02em] text-[#202124]">
        Brief<span className="text-[#147D64]">Ready</span>
      </span>
    </span>
  );
}
