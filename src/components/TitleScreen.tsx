import React from 'react';
import { Gamepad2 } from 'lucide-react';

interface TitleScreenProps {
  gamepadConnected: boolean;
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  gamepadConnected,
  onStart,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-12 pointer-events-none">
      {/* Subtle directional scrim on left edge for legibility over sunlit 3D park */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(105deg, rgba(14, 18, 24, 0.84) 0%, rgba(14, 18, 24, 0.38) 44%, rgba(14, 18, 24, 0.05) 100%)',
        }}
      />

      <div className="relative z-10 max-w-xl mt-6 md:mt-14 pointer-events-auto">
        {/* Discrete Nintendo Switch Pro Controller status indicator */}
        <div
          data-testid="gamepad-status"
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs md:text-sm font-medium mb-5 ${
            gamepadConnected
              ? 'bg-emerald-950/80 border-emerald-400/50 text-emerald-300'
              : 'bg-[#11161d]/85 border-amber-300/40 text-amber-300'
          }`}
        >
          <Gamepad2 className="w-4 h-4 shrink-0" />
          <span>
            {gamepadConnected
              ? 'Manette Switch connectée'
              : 'Branchez votre manette Switch et appuyez sur un bouton'}
          </span>
        </div>

        {/* Bespoke inline SVG scooter emblem + Scooterflow lockup */}
        <div className="mb-4">
          <svg
            width="64"
            height="48"
            viewBox="0 0 64 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="mb-3"
          >
            <path
              d="M14 36L20 12L28 12"
              stroke="#EA580C"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M18 36H48"
              stroke="#F8FAFC"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <circle cx="14" cy="39" r="5" stroke="#EA580C" strokeWidth="3" fill="#0F172A" />
            <circle cx="50" cy="39" r="5" stroke="#EA580C" strokeWidth="3" fill="#0F172A" />
            <path
              d="M20 8H28"
              stroke="#F8FAFC"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>

          <h1 className="font-display text-6xl md:text-7xl font-extrabold italic tracking-tight text-white leading-none hud-text-shadow">
            SCOOTERFLOW
          </h1>
        </div>

        <p className="text-slate-200 text-base md:text-lg leading-relaxed max-w-md mb-7">
          Trottinette freestyle en skatepark 3D temps réel à la manette Nintendo Switch Pro.
          Accélérez avec ZR, orientez la caméra au Stick Droit et enchaînez tailwhips, barspins, briflips et grinds.
        </p>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-7 py-3.5 bg-[#ea580c] hover:bg-[#f97316] active:scale-[0.98] text-white font-display text-2xl font-bold tracking-wide uppercase rounded-md shadow-lg transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Rider le Park
          </button>
          <span className="text-xs md:text-sm text-slate-300 hud-text-shadow">
            Appuyez sur <strong className="text-white">B</strong> ou{' '}
            <strong className="text-white">+</strong> sur la manette
          </span>
        </div>
      </div>

      {/* Flat borderless Switch Pro Controller hint along bottom safe margin */}
      <div className="relative z-10 text-xs md:text-sm text-slate-200/90 hud-text-shadow flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>Stick G Diriger &amp; Pomper</span>
        <span aria-hidden="true">·</span>
        <span>ZR Accélérer</span>
        <span aria-hidden="true">·</span>
        <span>ZL Freiner / Reculer</span>
        <span aria-hidden="true">·</span>
        <span>B Bunnyhop</span>
        <span aria-hidden="true">·</span>
        <span>Stick D Caméra</span>
        <span aria-hidden="true">·</span>
        <span>D-Pad Tricks</span>
        <span aria-hidden="true">·</span>
        <span>L / R Spins</span>
        <span aria-hidden="true">·</span>
        <span>A No Hander</span>
        <span aria-hidden="true">·</span>
        <span>Y Superman / Spawn</span>
        <span aria-hidden="true">·</span>
        <span>X À pied</span>
        <span aria-hidden="true">·</span>
        <span>- Caméra</span>
        <span aria-hidden="true">·</span>
        <span>+ Pause</span>
      </div>
    </div>
  );
};
