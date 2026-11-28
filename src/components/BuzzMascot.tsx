import React from 'react';

export type BuzzMood = 'happy' | 'encouraging' | 'thinking' | 'celebrating' | 'listening';

interface BuzzMascotProps {
  mood?: BuzzMood;
  size?: number;
  className?: string;
}

export const BuzzMascot: React.FC<BuzzMascotProps> = ({
  mood = 'happy',
  size = 76,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`Buzz the bee mascot (${mood})`}
      className={`select-none ${className}`}
    >
      <g className="animate-buzz-float">
        {/* Soft shadow underneath */}
        <ellipse cx="60" cy="108" rx="28" ry="6" fill="#0F172A" fillOpacity="0.08" />

        {/* Back & Front Translucent Wings */}
        <g className="animate-buzz-wing">
          <ellipse
            cx="36"
            cy="42"
            rx="20"
            ry="13"
            transform="rotate(-24 36 42)"
            fill="#E0F2FE"
            stroke="#1CB0F6"
            strokeWidth="2.5"
          />
          <ellipse
            cx="84"
            cy="42"
            rx="20"
            ry="13"
            transform="rotate(24 84 42)"
            fill="#E0F2FE"
            stroke="#1CB0F6"
            strokeWidth="2.5"
          />
        </g>

        {/* Antennae */}
        <path d="M50 31 C45 20, 38 18, 35 21" stroke="#1F2937" strokeWidth="3" strokeLinecap="round" />
        <circle cx="34" cy="21" r="4" fill="#FFB020" stroke="#1F2937" strokeWidth="2" />
        <path d="M70 31 C75 20, 82 18, 85 21" stroke="#1F2937" strokeWidth="3" strokeLinecap="round" />
        <circle cx="86" cy="21" r="4" fill="#FFB020" stroke="#1F2937" strokeWidth="2" />

        {/* Bee Body */}
        <rect x="33" y="34" width="54" height="62" rx="27" fill="#FFB020" stroke="#1F2937" strokeWidth="3" />

        {/* Honey Stripes (clipped cleanly inside body outline) */}
        <path d="M35 66 H85" stroke="#1F2937" strokeWidth="7" strokeLinecap="butt" />
        <path d="M37 80 H83" stroke="#1F2937" strokeWidth="7" strokeLinecap="butt" />

        {/* Warm Face Area */}
        <ellipse cx="60" cy="49" rx="21" ry="15" fill="#FFF7DF" />

        {/* Subtle Rosy Cheeks */}
        <circle cx="43" cy="53" r="3.5" fill="#EC4899" fillOpacity="0.28" />
        <circle cx="77" cy="53" r="3.5" fill="#EC4899" fillOpacity="0.28" />

        {/* Glasses — Smart Scholar Look */}
        <circle cx="49" cy="48" r="7.5" fill="#FFFFFF" fillOpacity="0.7" stroke="#1F2937" strokeWidth="2.2" />
        <circle cx="71" cy="48" r="7.5" fill="#FFFFFF" fillOpacity="0.7" stroke="#1F2937" strokeWidth="2.2" />
        <line x1="56.5" y1="48" x2="63.5" y2="48" stroke="#1F2937" strokeWidth="2.2" />

        {/* Eyes */}
        {mood === 'celebrating' ? (
          <>
            <path d="M45.5 48.5 Q49 44.5 52.5 48.5" stroke="#1F2937" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M67.5 48.5 Q71 44.5 74.5 48.5" stroke="#1F2937" strokeWidth="2.4" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="49.5" cy="48" r="2.6" fill="#1F2937" />
            <circle cx="71.5" cy="48" r="2.6" fill="#1F2937" />
            <circle cx="50.4" cy="47" r="0.9" fill="#FFFFFF" />
            <circle cx="72.4" cy="47" r="0.9" fill="#FFFFFF" />
          </>
        )}

        {/* Mouth by Mood */}
        {mood === 'thinking' ? (
          <circle cx="63" cy="56" r="2.4" fill="#1F2937" />
        ) : mood === 'listening' ? (
          <path d="M55 55 Q60 59 65 55" stroke="#1F2937" strokeWidth="2.3" strokeLinecap="round" />
        ) : (
          <path d="M53 54.5 Q60 61 67 54.5" stroke="#1F2937" strokeWidth="2.5" strokeLinecap="round" />
        )}

        {/* Headphones when listening */}
        {mood === 'listening' && (
          <>
            <path d="M31 48 C31 28, 89 28, 89 48" stroke="#1CB0F6" strokeWidth="3.5" fill="none" />
            <rect x="27" y="42" width="7" height="14" rx="3.5" fill="#1CB0F6" stroke="#1F2937" strokeWidth="1.5" />
            <rect x="86" y="42" width="7" height="14" rx="3.5" fill="#1CB0F6" stroke="#1F2937" strokeWidth="1.5" />
          </>
        )}

        {/* Tiny celebration star when celebrating */}
        {mood === 'celebrating' && (
          <path
            d="M99 22 L101.5 27.5 L107 28.2 L103 32 L104 37.5 L99 34.8 L94 37.5 L95 32 L91 28.2 L96.5 27.5 Z"
            fill="#58CC02"
            stroke="#1F2937"
            strokeWidth="1.4"
          />
        )}
      </g>
    </svg>
  );
};
