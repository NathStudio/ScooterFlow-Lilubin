import React, { useEffect, useState } from 'react';
import {
  Camera,
  ChevronDown,
  Gamepad2,
  MapPin,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getMapMeta, PARK_MAPS } from '../game/parkData';
import { CameraMode, HudSnapshot, ParkMapId } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  parksOpen: boolean;
  parkHighlightIdx: number;
  onToggleParks: () => void;
  onCloseParks: () => void;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onResetSpawn: () => void;
  onOpenPause: () => void;
  onSelectMap: (mapId: ParkMapId) => void;
}

const CAMERA_LABELS: Record<CameraMode, string> = {
  third_person: '3e Personne',
  first_person: '1re Personne (FPS)',
  free_drone: 'Drone Libre',
};

const STANCE_LABELS: Record<HudSnapshot['stance'], string> = {
  riding: 'Trottinette',
  on_foot: 'À pied',
  grinding: 'Grind',
  bailed: 'Chute',
};

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  parksOpen,
  parkHighlightIdx,
  onToggleParks,
  onCloseParks,
  onCycleCamera,
  onToggleMute,
  onResetSpawn,
  onOpenPause,
  onSelectMap,
}) => {
  const [visibleBannerId, setVisibleBannerId] = useState<number | null>(null);

  useEffect(() => {
    if (!hud.lastBanner) return;
    setVisibleBannerId(hud.lastBanner.id);
    const timer = window.setTimeout(() => {
      setVisibleBannerId((cur) => (cur === hud.lastBanner?.id ? null : cur));
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [hud.lastBanner]);

  const showLandedBanner =
    hud.lastBanner && visibleBannerId === hud.lastBanner.id;
  const currentMap = getMapMeta(hud.mapId);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-5 md:p-7">
      {/* Top Row: Quiet status + Switch controller indicator + Skateparks menu */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5 px-3.5 py-2 rounded-md bg-[#11161d]/85 border border-white/15 text-sm font-medium text-white shadow-sm">
          <span data-testid="hud-map-label" className="text-orange-300 font-semibold">
            {currentMap.name}
          </span>
          <span aria-hidden="true" className="text-white/50">·</span>
          <span data-testid="hud-camera-label">{CAMERA_LABELS[hud.cameraMode]}</span>
          <span aria-hidden="true" className="text-white/50">·</span>
          <span data-testid="hud-stance-label">{STANCE_LABELS[hud.stance]}</span>
          <span aria-hidden="true" className="text-white/50">·</span>
          <span
            data-testid="gamepad-status"
            className={`inline-flex items-center gap-1.5 ${
              hud.gamepadConnected ? 'text-emerald-400 font-semibold' : 'text-amber-300'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              {hud.gamepadConnected
                ? 'Manette Switch connectée'
                : 'Branchez votre manette Switch et appuyez sur un bouton'}
            </span>
          </span>
        </div>

        <div className="relative flex items-center gap-2 pointer-events-auto">
          <div className="relative">
            <button
              type="button"
              tabIndex={-1}
              data-testid="skateparks-button"
              aria-expanded={parksOpen}
              aria-haspopup="menu"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleParks();
              }}
              className="h-10 px-3.5 flex items-center gap-2 rounded-md bg-[#ea580c] hover:bg-[#f97316] border border-orange-300/30 text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shadow-sm"
            >
              <MapPin className="w-4 h-4 shrink-0" />
              <span>Skateparks</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${parksOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {parksOpen && (
              <div
                role="menu"
                data-testid="skateparks-menu"
                className="absolute right-0 mt-2 w-76 rounded-md bg-[#141920] border border-white/15 shadow-2xl p-1.5 flex flex-col gap-1 z-30"
              >
                {PARK_MAPS.map((map, idx) => {
                  const active = hud.mapId === map.id;
                  const highlighted = idx === parkHighlightIdx;
                  return (
                    <button
                      key={map.id}
                      type="button"
                      role="menuitem"
                      data-testid={`map-option-${map.id}`}
                      data-highlighted={highlighted ? 'true' : 'false'}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSelectMap(map.id);
                        onCloseParks();
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#ea580c]/25 border border-[#ea580c]/70 text-white'
                          : 'hover:bg-white/10 border border-transparent text-slate-200'
                      } ${highlighted ? 'ring-2 ring-orange-400' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm whitespace-nowrap">
                          {map.name}
                        </span>
                        {active && (
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-300">
                            Actif
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 leading-snug">
                        {map.subtitle}
                      </div>
                    </button>
                  );
                })}
                <div className="px-2.5 pt-1.5 pb-1 border-t border-white/10 text-[11px] text-slate-400 flex justify-between">
                  <span>D-Pad ↑/↓ Choisir</span>
                  <span>B Valider · A Fermer</span>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Changer de caméra (- Minus)"
            title="Caméra (-)"
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleCamera();
            }}
            className="w-10 h-10 flex items-center justify-center rounded-md bg-[#11161d]/85 hover:bg-[#1e2631] border border-white/15 text-white transition-colors cursor-pointer"
          >
            <Camera className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
            title="Audio"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-10 h-10 flex items-center justify-center rounded-md bg-[#11161d]/85 hover:bg-[#1e2631] border border-white/15 text-white transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Téléporter au Spawn Marker (Y)"
            title="Spawn (Y)"
            onClick={(e) => {
              e.currentTarget.blur();
              onResetSpawn();
            }}
            className="w-10 h-10 flex items-center justify-center rounded-md bg-[#11161d]/85 hover:bg-[#1e2631] border border-white/15 text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Menu Pause (+)"
            title="Pause (+)"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPause();
            }}
            className="w-10 h-10 flex items-center justify-center rounded-md bg-[#11161d]/85 hover:bg-[#1e2631] border border-white/15 text-white transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom Row: Speedometer (Left) + Trick Name Banner / Charge Bar (Center) + Score (Right) */}
      <div className="flex items-end justify-between gap-4">
        {/* Speed Indicator */}
        <div className="flex items-baseline gap-2 px-4 py-2 rounded-md bg-[#11161d]/85 border border-white/15 shadow-sm">
          <span
            data-testid="hud-speed"
            className="font-display font-extrabold text-5xl leading-none text-white font-mono-tabular"
          >
            {hud.speedKmh}
          </span>
          <span className="text-xs font-semibold uppercase tracking-widest text-slate-300">
            km/h
          </span>
        </div>

        {/* Bottom-Center Trick Banner */}
        <div className="flex-1 flex flex-col items-center justify-end min-h-[82px] text-center">
          {hud.activeTrickPreview ? (
            <div
              data-testid="hud-active-trick"
              className="font-display font-bold italic text-3xl md:text-4xl tracking-wide text-orange-400 hud-stroke-title uppercase"
            >
              {hud.activeTrickPreview}
            </div>
          ) : hud.manualActive !== 'none' ? (
            <div className="flex flex-col items-center gap-1">
              <div className="font-display font-bold italic text-3xl text-amber-300 hud-stroke-title uppercase">
                {hud.manualActive === 'manual' ? 'Manual' : 'Nose Manual'}
              </div>
              <div className="w-28 h-1.5 bg-black/60 rounded-full overflow-hidden border border-white/20">
                <div
                  className="h-full bg-orange-400 transition-transform duration-75"
                  style={{
                    width: '36%',
                    transform: `translateX(${(hud.manualBalance + 1) * 90}%)`,
                  }}
                />
              </div>
            </div>
          ) : hud.jumpChargeRatio > 0.05 ? (
            <div
              data-testid="hud-jump-charge"
              className="flex flex-col items-center gap-1.5"
            >
              <div className="text-xs font-semibold uppercase tracking-widest text-orange-300 hud-text-shadow">
                Bunnyhop (Relâchez B)
              </div>
              <div className="w-36 h-2 bg-black/65 rounded-full overflow-hidden border border-white/20">
                <div
                  className="h-full bg-orange-500 transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.jumpChargeRatio * 100)}%` }}
                />
              </div>
            </div>
          ) : showLandedBanner && hud.lastBanner ? (
            <div
              data-testid="hud-trick-banner"
              className="flex flex-col items-center"
            >
              <div
                className={`font-display font-extrabold italic text-4xl md:text-5xl tracking-wide uppercase hud-stroke-title ${
                  hud.lastBanner.isBail ? 'text-red-400' : 'text-white'
                }`}
              >
                {hud.lastBanner.label}
                {hud.lastBanner.points > 0 && (
                  <span className="ml-3 text-orange-400 font-mono-tabular text-3xl">
                    +{hud.lastBanner.points}
                  </span>
                )}
              </div>
              {hud.lastBanner.subLabel && (
                <div className="text-xs md:text-sm text-white font-medium hud-text-shadow">
                  {hud.lastBanner.subLabel}
                </div>
              )}
            </div>
          ) : hud.cameraMode === 'free_drone' ? (
            <div className="px-3.5 py-1.5 rounded-md bg-[#11161d]/85 border border-white/15 text-xs md:text-sm text-slate-200">
              Mode Drone : Stick G Déplacer · Stick D Orienter · B / ZL Haut / Bas · - Quitter
            </div>
          ) : null}
        </div>

        {/* Score Readout */}
        <div className="text-right px-4 py-2 rounded-md bg-[#11161d]/85 border border-white/15 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-300">
            Score {hud.comboCount > 1 ? `· x${hud.comboCount}` : ''}
          </div>
          <div
            data-testid="hud-score"
            className="font-display font-bold text-3xl leading-none text-white font-mono-tabular"
          >
            {hud.score}
          </div>
        </div>
      </div>
    </div>
  );
};
