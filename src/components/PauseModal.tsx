import React from 'react';
import { Gamepad2 } from 'lucide-react';
import { PARK_MAPS } from '../game/parkData';
import { CameraMode, ParkMapId } from '../game/types';

interface PauseModalProps {
  mapId: ParkMapId;
  cameraMode: CameraMode;
  gamepadConnected: boolean;
  highlightIdx: number;
  onResume: () => void;
  onResetSpawn: () => void;
  onSelectMap: (mapId: ParkMapId) => void;
  onSelectCamera: (mode: CameraMode) => void;
  onQuitToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  mapId,
  cameraMode,
  gamepadConnected,
  highlightIdx,
  onResume,
  onResetSpawn,
  onSelectMap,
  onSelectCamera,
  onQuitToTitle,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0b0e13]/75"
    >
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-lg bg-[#141920] border border-white/15 shadow-2xl p-6 md:p-7 text-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4 mb-5">
          <div>
            <div className="flex items-center gap-3">
              <h2
                id="pause-title"
                className="font-display text-4xl font-extrabold italic tracking-wide text-white leading-none"
              >
                PAUSE
              </h2>
              <span
                data-testid="pause-gamepad-status"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium border ${
                  gamepadConnected
                    ? 'bg-emerald-950/70 border-emerald-400/50 text-emerald-300'
                    : 'bg-amber-950/60 border-amber-300/40 text-amber-300'
                }`}
              >
                <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {gamepadConnected
                    ? 'Manette Switch connectée'
                    : 'Manette Switch non détectée'}
                </span>
              </span>
            </div>
            <p className="text-sm text-slate-400 mt-1.5">
              D-Pad Naviguer · <strong className="text-white">B</strong> Valider ·{' '}
              <strong className="text-white">A</strong> ou{' '}
              <strong className="text-white">+</strong> Reprendre
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-highlighted={highlightIdx === 1 ? 'true' : 'false'}
              onClick={onResetSpawn}
              className={`px-4 py-2 text-sm font-semibold rounded-md bg-white/10 hover:bg-white/15 text-white transition-colors cursor-pointer whitespace-nowrap ${
                highlightIdx === 1 ? 'ring-2 ring-orange-400' : ''
              }`}
            >
              Réinitialiser (Y)
            </button>
            <button
              type="button"
              data-highlighted={highlightIdx === 0 ? 'true' : 'false'}
              onClick={onResume}
              className={`px-5 py-2 text-sm font-semibold rounded-md bg-[#ea580c] hover:bg-[#f97316] text-white transition-colors cursor-pointer whitespace-nowrap ${
                highlightIdx === 0 ? 'ring-2 ring-white' : ''
              }`}
            >
              Reprendre (B)
            </button>
          </div>
        </div>

        {/* Skateparks selector */}
        <div className="mb-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Skateparks
          </div>
          <div className="grid grid-cols-3 gap-2">
            {PARK_MAPS.map((park, i) => {
              const idx = 2 + i;
              const active = mapId === park.id;
              return (
                <button
                  key={park.id}
                  type="button"
                  data-testid={`pause-map-${park.id}`}
                  data-highlighted={highlightIdx === idx ? 'true' : 'false'}
                  onClick={() => onSelectMap(park.id)}
                  className={`px-3 py-2 text-xs md:text-sm font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#ea580c]/20 border-[#ea580c] text-orange-300'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  } ${highlightIdx === idx ? 'ring-2 ring-orange-400' : ''}`}
                >
                  {park.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Camera selector */}
        <div className="mb-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Mode Caméra (- Minus)
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'third_person', label: '3e Personne', idx: 5 },
                { id: 'first_person', label: '1re Personne (FPS)', idx: 6 },
                { id: 'free_drone', label: 'Mode Drone Libre', idx: 7 },
              ] as const
            ).map((cam) => (
              <button
                key={cam.id}
                type="button"
                data-highlighted={highlightIdx === cam.idx ? 'true' : 'false'}
                onClick={() => onSelectCamera(cam.id)}
                className={`px-3 py-2 text-xs md:text-sm font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  cameraMode === cam.id
                    ? 'bg-[#ea580c]/20 border-[#ea580c] text-orange-300'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                } ${highlightIdx === cam.idx ? 'ring-2 ring-orange-400' : ''}`}
              >
                {cam.label}
              </button>
            ))}
          </div>
        </div>

        {/* Complete Nintendo Switch Pro Controller Schematic */}
        <div
          data-testid="pause-switch-controls"
          className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5"
        >
          {/* Stick Gauche & Gâchettes */}
          <div className="p-3.5 rounded-md bg-white/5 border border-white/10">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-orange-400 mb-2.5">
              Stick Gauche &amp; Gâchettes
            </h3>
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Tourner / Pencher</dt>
                <dd className="font-mono-tabular text-white font-medium">← / → (Analogique)</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Avancer / Pomper (en courbe)</dt>
                <dd className="font-mono-tabular text-white font-medium">↑ Haut</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Manual / Frontflip &amp; Backflip</dt>
                <dd className="font-mono-tabular text-white font-medium">↓ Sol / ↑↓ Air</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Accélérer / Freiner</dt>
                <dd className="font-mono-tabular text-white font-bold">ZR / ZL</dd>
              </div>
            </dl>
          </div>

          {/* D-Pad Tricks */}
          <div className="p-3.5 rounded-md bg-white/5 border border-white/10">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-orange-400 mb-2.5">
              D-Pad (Tricks Trottinette)
            </h3>
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Barspin (360° guidon)</dt>
                <dd className="font-mono-tabular text-white font-medium">D-Pad →</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Tailwhip (360° deck)</dt>
                <dd className="font-mono-tabular text-white font-medium">D-Pad ←</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Briflip (flip complet)</dt>
                <dd className="font-mono-tabular text-white font-medium">D-Pad ↑</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Kickless (aller-retour)</dt>
                <dd className="font-mono-tabular text-white font-medium">D-Pad ↓</dd>
              </div>
            </dl>
          </div>

          {/* Boutons Action Switch */}
          <div className="p-3.5 rounded-md bg-white/5 border border-white/10">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-orange-400 mb-2.5">
              Boutons Action (Switch)
            </h3>
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Bunnyhop (maintenir &amp; relâcher)</dt>
                <dd className="font-mono-tabular text-white font-bold">B (Bas)</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">No Hander (en l&apos;air)</dt>
                <dd className="font-mono-tabular text-white font-bold">A (Droite)</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Superman (air) / Spawn (sol)</dt>
                <dd className="font-mono-tabular text-white font-bold">Y (Gauche)</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Descendre / Remonter (À pied)</dt>
                <dd className="font-mono-tabular text-white font-bold">X (Haut)</dd>
              </div>
            </dl>
          </div>

          {/* Stick Droit, Spins & Menus */}
          <div className="p-3.5 rounded-md bg-white/5 border border-white/10">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-orange-400 mb-2.5">
              Caméra, Spins &amp; Menus
            </h3>
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Caméra orbitale libre 360°</dt>
                <dd className="font-mono-tabular text-white font-medium">Stick Droit</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Spins 180° / 360° / 540°</dt>
                <dd className="font-mono-tabular text-white font-bold">L / R</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Changer de vue caméra</dt>
                <dd className="font-mono-tabular text-white font-bold">- (Minus)</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Menu Pause / Skateparks</dt>
                <dd className="font-mono-tabular text-white font-bold">+ (Plus)</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="flex justify-between items-center gap-4 pt-4 border-t border-white/10">
          <button
            type="button"
            data-highlighted={highlightIdx === 8 ? 'true' : 'false'}
            onClick={onQuitToTitle}
            className={`px-3 py-1.5 rounded text-sm text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              highlightIdx === 8 ? 'ring-2 ring-orange-400 text-white bg-white/10' : ''
            }`}
          >
            Retour à l&apos;accueil
          </button>
          <span className="text-xs text-slate-400 text-right">
            Astuce : Maintenez Y au sol pour poser un Spawn Marker et maintenez B pour charger un saut plus haut.
          </span>
        </div>
      </div>
    </div>
  );
};
