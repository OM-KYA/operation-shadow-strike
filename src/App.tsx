import React, { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Eye,
  Gauge,
  Home,
  Play,
  RotateCcw,
  Settings as SettingsIcon,
  Shield,
  Skull,
  Target,
  Volume2,
  X,
} from 'lucide-react';
import { Minimap } from './components/Minimap';
import { GameEngine } from './game/engine';
import {
  CrosshairColor,
  DEFAULT_SETTINGS,
  GameMode,
  GameSettings,
  GraphicsQuality,
  HudSnapshot,
  MinimapRect,
} from './game/types';
import { WEAPONS, WEAPON_ORDER } from './game/weapons';

const MODE_OPTIONS: { id: GameMode; title: string; desc: string }[] = [
  { id: 'tdm', title: 'Team Deathmatch', desc: '5v5 vs AI squads. First to 30 kills or 5:00 timer.' },
  { id: 'survival', title: 'Survival Waves', desc: 'Solo vs escalating enemy waves. Heal between waves.' },
  { id: 'range', title: 'Shooting Range', desc: 'Static & moving targets. Unlimited ammo practice.' },
];

const QUALITY_OPTIONS: { id: GraphicsQuality; label: string; sub: string }[] = [
  { id: 'performance', label: 'High FPS', sub: 'Max FPS • 1.0x DPR' },
  { id: 'balanced', label: 'Balanced', sub: 'Soft Shadows • 1.5x' },
  { id: 'ultra', label: 'Ultra', sub: '2K Shadows • 2.0x' },
];

const CROSSHAIR_COLORS: CrosshairColor[] = ['#34d399', '#f8fafc', '#38bdf8', '#facc15', '#fb7185'];

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [minimapRects, setMinimapRects] = useState<MinimapRect[]>([]);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [selectedMode, setSelectedMode] = useState<GameMode>('tdm');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(() => {
    try {
      const saved = localStorage.getItem('oss.settings');
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new GameEngine(mountRef.current, (snapshot) => setHud(snapshot));
    engine.applySettings(settings);
    engineRef.current = engine;
    setMinimapRects(engine.getMinimapRects());
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateSetting = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    setSettings((prev) => {
      const next = { ...prev, [key]: value };
      engineRef.current?.applySettings(next);
      try {
        localStorage.setItem('oss.settings', JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const handlePlay = (mode: GameMode = selectedMode) => {
    setSettingsOpen(false);
    setSelectedMode(mode);
    engineRef.current?.startMatch(mode);
  };

  const activeSpec = hud ? WEAPONS[hud.activeWeapon] : WEAPONS.ar;
  const chColor = hud?.aimingAtEnemy ? '#ef4444' : settings.crosshairColor;
  const showScope = Boolean(hud?.phase === 'playing' && hud.activeWeapon === 'sniper' && hud.isAds && !hud.isReloading);
  const lowHp = (hud?.health ?? 100) <= 35;
  const accuracy =
    hud && hud.stats.shotsFired > 0
      ? Math.round((hud.stats.shotsHit / hud.stats.shotsFired) * 100)
      : 0;
  const kd =
    hud ? (hud.stats.deaths === 0 ? hud.stats.kills.toFixed(1) : (hud.stats.kills / hud.stats.deaths).toFixed(2)) : '0.0';

  const stanceLabel = hud?.isSliding
    ? 'SLIDE'
    : hud?.isCrouching
      ? 'CROUCH'
      : hud?.isTacSprint
        ? 'TAC SPRINT'
        : hud?.isSprinting
          ? 'SPRINT'
          : 'STAND';

  return (
    <div className="game-root">
      {/* Live 3D Battlefield Canvas */}
      <div ref={mountRef} className="canvas-mount" />

      {/* ==================== MAIN MENU ==================== */}
      {hud?.phase === 'menu' && (
        <div className="menu-overlay">
          <div>
            <div className="menu-brand-tag">
              <Crosshair size={14} /> TASK FORCE 141 • OUTPOST KESTREL
            </div>
            <h1 className="menu-title">
              OPERATION
              <br />
              <span>SHADOW</span> STRIKE
            </h1>
            <p className="menu-subtitle">
              High-FPS 3D tactical combat with full-body operators, spring-physics SOPMOD weapons,
              tactical sprint &amp; slide, 1st/3rd-person view, and intelligent AI squads.
            </p>
          </div>

          <div className="menu-body">
            <div className="mode-grid">
              {MODE_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  className={`mode-tile ${selectedMode === m.id ? 'active' : ''}`}
                  onClick={() => setSelectedMode(m.id)}
                >
                  <div className="mode-tile-title">{m.title}</div>
                  <div className="mode-tile-desc">{m.desc}</div>
                </button>
              ))}
            </div>

            <div className="menu-actions">
              <button className="cta-play" onClick={() => handlePlay(selectedMode)}>
                <Play size={20} fill="currentColor" /> DEPLOY NOW
              </button>
              <button className="btn-tac" onClick={() => setSettingsOpen(true)}>
                <SettingsIcon size={17} /> Settings
              </button>
            </div>
          </div>

          <div className="controls-strip">
            <span className="ctrl-key"><span className="kbd">WASD</span> Move</span>
            <span className="ctrl-key"><span className="kbd">LMB / RMB</span> Fire / ADS</span>
            <span className="ctrl-key"><span className="kbd">Shift</span> Tac Sprint</span>
            <span className="ctrl-key"><span className="kbd">Shift+C</span> Slide</span>
            <span className="ctrl-key"><span className="kbd">Space</span> Jump</span>
            <span className="ctrl-key"><span className="kbd">R</span> Reload</span>
            <span className="ctrl-key"><span className="kbd">F</span> Inspect</span>
            <span className="ctrl-key"><span className="kbd">V</span> 1P / 3P View</span>
            <span className="ctrl-key"><span className="kbd">1 2 3</span> Weapons</span>
            <span className="ctrl-key"><span className="kbd">Esc</span> Pause</span>
          </div>
        </div>
      )}

      {/* ==================== IN-GAME HUD ==================== */}
      {hud?.phase === 'playing' && (
        <div className="hud-layer">
          {/* Damage Flash & Low HP Vignette */}
          <div
            className="damage-vignette"
            style={{ opacity: Math.max(hud.damageFlash, lowHp ? (1 - hud.health / 38) * 0.55 : 0) }}
          />

          {/* Directional Damage Arcs */}
          {hud.damageIndicators.length > 0 && (
            <div className="damage-arc-wrap">
              {hud.damageIndicators.map((ind) => (
                <div
                  key={ind.id}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    transform: `rotate(${(-ind.angleRad * 180) / Math.PI}deg)`,
                    opacity: ind.alpha,
                  }}
                >
                  <div className="damage-arc" />
                </div>
              ))}
            </div>
          )}

          {/* Sniper Mil-Dot Illuminated ADS Scope Overlay */}
          {showScope && (
            <div className="sniper-scope">
              <div className="scope-ring" />
              <div className="scope-h" />
              <div className="scope-v" />
              <div className="scope-center-dot" />
              <div className="scope-mildots-h">
                {[-3, -2, -1, 1, 2, 3].map((n) => (
                  <span key={n} className="mildot" style={{ left: `calc(50% + ${n * 38}px)` }} />
                ))}
              </div>
              <div className="scope-mildots-v">
                {[-3, -2, -1, 1, 2, 3].map((n) => (
                  <span key={n} className="mildot" style={{ top: `calc(50% + ${n * 38}px)` }} />
                ))}
              </div>
              <div className="scope-range">
                {hud.aimDistance}m • {hud.isHoldingBreath ? 'STEADY' : '[SHIFT] STEADY AIM'}
              </div>
            </div>
          )}

          {/* Top Scoreboard & Match Timer */}
          <div className="hud-top">
            {hud.mode === 'tdm' && (
              <>
                <div className="score-team ally">
                  <Shield size={14} />
                  <span className="score-tag">TF-141</span>
                  <span>{hud.stats.teamScore}</span>
                </div>
                <div className={`match-timer ${hud.stats.timeRemaining <= 30 ? 'urgent' : ''}`}>
                  {formatTimer(hud.stats.timeRemaining)}
                </div>
                <div className="score-team enemy">
                  <span>{hud.stats.enemyScore}</span>
                  <span className="score-tag">SHADOW</span>
                  <Skull size={14} />
                </div>
              </>
            )}
            {hud.mode === 'survival' && (
              <>
                <div className="score-team ally">
                  <span className="score-tag">WAVE</span>
                  <span>{hud.stats.wave}</span>
                </div>
                <div className={`match-timer ${hud.stats.timeRemaining <= 30 ? 'urgent' : ''}`}>
                  {formatTimer(hud.stats.timeRemaining)}
                </div>
                <div className="score-team enemy">
                  <span className="score-tag">LEFT</span>
                  <span>{hud.enemiesAlive}</span>
                </div>
              </>
            )}
            {hud.mode === 'range' && (
              <>
                <div className="score-team ally">
                  <Target size={14} />
                  <span className="score-tag">HITS</span>
                  <span>{hud.stats.rangeHits}</span>
                </div>
                <div className="match-timer">{formatTimer(hud.stats.timeRemaining)}</div>
                <div className="score-team" style={{ color: '#fbbf24' }}>
                  <span className="score-tag">SCORE</span>
                  <span>{hud.stats.rangeScore}</span>
                </div>
              </>
            )}
          </div>

          {/* Minimap + Live High-FPS Telemetry Strip */}
          <Minimap
            rects={minimapRects}
            entities={hud.minimapEntities}
            playerX={hud.playerX}
            playerZ={hud.playerZ}
            playerYaw={hud.playerYaw}
            mapHalfSize={hud.mapHalfSize}
          />

          {settings.showFps && (
            <div className="hud-telemetry">
              <span className="tel-fps">
                <Gauge size={12} /> {hud.fps} FPS
              </span>
              <span className="tel-sep">•</span>
              <span>{hud.frameMs.toFixed(1)}ms</span>
              <span className="tel-sep">•</span>
              <span className="tel-cam">
                <Eye size={12} /> {hud.cameraMode.toUpperCase()} [V]
              </span>
            </div>
          )}

          {/* Kill Feed */}
          <div className="kill-feed">
            {hud.killFeed.map((kf) => (
              <div key={kf.id} className={`kf-row ${kf.friendly ? 'friendly' : ''}`}>
                <span style={{ color: kf.killer === 'YOU' ? '#fbbf24' : '#f1f5f9' }}>
                  {kf.killer}
                </span>
                <span className="kf-wpn">
                  {kf.weapon}
                  {kf.headshot ? ' HS' : ''}
                </span>
                <span style={{ color: kf.friendly ? '#f87171' : '#38bdf8' }}>{kf.victim}</span>
              </div>
            ))}
          </div>

          {/* Wave / Redeploy Banner */}
          {hud.waveBanner && <div className="wave-banner">{hud.waveBanner}</div>}

          {/* Dynamic Crosshair */}
          {!showScope && (
            <div className="crosshair">
              <div className="ch-dot" style={{ background: chColor }} />
              <div
                className="ch-line top"
                style={{ background: chColor, top: -(hud.spreadPx + 9) }}
              />
              <div
                className="ch-line bottom"
                style={{ background: chColor, top: hud.spreadPx }}
              />
              <div
                className="ch-line left"
                style={{ background: chColor, left: -(hud.spreadPx + 9) }}
              />
              <div
                className="ch-line right"
                style={{ background: chColor, left: hud.spreadPx }}
              />
            </div>
          )}

          {/* Hit Marker */}
          {hud.hitMarker !== 'none' && hud.hitMarkerAlpha > 0.02 && (
            <div className={`hitmarker ${hud.hitMarker}`} style={{ opacity: hud.hitMarkerAlpha }}>
              <span className="hm-tick tl" />
              <span className="hm-tick tr" />
              <span className="hm-tick bl" />
              <span className="hm-tick br" />
            </div>
          )}

          {/* Elimination Popup */}
          {hud.eliminationBanner && (
            <div className="elim-banner">
              <div className={`elim-title ${hud.eliminationBanner.headshot ? 'hs' : ''}`}>
                {hud.eliminationBanner.text}
              </div>
              <div className="elim-sub">{hud.eliminationBanner.sub}</div>
            </div>
          )}

          {/* Bottom-Left Health, Stamina & Tactical Stance */}
          <div className="hud-bottom-left">
            <div className="hp-row">
              <span className="hp-label">OPERATOR • KILLS {hud.stats.kills}</span>
              <span className={`hp-val ${lowHp ? 'low' : ''}`}>{hud.health}</span>
            </div>
            <div className="bar-track">
              <div
                className={`bar-fill hp ${lowHp ? 'low' : ''}`}
                style={{ width: `${(hud.health / hud.maxHealth) * 100}%` }}
              />
            </div>
            <div className="bar-track thin">
              <div className="bar-fill stamina" style={{ width: `${hud.stamina}%` }} />
            </div>
            <div className="stance-tags">
              <span className={hud.isTacSprint || hud.isSliding ? 'stance-active' : ''}>{stanceLabel}</span>
              <span>•</span>
              <span>{hud.aimDistance}m</span>
              <span>•</span>
              <span>{hud.stats.score} PTS</span>
            </div>
          </div>

          {/* Bottom-Right Weapon, Caliber & Ammo */}
          <div className="hud-bottom-right">
            <div className="ammo-card">
              <div className="ammo-wpn-cat">{activeSpec.category} • {activeSpec.caliber}</div>
              <div className="ammo-wpn-name">{activeSpec.name}</div>
              <div className="ammo-numbers">
                <span className={`ammo-mag ${hud.ammoInMag <= Math.ceil(activeSpec.magSize * 0.25) ? 'low' : ''}`}>
                  {hud.ammoInMag}
                </span>
                <span className="ammo-res">
                  / {hud.mode === 'range' ? '∞' : hud.ammoReserve}
                </span>
              </div>
              {hud.isReloading && (
                <div className="reload-bar">
                  <div
                    className="reload-fill"
                    style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                  />
                </div>
              )}
            </div>

            <div className="weapon-slots">
              {WEAPON_ORDER.map((wid) => {
                const w = WEAPONS[wid];
                const snap = hud.weaponAmmoSnapshot[wid];
                return (
                  <div key={wid} className={`wpn-slot ${hud.activeWeapon === wid ? 'active' : ''}`}>
                    <span>[{w.slot}]</span>
                    <span>{w.shortName}</span>
                    <span style={{ opacity: 0.7 }}>{snap.mag}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Click to Lock Mouse Prompt */}
          {!hud.pointerLocked && (
            <div className="lock-prompt" onClick={() => engineRef.current?.requestLock()}>
              <div className="lock-prompt-card">
                <div className="lock-prompt-title">CLICK TO ENGAGE</div>
                <div className="lock-prompt-sub">
                  Lock mouse pointer to aim &amp; fire • Press [V] for 1P/3P Operator View • Esc to pause
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== PAUSE MENU ==================== */}
      {hud?.phase === 'paused' && !settingsOpen && (
        <div className="modal-screen">
          <div className="tac-panel">
            <h2 className="tac-panel-title">PAUSED</h2>
            <div className="panel-btn-col">
              <button className="cta-play" style={{ width: '100%' }} onClick={() => engineRef.current?.resumeGame()}>
                <Play size={18} fill="currentColor" /> RESUME
              </button>
              <button className="btn-tac" onClick={() => engineRef.current?.toggleCameraPerspective()}>
                <Eye size={16} /> Camera: {hud.cameraMode === '1p' ? '1st Person' : '3rd Person Tactical'} [V]
              </button>
              <button className="btn-tac" onClick={() => handlePlay(hud.mode)}>
                <RotateCcw size={16} /> Restart Match
              </button>
              <button className="btn-tac" onClick={() => setSettingsOpen(true)}>
                <SettingsIcon size={16} /> Settings
              </button>
              <button className="btn-tac" onClick={() => engineRef.current?.returnToMenu()}>
                <Home size={16} /> Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== VICTORY / DEFEAT ==================== */}
      {(hud?.phase === 'victory' || hud?.phase === 'defeat') && (
        <div className="modal-screen">
          <div className="tac-panel">
            <h2 className={`tac-panel-title ${hud.phase}`}>
              {hud.phase === 'victory' ? 'MISSION ACCOMPLISHED' : 'MISSION FAILED'}
            </h2>
            <div className="stats-grid">
              <div className="stat-box">
                <div className="stat-box-val">{hud.mode === 'range' ? hud.stats.rangeHits : hud.stats.kills}</div>
                <div className="stat-box-lbl">{hud.mode === 'range' ? 'Targets' : 'Kills'}</div>
              </div>
              <div className="stat-box">
                <div className="stat-box-val">{hud.stats.deaths}</div>
                <div className="stat-box-lbl">Deaths</div>
              </div>
              <div className="stat-box">
                <div className="stat-box-val">{kd}</div>
                <div className="stat-box-lbl">K / D</div>
              </div>
              <div className="stat-box">
                <div className="stat-box-val">{hud.stats.headshots}</div>
                <div className="stat-box-lbl">Headshots</div>
              </div>
              <div className="stat-box">
                <div className="stat-box-val">{accuracy}%</div>
                <div className="stat-box-lbl">Accuracy</div>
              </div>
              <div className="stat-box">
                <div className="stat-box-val" style={{ color: '#fbbf24' }}>{hud.stats.score}</div>
                <div className="stat-box-lbl">Score</div>
              </div>
            </div>
            <div className="panel-btn-row">
              <button className="cta-play" style={{ height: 46, fontSize: 15, padding: 0 }} onClick={() => handlePlay(hud.mode)}>
                <RotateCcw size={16} /> Play Again
              </button>
              <button className="btn-tac" style={{ height: 46 }} onClick={() => engineRef.current?.returnToMenu()}>
                <Home size={16} /> Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SETTINGS MODAL ==================== */}
      {settingsOpen && (
        <div className="modal-screen">
          <div className="tac-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="tac-panel-title" style={{ fontSize: 22 }}>SETTINGS</h2>
              <button className="btn-tac" style={{ height: 34, padding: '0 10px' }} onClick={() => setSettingsOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <div className="settings-row">
              <span className="settings-label-row">Graphics &amp; Frame Rate Preset</span>
              <div className="quality-grid">
                {QUALITY_OPTIONS.map((q) => (
                  <button
                    key={q.id}
                    className={`quality-btn ${settings.quality === q.id ? 'active' : ''}`}
                    onClick={() => updateSetting('quality', q.id)}
                  >
                    <div className="quality-btn-title">{q.label}</div>
                    <div className="quality-btn-sub">{q.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-row">
              <div className="settings-label-row">
                <span>Mouse Sensitivity</span>
                <span className="settings-val">{settings.sensitivity.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                className="range-input"
                min={0.3}
                max={2.4}
                step={0.1}
                value={settings.sensitivity}
                onChange={(e) => updateSetting('sensitivity', parseFloat(e.target.value))}
              />
            </div>

            <div className="settings-row">
              <div className="settings-label-row">
                <span>Field of View (FOV)</span>
                <span className="settings-val">{settings.fov}°</span>
              </div>
              <input
                type="range"
                className="range-input"
                min={65}
                max={105}
                step={1}
                value={settings.fov}
                onChange={(e) => updateSetting('fov', parseInt(e.target.value, 10))}
              />
            </div>

            <div className="settings-row">
              <div className="settings-label-row">
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Volume2 size={14} /> Master Volume
                </span>
                <span className="settings-val">{Math.round(settings.volume * 100)}%</span>
              </div>
              <input
                type="range"
                className="range-input"
                min={0}
                max={1}
                step={0.05}
                value={settings.volume}
                onChange={(e) => updateSetting('volume', parseFloat(e.target.value))}
              />
            </div>

            <div className="settings-row">
              <span className="settings-label-row">Crosshair Color</span>
              <div className="color-swatches">
                {CROSSHAIR_COLORS.map((c) => (
                  <button
                    key={c}
                    className={`swatch ${settings.crosshairColor === c ? 'active' : ''}`}
                    style={{ background: c }}
                    onClick={() => updateSetting('crosshairColor', c)}
                    aria-label={`Crosshair color ${c}`}
                  />
                ))}
              </div>
            </div>

            <label className="toggle-row">
              <span>Show Live FPS &amp; Frame-Time HUD</span>
              <input
                type="checkbox"
                checked={settings.showFps}
                onChange={(e) => updateSetting('showFps', e.target.checked)}
              />
            </label>

            <label className="toggle-row">
              <span>Invert Mouse Y-Axis</span>
              <input
                type="checkbox"
                checked={settings.invertY}
                onChange={(e) => updateSetting('invertY', e.target.checked)}
              />
            </label>

            <label className="toggle-row">
              <span>Dynamic Sun Shadows</span>
              <input
                type="checkbox"
                checked={settings.shadows}
                onChange={(e) => updateSetting('shadows', e.target.checked)}
              />
            </label>

            <button className="cta-play" style={{ height: 44, fontSize: 15 }} onClick={() => setSettingsOpen(false)}>
              DONE
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
