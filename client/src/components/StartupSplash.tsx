import React, { useEffect, useState } from 'react';

export const StartupSplash: React.FC = () => {
  const [fading, setFading] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setFading(true), 450);
    const hideTimer = window.setTimeout(() => setVisible(false), 820);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] bg-[#FCF7F3] flex flex-col items-center justify-center transition-opacity duration-300 pointer-events-none ${
        fading ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <img
        src={`${import.meta.env.BASE_URL}logo.png`}
        alt="Al-Mushaf Startup Logo"
        className="w-36 h-36 sm:w-44 sm:h-44 object-contain animate-[fadeIn_240ms_ease-out]"
      />
    </div>
  );
};
