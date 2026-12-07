import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { PauseModal } from './components/PauseModal';
import { TitleScreen } from './components/TitleScreen';
import { ScooterEngine } from './game/engine';
import { PARK_MAPS } from './game/parkData';
import {
  CameraMode,
  GameState,
  HudSnapshot,
  MenuNavEvents,
  ParkMapId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  mapId: 'street_plaza',
  speedKmh: 0,
  score: 0,
  comboCount: 0,
  stance: 'riding',
  cameraMode: 'third_person',
  gamepadConnected: false,
  gamepadName: '',
  jumpChargeRatio: 0,
  lastBanner: null,
  activeTrickPreview: '',
  manualActive: 'none',
  manualBalance: 0,
};

// 0: Reprendre, 1: Réinitialiser, 2..4: Skateparks, 5..7: Caméras, 8: Accueil
const PAUSE_ITEM_COUNT = 9;

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ScooterEngine | null>(null);

  const [gameState, setGameState] = useState<GameState>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'playing' : 'title';
  });
  const gameStateRef = useRef<GameState>(gameState);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const hudMapIdRef = useRef<ParkMapId>(INITIAL_HUD.mapId);
  const [muted, setMuted] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const [parksOpen, setParksOpen] = useState(false);
  const parksOpenRef = useRef(false);
  const [parkHighlightIdx, setParkHighlightIdx] = useState(0);
  const parkHighlightIdxRef = useRef(0);

  const [pauseHighlightIdx, setPauseHighlightIdx] = useState(0);
  const pauseHighlightIdxRef = useRef(0);

  const setParksMenuOpen = useCallback((open: boolean) => {
    parksOpenRef.current = open;
    setParksOpen(open);
    engineRef.current?.setMenuOpen(open);
    if (open) {
      const activeIdx = Math.max(
        0,
        PARK_MAPS.findIndex((m) => m.id === hudMapIdRef.current),
      );
      parkHighlightIdxRef.current = activeIdx;
      setParkHighlightIdx(activeIdx);
    }
  }, []);

  const updateGameState = useCallback(
    (next: GameState) => {
      gameStateRef.current = next;
      document.body.dataset.state = next;
      setGameState(next);
      setParksMenuOpen(false);
      if (next === 'paused') {
        pauseHighlightIdxRef.current = 0;
        setPauseHighlightIdx(0);
      }
      engineRef.current?.setGameState(next);
    },
    [setParksMenuOpen],
  );

  const handleTogglePause = useCallback(() => {
    if (gameStateRef.current === 'playing') {
      updateGameState('paused');
    } else if (gameStateRef.current === 'paused') {
      updateGameState('playing');
    }
  }, [updateGameState]);

  const handleSelectMap = useCallback(
    (mapId: ParkMapId) => {
      engineRef.current?.setParkMap(mapId);
      setParksMenuOpen(false);
      if (gameStateRef.current === 'paused') {
        updateGameState('playing');
      }
    },
    [setParksMenuOpen, updateGameState],
  );

  const handleResetSpawn = useCallback(() => {
    engineRef.current?.resetToSpawn();
    if (gameStateRef.current === 'paused') {
      updateGameState('playing');
    }
  }, [updateGameState]);

  const handleMenuNav = useCallback(
    (nav: MenuNavEvents) => {
      const state = gameStateRef.current;

      if (state === 'title') {
        if (nav.confirmB || nav.pauseToggle) {
          updateGameState('playing');
        }
        return;
      }

      if (state === 'playing') {
        if (parksOpenRef.current) {
          if (nav.dpadUp) {
            const next =
              (parkHighlightIdxRef.current - 1 + PARK_MAPS.length) % PARK_MAPS.length;
            parkHighlightIdxRef.current = next;
            setParkHighlightIdx(next);
          } else if (nav.dpadDown) {
            const next = (parkHighlightIdxRef.current + 1) % PARK_MAPS.length;
            parkHighlightIdxRef.current = next;
            setParkHighlightIdx(next);
          } else if (nav.confirmB) {
            const target = PARK_MAPS[parkHighlightIdxRef.current];
            if (target) handleSelectMap(target.id);
          } else if (nav.backA) {
            setParksMenuOpen(false);
          }
        }
        return;
      }

      if (state === 'paused') {
        if (nav.backA) {
          updateGameState('playing');
          return;
        }
        if (nav.dpadUp || nav.dpadLeft) {
          const next =
            (pauseHighlightIdxRef.current - 1 + PAUSE_ITEM_COUNT) % PAUSE_ITEM_COUNT;
          pauseHighlightIdxRef.current = next;
          setPauseHighlightIdx(next);
          return;
        }
        if (nav.dpadDown || nav.dpadRight) {
          const next = (pauseHighlightIdxRef.current + 1) % PAUSE_ITEM_COUNT;
          pauseHighlightIdxRef.current = next;
          setPauseHighlightIdx(next);
          return;
        }
        if (nav.confirmB) {
          const idx = pauseHighlightIdxRef.current;
          if (idx === 0) updateGameState('playing');
          else if (idx === 1) handleResetSpawn();
          else if (idx >= 2 && idx <= 4) {
            const target = PARK_MAPS[idx - 2];
            if (target) handleSelectMap(target.id);
          } else if (idx === 5) engineRef.current?.setCameraMode('third_person');
          else if (idx === 6) engineRef.current?.setCameraMode('first_person');
          else if (idx === 7) engineRef.current?.setCameraMode('free_drone');
          else if (idx === 8) {
            engineRef.current?.resetToSpawn();
            updateGameState('title');
          }
        }
      }
    },
    [handleResetSpawn, handleSelectMap, setParksMenuOpen, updateGameState],
  );

  // Mount WebGLRenderer once in dedicated empty div outside HUD overlays
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    document.body.dataset.state = gameStateRef.current;

    const engine = new ScooterEngine(container, {
      onHudUpdate: (snapshot) => {
        hudMapIdRef.current = snapshot.mapId;
        setHud(snapshot);
      },
      onPauseToggle: () => handleTogglePause(),
      onMenuNav: (nav) => handleMenuNav(nav),
      onWebglError: () => setWebglError(true),
    });
    engine.setGameState(gameStateRef.current);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleMenuNav, handleTogglePause]);

  const handleStart = useCallback(() => {
    updateGameState('playing');
  }, [updateGameState]);

  const handleCycleCamera = useCallback(() => {
    engineRef.current?.cycleCameraMode();
  }, []);

  const handleSelectCamera = useCallback((mode: CameraMode) => {
    engineRef.current?.setCameraMode(mode);
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = engineRef.current?.toggleMute() ?? false;
    setMuted(next);
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#181c22]">
      {/* Dedicated isolated WebGL canvas container */}
      <div
        ref={mountRef}
        className="w-full h-full"
        aria-label="Skatepark 3D Scooterflow"
      />

      {webglError && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#141920] p-6 text-center">
          <div className="max-w-md">
            <h2 className="font-display text-3xl font-bold text-white mb-2">
              Rendu WebGL indisponible
            </h2>
            <p className="text-slate-300 text-sm">
              Impossible d&apos;initialiser le contexte WebGL 3D dans ce navigateur.
            </p>
          </div>
        </div>
      )}

      {gameState === 'title' && !webglError && (
        <TitleScreen
          gamepadConnected={hud.gamepadConnected}
          onStart={handleStart}
        />
      )}

      {gameState === 'playing' && !webglError && (
        <GameHUD
          hud={hud}
          muted={muted}
          parksOpen={parksOpen}
          parkHighlightIdx={parkHighlightIdx}
          onToggleParks={() => setParksMenuOpen(!parksOpenRef.current)}
          onCloseParks={() => setParksMenuOpen(false)}
          onCycleCamera={handleCycleCamera}
          onToggleMute={handleToggleMute}
          onResetSpawn={handleResetSpawn}
          onOpenPause={() => updateGameState('paused')}
          onSelectMap={handleSelectMap}
        />
      )}

      {gameState === 'paused' && !webglError && (
        <PauseModal
          mapId={hud.mapId}
          cameraMode={hud.cameraMode}
          gamepadConnected={hud.gamepadConnected}
          highlightIdx={pauseHighlightIdx}
          onResume={() => updateGameState('playing')}
          onResetSpawn={handleResetSpawn}
          onSelectMap={handleSelectMap}
          onSelectCamera={handleSelectCamera}
          onQuitToTitle={() => {
            engineRef.current?.resetToSpawn();
            updateGameState('title');
          }}
        />
      )}
    </main>
  );
}
