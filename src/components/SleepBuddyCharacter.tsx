import React from 'react';
import { SleepBuddyOutfit } from '../types';

export type SleepBuddyMood = 'sleepy' | 'sleeping' | 'restless' | 'happy';

interface SleepBuddyCharacterProps {
  mood: SleepBuddyMood;
  outfit?: Exclude<SleepBuddyOutfit, 'auto'>;
  dim?: boolean;
  size?: number;
  className?: string;
}

export const SleepBuddyCharacter: React.FC<SleepBuddyCharacterProps> = ({
  mood,
  outfit = 'none',
  dim = false,
  size = 160,
  className = '',
}) => {
  const isSleeping = mood === 'sleeping';
  const isHappy = mood === 'happy';
  const isRestless = mood === 'restless';
  const isSleepy = mood === 'sleepy';

  const bodyFill = dim ? '#521A2B' : 'url(#buddyBodyGrad)';
  const earInner = dim ? '#2A0D16' : '#FF8FA8';
  const strokeColor = dim ? '#8E2B48' : '#0A0A0A';
  const cheekColor = dim ? '#7D233D' : '#FF8FA8';
  const accentWhite = dim ? '#B57B8C' : '#FFFFFF';
  const deepGrenadine = dim ? '#35101C' : '#B0264A';
  const brightPink = dim ? '#8F2D49' : '#E94B6A';

  const hasNightcap = outfit === 'nightcap' || outfit === 'pajamas';
  const hasPajamas = outfit === 'pajamas' || outfit === 'sleepmask' || outfit === 'crown';
  const hasSleepMask = outfit === 'sleepmask';
  const hasCrown = outfit === 'crown';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={`Sleep Buddy kitten feeling ${mood}`}
    >
      <defs>
        <radialGradient id="buddyBodyGrad" cx="42%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FF8FA8" />
          <stop offset="55%" stopColor="#E94B6A" />
          <stop offset="100%" stopColor="#B0264A" />
        </radialGradient>
        <radialGradient id="buddyGlow" cx="50%" cy="55%" r="50%">
          <stop offset="0%" stopColor="#E94B6A" stopOpacity={dim ? 0.14 : 0.28} />
          <stop offset="100%" stopColor="#0A0A0A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pajamaGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#161616" />
          <stop offset="100%" stopColor="#0A0A0A" />
        </linearGradient>
      </defs>

      {/* Soft ambient aura behind kitten */}
      <circle cx="100" cy="112" r="76" fill="url(#buddyGlow)" />

      {/* Ground shadow / pillow base */}
      <ellipse
        cx="100"
        cy="168"
        rx={isSleeping ? 64 : 52}
        ry={isSleeping ? 14 : 10}
        fill="#0A0A0A"
        opacity={dim ? 0.65 : 0.8}
      />

      {/* Twinkling stars for happy state */}
      {isHappy && (
        <g>
          <path
            d="M36 52 L39 60 L47 63 L39 66 L36 74 L33 66 L25 63 L33 60 Z"
            fill="#FF8FA8"
            className="animate-star-twinkle"
          />
          <path
            d="M164 46 L166.5 52.5 L173 55 L166.5 57.5 L164 64 L161.5 57.5 L155 55 L161.5 52.5 Z"
            fill="#FFFFFF"
            className="animate-star-twinkle"
            style={{ animationDelay: '0.7s' }}
          />
          <circle cx="156" cy="84" r="3" fill="#FF8FA8" className="animate-star-twinkle" style={{ animationDelay: '1.2s' }} />
          <circle cx="44" cy="92" r="2.5" fill="#FFFFFF" className="animate-star-twinkle" style={{ animationDelay: '0.4s' }} />
        </g>
      )}

      {/* Floating Zzz for sleeping mode */}
      {isSleeping && (
        <g fontFamily="var(--font-display), sans-serif" fontWeight="800">
          <text x="136" y="76" fontSize="15" fill={dim ? '#9E415C' : '#FF8FA8'} className="animate-zzz-1">
            z
          </text>
          <text x="148" y="60" fontSize="19" fill={dim ? '#B84D6B' : '#E94B6A'} className="animate-zzz-2">
            Z
          </text>
          <text x="162" y="42" fontSize="23" fill={dim ? '#C96883' : '#FFFFFF'} className="animate-zzz-3">
            Z
          </text>
        </g>
      )}

      {/* Restless little wavy lines */}
      {isRestless && (
        <g stroke="#FF8FA8" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.85">
          <path d="M150 58 C156 54, 158 64, 164 60" />
          <path d="M36 64 C41 59, 44 68, 49 63" />
          <circle cx="160" cy="44" r="3" strokeWidth="2" />
        </g>
      )}

      {/* Main Kitten Body Group */}
      <g className={isSleeping ? 'animate-buddy-breathe' : ''}>
        {/* Cozy curled tail */}
        {isSleeping ? (
          <path
            d="M148 148 C170 144, 174 122, 156 118 C144 115, 138 128, 144 138"
            stroke={brightPink}
            strokeWidth="12"
            strokeLinecap="round"
            fill="none"
          />
        ) : (
          <path
            d="M146 146 C168 144, 174 124, 164 110"
            stroke={brightPink}
            strokeWidth="11"
            strokeLinecap="round"
            fill="none"
          />
        )}

        {/* Kitten Ears */}
        {isSleeping ? (
          <g>
            {/* Left ear curled slightly down */}
            <path
              d="M54 96 L46 66 L76 80 Z"
              fill={bodyFill}
              stroke={strokeColor}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path d="M56 91 L52 74 L70 83 Z" fill={earInner} opacity="0.85" />
            {/* Right ear */}
            <path
              d="M142 96 L150 66 L120 80 Z"
              fill={bodyFill}
              stroke={strokeColor}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path d="M140 91 L144 74 L126 83 Z" fill={earInner} opacity="0.85" />
          </g>
        ) : (
          <g>
            {/* Left ear (slightly droopy when restless) */}
            <path
              d={isRestless ? 'M54 88 L36 64 L76 72 Z' : 'M56 84 L48 44 L82 68 Z'}
              fill={bodyFill}
              stroke={strokeColor}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path
              d={isRestless ? 'M55 83 L45 68 L70 74 Z' : 'M60 79 L54 55 L76 70 Z'}
              fill={earInner}
              opacity="0.85"
            />
            {/* Right ear */}
            <path
              d="M144 84 L152 44 L118 68 Z"
              fill={bodyFill}
              stroke={strokeColor}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path d="M140 79 L146 55 L124 70 Z" fill={earInner} opacity="0.85" />
          </g>
        )}

        {/* Round Moon-Kitten Torso / Head */}
        {isSleeping ? (
          <ellipse
            cx="98"
            cy="126"
            rx="58"
            ry="44"
            fill={bodyFill}
            stroke={strokeColor}
            strokeWidth="3"
          />
        ) : (
          <ellipse
            cx="100"
            cy="115"
            rx="54"
            ry="52"
            fill={bodyFill}
            stroke={strokeColor}
            strokeWidth="3"
          />
        )}

        {/* Cozy belly patch or Starry Pink Pajamas */}
        {hasPajamas ? (
          <g>
            <path
              d={
                isSleeping
                  ? 'M52 138 Q98 122 144 138 Q138 166 98 168 Q58 166 52 138 Z'
                  : 'M55 130 Q100 118 145 130 Q140 165 100 167 Q60 165 55 130 Z'
              }
              fill="url(#pajamaGrad)"
              stroke={brightPink}
              strokeWidth="2.5"
            />
            {/* Crisp white pajama collar */}
            <path
              d={
                isSleeping
                  ? 'M78 131 L98 140 L118 131'
                  : 'M78 125 L100 135 L122 125'
              }
              stroke={accentWhite}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            {/* Pajama star buttons */}
            <circle cx="100" cy={isSleeping ? 150 : 146} r="3" fill={cheekColor} />
            <circle cx="100" cy={isSleeping ? 160 : 157} r="2.5" fill={accentWhite} />
            <circle cx="74" cy={isSleeping ? 151 : 147} r="2" fill={brightPink} />
            <circle cx="126" cy={isSleeping ? 151 : 147} r="2" fill={brightPink} />
          </g>
        ) : (
          <ellipse
            cx={isSleeping ? 98 : 100}
            cy={isSleeping ? 146 : 142}
            rx={isSleeping ? 30 : 28}
            ry={isSleeping ? 17 : 20}
            fill={dim ? '#6B2439' : '#FFD1DC'}
            opacity={dim ? 0.45 : 0.35}
          />
        )}

        {/* Crescent Moon Forehead Mark */}
        <path
          d={
            isSleeping
              ? 'M95 94 A6 6 0 1 0 103 102 A4.5 4.5 0 1 1 95 94 Z'
              : 'M97 76 A6.5 6.5 0 1 0 106 85 A5 5 0 1 1 97 76 Z'
          }
          fill={accentWhite}
          opacity={dim ? 0.55 : 0.92}
        />

        {/* Rosy Cheeks */}
        <ellipse
          cx={isSleeping ? 66 : 68}
          cy={isSleeping ? 128 : 114}
          rx="9"
          ry="5"
          fill={cheekColor}
          opacity={dim ? 0.4 : 0.65}
        />
        <ellipse
          cx={isSleeping ? 130 : 132}
          cy={isSleeping ? 128 : 114}
          rx="9"
          ry="5"
          fill={cheekColor}
          opacity={dim ? 0.4 : 0.65}
        />

        {/* Whiskers */}
        <g stroke={strokeColor} strokeWidth="2.2" strokeLinecap="round" opacity={dim ? 0.6 : 0.85}>
          <line x1="48" y1={isSleeping ? 124 : 110} x2="60" y2={isSleeping ? 126 : 112} />
          <line x1="46" y1={isSleeping ? 132 : 118} x2="59" y2={isSleeping ? 132 : 118} />
          <line x1="150" y1={isSleeping ? 124 : 110} x2="138" y2={isSleeping ? 126 : 112} />
          <line x1="152" y1={isSleeping ? 132 : 118} x2="139" y2={isSleeping ? 132 : 118} />
        </g>

        {/* Expressive Eyes & Mouth by State */}
        {isSleeping && (
          <g>
            {/* Peaceful closed U-curve eyes */}
            <path d="M72 118 Q80 125 88 118" stroke={strokeColor} strokeWidth="3.2" strokeLinecap="round" fill="none" />
            <path d="M108 118 Q116 125 124 118" stroke={strokeColor} strokeWidth="3.2" strokeLinecap="round" fill="none" />
            {/* Tiny serene smile */}
            <path d="M94 127 Q98 131 102 127" stroke={strokeColor} strokeWidth="2.5" strokeLinecap="round" fill="none" />
            {/* Curled paws tucked under chin */}
            <ellipse cx="80" cy="144" rx="11" ry="7" fill={bodyFill} stroke={strokeColor} strokeWidth="2.5" />
            <ellipse cx="116" cy="144" rx="11" ry="7" fill={bodyFill} stroke={strokeColor} strokeWidth="2.5" />
          </g>
        )}

        {isSleepy && (
          <g>
            {/* Half-lidded dreamy eyes */}
            <circle cx="78" cy="105" r="7" fill="#0A0A0A" />
            <circle cx="122" cy="105" r="7" fill="#0A0A0A" />
            <circle cx="80" cy="106" r="2.2" fill="#FFFFFF" />
            <circle cx="124" cy="106" r="2.2" fill="#FFFFFF" />
            {/* Droopy eyelids */}
            <path d="M69 101 Q78 106 87 101" fill={brightPink} stroke={strokeColor} strokeWidth="2.5" strokeLinecap="round" />
            <path d="M113 101 Q122 106 131 101" fill={brightPink} stroke={strokeColor} strokeWidth="2.5" strokeLinecap="round" />
            {/* Cute little O-yawn mouth */}
            <ellipse cx="100" cy="118" rx="4.5" ry="5.5" fill="#0A0A0A" />
            <ellipse cx="100" cy="120" rx="2.5" ry="2" fill="#FF8FA8" />
            {/* Holding a tiny crescent pillow */}
            <path
              d="M66 136 A15 15 0 1 0 85 153 A11 11 0 1 1 66 136 Z"
              fill="#0A0A0A"
              stroke="#FF8FA8"
              strokeWidth="2.5"
            />
            <ellipse cx="75" cy="145" rx="9" ry="7" fill={bodyFill} stroke={strokeColor} strokeWidth="2.5" />
            <ellipse cx="126" cy="144" rx="9" ry="7" fill={bodyFill} stroke={strokeColor} strokeWidth="2.5" />
          </g>
        )}

        {isRestless && (
          <g>
            {/* Tired squint / woozy eyes */}
            <path d="M71 103 L85 107 L71 111" stroke="#0A0A0A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <path d="M129 103 L115 107 L129 111" stroke="#0A0A0A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            {/* Under-eye sleepy bags */}
            <path d="M73 115 Q78 118 83 115" stroke={deepGrenadine} strokeWidth="2" strokeLinecap="round" fill="none" />
            <path d="M117 115 Q122 118 127 115" stroke={deepGrenadine} strokeWidth="2" strokeLinecap="round" fill="none" />
            {/* Wavy tired mouth */}
            <path d="M92 120 Q96 117 100 120 Q104 123 108 120" stroke="#0A0A0A" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            {/* Cozy paws clutching edge */}
            <ellipse cx="78" cy="146" rx="10" ry="7" fill={bodyFill} stroke={strokeColor} strokeWidth="2.5" />
            <ellipse cx="122" cy="146" rx="10" ry="7" fill={bodyFill} stroke={strokeColor} strokeWidth="2.5" />
          </g>
        )}

        {isHappy && (
          <g>
            {/* Big sparkling bright eyes */}
            <circle cx="78" cy="102" r="8.5" fill="#0A0A0A" />
            <circle cx="122" cy="102" r="8.5" fill="#0A0A0A" />
            <circle cx="75" cy="99" r="3" fill="#FFFFFF" />
            <circle cx="119" cy="99" r="3" fill="#FFFFFF" />
            <circle cx="81" cy="105" r="1.6" fill="#FF8FA8" />
            <circle cx="125" cy="105" r="1.6" fill="#FF8FA8" />
            {/* Joyful :3 kitty smile */}
            <path d="M91 114 Q95.5 120 100 114 Q104.5 120 109 114" stroke="#0A0A0A" strokeWidth="2.8" strokeLinecap="round" fill="none" />
            {/* Raised cheering paws */}
            <ellipse cx="52" cy="126" rx="9" ry="12" transform="rotate(-24 52 126)" fill={bodyFill} stroke={strokeColor} strokeWidth="2.5" />
            <ellipse cx="148" cy="126" rx="9" ry="12" transform="rotate(24 148 126)" fill={bodyFill} stroke={strokeColor} strokeWidth="2.5" />
          </g>
        )}

        {/* Accessory 1: Striped Grenadine Nightcap (3-day & 6-day streak) */}
        {hasNightcap && (
          <g transform={isSleeping ? 'translate(0, 14)' : ''}>
            <path
              d="M66 72 C74 36, 114 26, 144 46 C152 52, 154 62, 148 68 C134 58, 118 56, 128 72 Z"
              fill={deepGrenadine}
              stroke={strokeColor}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            {/* Cap stripes */}
            <path d="M84 56 Q102 48 118 52" stroke={cheekColor} strokeWidth="3.5" strokeLinecap="round" fill="none" />
            <path d="M74 68 Q98 60 124 68" stroke={accentWhite} strokeWidth="4.5" strokeLinecap="round" fill="none" />
            {/* Fluffy pom-pom */}
            <circle cx="152" cy="64" r="8.5" fill={accentWhite} stroke={strokeColor} strokeWidth="2.5" />
          </g>
        )}

        {/* Accessory 3: Plush Pink Sleep Mask perched on forehead (9-day streak) */}
        {hasSleepMask && (
          <g transform={isSleeping ? 'translate(-2, 18)' : ''}>
            <path
              d="M66 80 Q82 72 100 80 Q118 72 134 80 Q136 92 118 93 Q106 93 100 88 Q94 93 82 93 Q64 92 66 80 Z"
              fill="#0A0A0A"
              stroke="#FF8FA8"
              strokeWidth="2.5"
            />
            <path d="M76 84 Q82 88 88 84" stroke="#FF8FA8" strokeWidth="2" strokeLinecap="round" fill="none" />
            <path d="M112 84 Q118 88 124 84" stroke="#FF8FA8" strokeWidth="2" strokeLinecap="round" fill="none" />
          </g>
        )}

        {/* Accessory 4: Moonbeam Crown (12-day streak) */}
        {hasCrown && (
          <g transform={isSleeping ? 'translate(-2, 16)' : ''}>
            <path
              d="M74 68 L78 44 L92 56 L100 38 L108 56 L122 44 L126 68 Z"
              fill={brightPink}
              stroke={accentWhite}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <circle cx="100" cy="37" r="3.5" fill={accentWhite} />
            <circle cx="78" cy="43" r="2.8" fill={cheekColor} />
            <circle cx="122" cy="43" r="2.8" fill={cheekColor} />
          </g>
        )}
      </g>
    </svg>
  );
};
