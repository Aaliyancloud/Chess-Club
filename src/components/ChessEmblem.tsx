import React from 'react';

interface ChessEmblemProps {
  className?: string;
  size?: number;
}

export const ChessEmblem: React.FC<ChessEmblemProps> = ({ className = 'w-10 h-10', size = 40 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <circle cx="32" cy="32" r="30" fill="#263C32" stroke="#C6A56B" strokeWidth="3" />
      <path
        d="M32 14c-4.4 0-8 3.6-8 8 0 3 1.7 5.6 4.2 7-.9 2.2-2.2 5.1-3.2 8-1 3-1 3-1 4.5 0 2.5 2 4.5 4.5 4.5h15c2.5 0 4.5-2 4.5-4.5 0-1.5 0-1.5-1-4.5-1-2.9-2.3-5.8-3.2-8 2.5-1.4 4.2-4 4.2-7 0-4.4-3.6-8-8-8Z"
        fill="#F5F2EA"
      />
      <circle cx="32" cy="11" r="2.5" fill="#C6A56B" />
      <path d="M22 49h20v4H22z" fill="#C6A56B" rx="2" />
      <path d="M19 55h26v3H19z" fill="#FAF8F3" rx="1.5" />
    </svg>
  );
};
