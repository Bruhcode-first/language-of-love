import { useEffect, useRef, useState, useCallback } from 'react';
import langs from './data/languageData.json';
import { RoseScene } from './three/RoseScene.js';
import { loadAtlasFonts } from './three/atlas.js';
import { TOTAL_SENTENCES } from './three/petalCoordinates.js';
import { Ambient } from './audio.js';
import { LanguageSearch } from './ui/LanguageSearch.jsx';
import { DURATION, QUOTE_AT, LANGUAGE_COUNT, countersAt } from './timeline.js';

const fmt = (n) => n.toLocaleString('en-US');
const params = new URLSearchParams(location.search);
const dedication = params.get('for')?.slice(0, 40);
const startAt = params.has('at') ? Math.max(0, Math.min(24, Number(params.get('at')) || 0)) : null; // jump to a moment, e.g. ?at=12
const frozen = params.has('freeze');

export default function App() {
  const stageRef = useRef(null);
  const sceneRef = useRef(null);
  const audioRef = useRef(new Ambient());
  const clock = useRef({ t: 0, playing: false });
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState('intro'); // intro | playing | done
  const [t, setT] = useState(0);
  const [muted, setMuted] = useState(false);
  const [tip, setTip] = useState(null);
  const [error, setError] = useState(null);
  const [flying, setFlying] = useState(false);

  // build the scene once fonts are ready
  useEffect(() => {
    let raf, last = performance.now(), cancelled = false;
    (async () => {
      await loadAtlasFonts();
      if (cancelled) return;
      try {
        sceneRef.current = new RoseScene(stageRef.current, langs);
        if (import.meta.env.DEV) window.__rose = sceneRef.current;
      } catch (e) {
        console.error(e);
        setError('Your browser could not start WebGL, which this flower needs.');
        return;
      }
      setReady(true);
      if (startAt !== null) {
        clock.current = { t: startAt, playing: !frozen };
        setT(startAt);
        setPhase('playing');
      }
      const loop = (now) => {
        const dt = Math.min(0.25, (now - last) / 1000); // clamp after a hidden tab
        last = now;
        const c = clock.current;
        sceneRef.current.adaptQuality(dt);
        if (c.playing && !document.hidden) {
          c.t += dt;
          if (c.t >= DURATION) {
            c.t = DURATION;
            c.playing = false;
            sceneRef.current.setFree(true);
            setPhase('done');
          }
          setT(c.t);
        }
        sceneRef.current.update(c.t, dt);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    })();
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      sceneRef.current?.dispose();
      audioRef.current.stop();
    };
  }, []);

  const play = useCallback(() => {
    clock.current = { t: 0, playing: true };
    sceneRef.current?.setFree(false);
    setTip(null);
    setT(0);
    setPhase('playing');
    audioRef.current.start();
  }, []);

  const toggleMute = () => {
    const m = !muted;
    setMuted(m);
    audioRef.current.setMuted(m);
  };

  // search: glide to a word in that language and "click" it
  const flyTo = async (langIndex) => {
    setTip(null);
    setFlying(true);
    const hit = await sceneRef.current.flyToLanguage(langIndex);
    setFlying(false);
    setTip({ ...hit, sticky: true });
  };

  // tap a word (after the story) to see which language it is
  const down = useRef(null);
  const onPointerDown = (e) => {
    down.current = { x: e.clientX, y: e.clientY };
    if (tip?.sticky) { setTip(null); sceneRef.current?.clearPick(); }
  };
  const onPointerUp = (e) => {
    if (phase !== 'done' || !down.current) return;
    const moved = Math.hypot(e.clientX - down.current.x, e.clientY - down.current.y);
    if (moved > 6) return;
    const hit = sceneRef.current.pick(e.clientX, e.clientY);
    if (!hit) return setTip(null);
    const r = stageRef.current.getBoundingClientRect();
    setTip({ ...hit, x: e.clientX - r.left, y: e.clientY - r.top });
  };
  useEffect(() => {
    if (!tip || tip.sticky) return;
    const id = setTimeout(() => {
      setTip(null);
      sceneRef.current?.clearPick();
    }, 4000);
    return () => clearTimeout(id);
  }, [tip]);

  const counters = phase === 'intro' ? { sentences: 0, languages: 0 } : countersAt(t);
  const quoteOn = phase !== 'intro' && t >= QUOTE_AT;

  return (
    <main className="layout">
      <section className="window" aria-label="Language of Love">

        <div className="stage" ref={stageRef} onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
          <div className="counters" aria-live="off">
            <div className="label">sentences</div>
            <div className="value">{fmt(counters.sentences)}<span className="of"> / {fmt(TOTAL_SENTENCES)}</span></div>
            <div className="label">languages</div>
            <div className="value">{counters.languages}<span className="of"> / {LANGUAGE_COUNT}</span></div>
          </div>

          <div className={`quote${quoteOn ? ' on' : ''}`}>
            <p>Love has no language,</p>
            <p>yet every language knows how to express it.</p>
            {dedication && <p className="for">— for {dedication}</p>}
          </div>

          {tip && (
            <div className="tip" style={{ left: tip.x, top: tip.y }}>
              <span className="tip-lang">{tip.lang}</span>
              <span className="tip-text">{tip.text}</span>
            </div>
          )}

          {phase === 'done' && <LanguageSearch langs={langs} onSelect={flyTo} busy={flying} />}
          {phase === 'done' && !tip && !flying && <div className="hint">drag to spin · tap a word · or search</div>}

          {phase !== 'intro' && (
            <div className="controls">
              {phase === 'done' && <button onClick={play} aria-label="Replay" title="Replay">↻</button>}
              <button onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'} title={muted ? 'Sound on' : 'Sound off'} className={muted ? 'off' : ''}>♪</button>
            </div>
          )}

          <div className="progress" style={{ transform: `scaleX(${phase === 'intro' ? 0 : t / DURATION})` }} />

          {phase === 'intro' && (
            <div className="intro">
              <h1>Language of Love</h1>
              <p>{fmt(TOTAL_SENTENCES)} ways to say it, in {LANGUAGE_COUNT} languages</p>
              {error ? <p className="err">{error}</p> : (
                <button className="start" onClick={play} disabled={!ready}>
                  {ready ? 'tap to bloom' : 'planting words…'}
                </button>
              )}
            </div>
          )}
        </div>

      </section>

    </main>
  );
}
