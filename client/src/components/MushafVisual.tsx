import React, { useEffect, useState } from 'react';
import { formatTime } from '../utils/formatTime';

interface MushafVisualProps {
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  surahNameEn: string;
  surahNameAr: string;
  coverImageUrl?: string | null;
}

export const MushafVisual: React.FC<MushafVisualProps> = ({
  currentTime,
  duration,
  isPlaying,
  surahNameEn,
  surahNameAr,
  coverImageUrl,
}) => {
  const defaultAssetUrl = `${import.meta.env.BASE_URL}assets/mushaf.png`;
  const imageSrc = coverImageUrl || defaultAssetUrl;
  const [customImageLoaded, setCustomImageLoaded] = useState(false);
  const [customImageError, setCustomImageError] = useState(false);

  useEffect(() => {
    setCustomImageLoaded(false);
    setCustomImageError(false);
  }, [imageSrc]);

  const formattedCurrent = formatTime(currentTime);
  const formattedDuration = duration > 0 ? formatTime(duration) : '00:00';

  return (
    <div className="flex flex-col items-center justify-center w-full">
      {/* Gallery Plinth & Frame */}
      <div className="relative group flex flex-col items-center">
        {/* Subtle Editorial Mat Frame */}
        <div className="relative p-3 sm:p-5 lg:p-7 rounded-[2rem] bg-[#EFECE4]/70 border border-[#141414]/[0.07] shadow-[0_18px_45px_-28px_rgba(20,20,20,0.22)]">
          {/* Custom Swappable Asset (Admin-uploaded or /assets/mushaf.png) */}
          {!customImageError && (
            <img
              key={imageSrc}
              src={imageSrc}
              alt="The Noble Quran — Al-Mushaf"
              onLoad={() => setCustomImageLoaded(true)}
              onError={() => setCustomImageError(true)}
              className={`w-40 sm:w-48 lg:w-[250px] xl:w-[270px] h-auto max-h-[480px] object-contain rounded-xl mushaf-shadow transition-all duration-500 ${
                customImageLoaded ? 'block opacity-100' : 'hidden opacity-0'
              }`}
            />
          )}

          {/* Crisp SVG/CSS Green Saudi Quran (Mushaf Al-Madinah) Fallback */}
          {(!customImageLoaded || customImageError) && (
            <div
              aria-label="Mushaf Al-Madinah — Classic Green Saudi Quran"
              className="relative w-44 sm:w-56 lg:w-[310px] xl:w-[340px] aspect-[3/4.1] rounded-l-md rounded-r-2xl mushaf-shadow select-none overflow-hidden transition-transform duration-500 ease-out group-hover:-translate-y-0.5"
              style={{
                background:
                  'linear-gradient(145deg, #13613E 0%, #0E4E31 38%, #0A3A24 78%, #072A1A 100%)',
              }}
            >
              {/* Subtle Leather Grain & Lighting Sheen */}
              <div
                className="absolute inset-0 pointer-events-none opacity-35"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 24% 18%, rgba(255,255,255,0.22) 0%, transparent 48%), radial-gradient(circle at 80% 85%, rgba(0,0,0,0.35) 0%, transparent 55%)',
                }}
              />

              {/* Left Edge Gilded Page Thickness (Arabic Mushaf opens from left edge, spine on right) */}
              <div
                className="absolute left-0 top-1.5 bottom-1.5 w-2 sm:w-2.5 rounded-l-sm pointer-events-none"
                style={{
                  background:
                    'repeating-linear-gradient(90deg, #E9DFC8 0px, #D4C39A 1px, #F5EFE2 2px)',
                  boxShadow: 'inset -2px 0 4px rgba(0,0,0,0.28)',
                }}
              />

              {/* Right Edge Raised Book Spine Ribs */}
              <div
                className="absolute right-0 top-0 bottom-0 w-3.5 sm:w-5 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(0,0,0,0.22) 0%, rgba(255,255,255,0.08) 38%, rgba(0,0,0,0.38) 100%)',
                }}
              >
                <div className="h-full flex flex-col justify-evenly py-6 opacity-45">
                  {[0, 1, 2, 3, 4].map((rib) => (
                    <div
                      key={rib}
                      className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#D8B45A]/70 to-[#062214]"
                    />
                  ))}
                </div>
              </div>

              {/* Intricate Gold Foil Islamic Geometric Frame & Calligraphy SVG */}
              <svg
                viewBox="0 0 300 410"
                className="relative z-10 w-full h-full p-2.5 sm:p-3.5 pl-3.5 sm:pl-5 pr-4 sm:pr-6"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <linearGradient id="goldFoil" x1="0" y1="0" x2="300" y2="410" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#F2DF9B" />
                    <stop offset="35%" stopColor="#D4AF4E" />
                    <stop offset="70%" stopColor="#B88E34" />
                    <stop offset="100%" stopColor="#EBD286" />
                  </linearGradient>
                  <linearGradient id="goldSoft" x1="0" y1="0" x2="0" y2="410" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#EED991" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="#BA9238" stopOpacity="0.88" />
                  </linearGradient>
                </defs>

                {/* Outer & Inner Gold Foil Rules */}
                <rect x="8" y="8" width="284" height="394" rx="8" stroke="url(#goldFoil)" strokeWidth="1.6" />
                <rect x="14" y="14" width="272" height="382" rx="5" stroke="url(#goldFoil)" strokeWidth="0.9" strokeOpacity="0.85" />
                <rect x="22" y="22" width="256" height="366" rx="3" stroke="url(#goldFoil)" strokeWidth="1.35" />

                {/* Geometric Corner Medallions */}
                {[
                  [22, 22, 1, 1],
                  [278, 22, -1, 1],
                  [22, 388, 1, -1],
                  [278, 388, -1, -1],
                ].map(([cx, cy, sx, sy], idx) => (
                  <g key={idx} transform={`translate(${cx}, ${cy}) scale(${sx}, ${sy})`}>
                    <path
                      d="M0 0 H30 C18 6 12 12 6 30 H0 Z"
                      fill="url(#goldFoil)"
                      fillOpacity="0.16"
                      stroke="url(#goldFoil)"
                      strokeWidth="1"
                    />
                    <path
                      d="M4 4 C13 4 17 8 17 17 C8 17 4 13 4 4 Z"
                      stroke="url(#goldFoil)"
                      strokeWidth="0.9"
                    />
                    <circle cx="8" cy="8" r="2" fill="url(#goldFoil)" />
                  </g>
                ))}

                {/* Top & Bottom Ornamental Crest */}
                <g transform="translate(150, 52)">
                  <path
                    d="M-54 0 C-36 -10 -18 -14 0 -18 C18 -14 36 -10 54 0 C36 10 18 14 0 18 C-18 14 -36 10 -54 0 Z"
                    fill="#08301D"
                    stroke="url(#goldFoil)"
                    strokeWidth="1.15"
                  />
                  <path
                    d="M-38 0 C-22 -6 -10 -8 0 -11 C10 -8 22 -6 38 0 C22 6 10 8 0 11 C-10 8 -22 6 -38 0 Z"
                    stroke="url(#goldFoil)"
                    strokeWidth="0.7"
                    strokeOpacity="0.8"
                  />
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fill="url(#goldFoil)"
                    fontSize="10.5"
                    fontFamily="Amiri, Scheherazade New, Traditional Arabic, serif"
                    fontWeight="700"
                  >
                    مصحف المدينة النبوية
                  </text>
                </g>

                {/* Central Rub el Hizb (8-Pointed Star) & Scalloped Cartouche */}
                <g transform="translate(150, 200)">
                  {/* Outer rotated squares forming 8-pointed star */}
                  <rect
                    x="-74"
                    y="-74"
                    width="148"
                    height="148"
                    rx="12"
                    stroke="url(#goldFoil)"
                    strokeWidth="1.2"
                    strokeOpacity="0.65"
                  />
                  <rect
                    x="-74"
                    y="-74"
                    width="148"
                    height="148"
                    rx="12"
                    transform="rotate(45)"
                    stroke="url(#goldFoil)"
                    strokeWidth="1.2"
                    strokeOpacity="0.65"
                  />

                  {/* Decorative geometric inner circle */}
                  <circle cx="0" cy="0" r="80" fill="#093621" stroke="url(#goldFoil)" strokeWidth="1.5" />
                  <circle cx="0" cy="0" r="73" stroke="url(#goldFoil)" strokeWidth="0.8" strokeDasharray="3 3" />
                  <circle cx="0" cy="0" r="64" fill="#072D1B" stroke="url(#goldFoil)" strokeWidth="1.2" />

                  {/* Cardinal filigree stars */}
                  {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                    <circle
                      key={deg}
                      cx={Math.cos((deg * Math.PI) / 180) * 86}
                      cy={Math.sin((deg * Math.PI) / 180) * 86}
                      r="2.4"
                      fill="url(#goldFoil)"
                    />
                  ))}

                  {/* Main Arabic Calligraphy Title */}
                  <text
                    x="0"
                    y="-4"
                    textAnchor="middle"
                    fill="url(#goldFoil)"
                    fontSize="29"
                    fontFamily="Amiri, Scheherazade New, Traditional Arabic, serif"
                    fontWeight="700"
                  >
                    القرآن الكريم
                  </text>
                  <line x1="-38" y1="14" x2="38" y2="14" stroke="url(#goldFoil)" strokeWidth="0.7" strokeOpacity="0.75" />
                  <text
                    x="0"
                    y="32"
                    textAnchor="middle"
                    fill="url(#goldSoft)"
                    fontSize="11"
                    fontFamily="Amiri, Scheherazade New, Traditional Arabic, serif"
                  >
                    مصحف التجويد والترتيل
                  </text>
                </g>

                {/* Bottom Ornamental Cartouche */}
                <g transform="translate(150, 356)">
                  <path
                    d="M-64 0 C-42 -11 -20 -13 0 -15 C20 -13 42 -11 64 0 C42 11 20 13 0 15 C-20 13 -42 11 -64 0 Z"
                    fill="#08301D"
                    stroke="url(#goldFoil)"
                    strokeWidth="1.05"
                  />
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fill="url(#goldFoil)"
                    fontSize="9.5"
                    fontFamily="Amiri, Scheherazade New, Traditional Arabic, serif"
                  >
                    برواية حفص عن عاصم
                  </text>
                </g>
              </svg>
            </div>
          )}
        </div>
      </div>

      {/* Playback Timestamp Cleanly Beneath the Mushaf */}
      <div className="mt-4 lg:mt-5 flex flex-col items-center gap-1">
        <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/55 border border-[#141414]/[0.07] shadow-sm backdrop-blur-sm">
          <span
            className={`w-2 h-2 rounded-full transition-all duration-300 ${
              isPlaying ? 'scale-100 animate-pulse' : 'scale-75 opacity-45'
            }`}
            style={{ backgroundColor: 'var(--accent-color)' }}
          />
          <span className="font-mono text-sm sm:text-[15px] tracking-tight text-[#141414] tabular-nums font-medium">
            {formattedCurrent}
            <span className="mx-1.5 text-[#141414]/35">/</span>
            <span className="text-[#141414]/65">{formattedDuration}</span>
          </span>
        </div>
        <p className="hidden lg:block text-[11px] uppercase tracking-[0.2em] text-[#141414]/45 mt-1">
          {surahNameEn} <span className="mx-1">·</span>{' '}
          <span className="font-arabic tracking-normal text-xs">{surahNameAr}</span>
        </p>
      </div>
    </div>
  );
};
