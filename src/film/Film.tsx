import { track } from '../analytics'
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createWatchScene, type WatchFinish } from '../three/watchScene';
import { canRecordFilm, recordFilm, type FilmRecorder } from './recording';
import { filmDuration, filmShots, filmTimeLabel, getFilmFrame } from './timeline';

type FilmProps = {
  recordedFilm?: string;
};

type Engine = {
  togglePlayback: () => void;
  seek: (time: number) => void;
  toggleRecording: () => void;
};

type RecordingStatus = 'idle' | 'recording' | 'finalizing';
type RecordingDownload = { url: string; extension: string };

const heroPoster = '/assets/solstice-hero.webp';

export default function Film({ recordedFilm }: FilmProps) {
  const stageRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const titleRefs = useRef<(HTMLDivElement | null)[]>([]);
  const engineRef = useRef<Engine | null>(null);

  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenSupported, setFullscreenSupported] = useState(false);
  const [recordingSupported, setRecordingSupported] = useState(false);
  const [recordingStatus, setRecordingStatus] = useState<RecordingStatus>('idle');
  const [download, setDownload] = useState<RecordingDownload | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;

    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let studio: ReturnType<typeof createWatchScene>;
    try {
      studio = createWatchScene(canvas, 'solstice');
    } catch {
      setStatus('unavailable');
      return;
    }

    let elapsed = 0;
    let lastUiTime = 0;
    let running = false;
    let disposed = false;
    let frameRequest: number | null = null;
    let lastFrameTime: number | null = null;
    let lastTitle = -1;
    let lastWatchOpacity = '';
    let lastTitleOpacity = '';
    let lastRecordedFrame = -1;
    let activeFinish: WatchFinish = 'solstice';
    let viewport = { aspect: 1.6, wide: true };
    let recorder: FilmRecorder | null = null;
    let downloadUrl = '';
    const startingSecond = studio.secondHand.rotation.z;

    function paint() {
      const frame = getFilmFrame(elapsed);
      if (frame.shot.finish !== activeFinish) {
        activeFinish = frame.shot.finish;
        studio.setFinish(activeFinish);
      }

      const distance = Math.max(frame.distance, 5.0 / viewport.aspect);
      studio.camera.position.set(0, frame.focus, distance);
      studio.camera.lookAt(0, frame.focus, 0);
      studio.watch.rotation.set(frame.pitch, frame.turn, frame.roll);
      studio.secondHand.rotation.z = startingSecond - elapsed * Math.PI / 30;
      studio.keyLight.position.x = frame.keyPosition;
      studio.render();

      const watchOpacity = frame.watchOpacity.toFixed(3);
      const titleOpacity = frame.titlesOpacity.toFixed(3);
      if (watchOpacity !== lastWatchOpacity) {
        stage!.style.setProperty('--film-watch-opacity', watchOpacity);
        lastWatchOpacity = watchOpacity;
      }
      if (titleOpacity !== lastTitleOpacity) {
        stage!.style.setProperty('--film-title-opacity', titleOpacity);
        lastTitleOpacity = titleOpacity;
      }
      if (frame.index !== lastTitle) {
        titleRefs.current[lastTitle]?.removeAttribute('data-current');
        titleRefs.current[frame.index]?.setAttribute('data-current', 'true');
        lastTitle = frame.index;
      }
      const recordedFrame = Math.floor(elapsed * 30);
      if (recorder && recordedFrame !== lastRecordedFrame) {
        recorder.paint(frame, viewport.wide);
        lastRecordedFrame = recordedFrame;
      }
    }

    function fitViewport() {
      const width = canvas!.clientWidth;
      const height = canvas!.clientHeight;
      if (!width || !height) return;
      const aspect = width / height;
      const wide = width >= 720 && aspect >= 1.15;
      viewport = { aspect, wide };
      stage!.dataset.composition = wide ? 'wide' : 'narrow';
      studio.resize();
      studio.camera.setViewOffset(width, height, wide ? -width * 0.21 : 0, wide ? 0 : -height * 0.10, width, height);
      paint();
    }

    function stopPlayback() {
      running = false;
      lastFrameTime = null;
      if (frameRequest !== null) window.cancelAnimationFrame(frameRequest);
      frameRequest = null;
      setPlaying(false);
    }

    function stopRecording(discard = false) {
      if (!recorder) return;
      setRecordingStatus('finalizing');
      recorder.stop(discard);
      recorder = null;
    }

    function animate(timestamp: number) {
      if (!running) return;
      if (lastFrameTime !== null) elapsed = Math.min(filmDuration, elapsed + Math.min(0.12, (timestamp - lastFrameTime) / 1_000));
      lastFrameTime = timestamp;
      paint();

      if (elapsed === filmDuration || Math.abs(elapsed - lastUiTime) >= 0.09) {
        lastUiTime = elapsed;
        setTime(elapsed);
      }
      if (elapsed === filmDuration) {
        stopPlayback();
        stopRecording();
        return;
      }
      frameRequest = window.requestAnimationFrame(animate);
    }

    function seek(position: number) {
      if (recorder) return;
      elapsed = Math.min(filmDuration, Math.max(0, position));
      lastUiTime = elapsed;
      lastFrameTime = null;
      setTime(elapsed);
      paint();
    }

    function startPlayback() {
      track('play_film')
      if (running) return;
      running = true;
      lastFrameTime = null;
      setPlaying(true);
      frameRequest = window.requestAnimationFrame(animate);
    }

    function togglePlayback() {
      if (recorder) return;
      if (running) {
        stopPlayback();
        setTime(elapsed);
      } else {
        if (elapsed === filmDuration) seek(0);
        startPlayback();
      }
    }

    function toggleRecording() {
      if (recorder) {
        stopPlayback();
        stopRecording(true);
        setNotice('Recording cancelled.');
        return;
      }

      try {
        stopPlayback();
        seek(0);
        lastRecordedFrame = -1;
        recorder = recordFilm(canvas!, (result, error) => {
          if (disposed) return;
          recorder = null;
          setRecordingStatus('idle');
          if (error) setNotice(error);
          if (!result) return;
          if (downloadUrl) URL.revokeObjectURL(downloadUrl);
          downloadUrl = URL.createObjectURL(result.blob);
          setDownload({ url: downloadUrl, extension: result.extension });
          setNotice('Your recording is ready to download.');
        });
        setRecordingStatus('recording');
        setNotice('Keep this tab open while the film records.');
        paint();
        startPlayback();
      } catch {
        setRecordingStatus('idle');
        setNotice('This browser could not start the recording.');
      }
    }

    function onContextLost(event: Event) {
      event.preventDefault();
      stopPlayback();
      stopRecording(true);
      setNotice('');
      setStatus('unavailable');
    }

    function onMotionChange(event: MediaQueryListEvent) {
      if (event.matches && !recorder) stopPlayback();
    }

    engineRef.current = { togglePlayback, seek, toggleRecording };
    canvas.addEventListener('webglcontextlost', onContextLost);
    motionPreference.addEventListener?.('change', onMotionChange);
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(fitViewport) : null;
    if (observer) observer.observe(canvas);
    else window.addEventListener('resize', fitViewport);

    fitViewport();
    setTime(0);
    setStatus('ready');
    setFullscreenSupported(typeof stage.requestFullscreen === 'function' && document.fullscreenEnabled);
    setRecordingSupported(canRecordFilm());
    if (!motionPreference.matches) startPlayback();

    return () => {
      disposed = true;
      engineRef.current = null;
      running = false;
      if (frameRequest !== null) window.cancelAnimationFrame(frameRequest);
      recorder?.stop(true);
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      observer?.disconnect();
      if (!observer) window.removeEventListener('resize', fitViewport);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      motionPreference.removeEventListener?.('change', onMotionChange);
      studio.dispose();
    };
  }, [attempt]);

  useEffect(() => {
    const observeFullscreen = () => setIsFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener('fullscreenchange', observeFullscreen);
    return () => document.removeEventListener('fullscreenchange', observeFullscreen);
  }, []);

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === stageRef.current) await document.exitFullscreen();
      else await stageRef.current?.requestFullscreen();
    } catch {
      setNotice('The browser could not open full screen.');
    }
  }

  function retryFilm() {
    setStatus('loading');
    setDownload(null);
    setNotice('');
    setAttempt((value) => value + 1);
  }

  const atEnd = time >= filmDuration;
  const locked = recordingStatus !== 'idle';
  const playbackLabel = atEnd ? 'Replay film' : playing ? 'Pause film' : 'Play film';
  const recordingLabel = recordingStatus === 'recording' ? 'Cancel recording' : recordingStatus === 'finalizing' ? 'Preparing recording' : 'Record film';

  return (
    <section className="aura-film" aria-labelledby="aura-film-heading" aria-describedby="aura-film-summary" ref={stageRef} data-status={status}>
      <h1 id="aura-film-heading" className="aura-film__sr-only">A Study in Time</h1>
      <p id="aura-film-summary" className="aura-film__sr-only">A silent, 26-second film follows the light across three Aura watches. Champagne Solstice opens the film, followed by onyx Nocturne and oxblood Meridian.</p>
      <picture className="aura-film__poster">
        <source media="(max-width: 719px)" srcSet="/assets/solstice-hero-mobile.webp" />
        <img src={heroPoster} alt="" loading="eager" decoding="async" />
      </picture>
      <canvas key={attempt} className="aura-film__canvas" ref={canvasRef} aria-hidden="true" />
      <div className="aura-film__vignette" aria-hidden="true" />
      <div className="aura-film__titles" aria-hidden="true">
        {filmShots.map((shot, index) => (
          <div className="aura-film__title-group" key={shot.title} ref={(element) => { titleRefs.current[index] = element; }}>
            <span className="aura-film__eyebrow">{shot.caption}</span>
            <div className="aura-film__title">
              {shot.title}
              {shot.italic && <em>{shot.italic}</em>}
            </div>
          </div>
        ))}
      </div>

      {status === 'ready' && (
        <div className="aura-film__control-panel">
          <div className="aura-film__timeline">
            <button className="aura-film__play" type="button" aria-label={playbackLabel} title={playbackLabel} onClick={() => engineRef.current?.togglePlayback()} disabled={locked}>
              <span className={`aura-film__icon aura-film__icon--${atEnd ? 'replay' : playing ? 'pause' : 'play'}`} aria-hidden="true" />
            </button>
            <span className="aura-film__time" aria-hidden="true">{filmTimeLabel(time)}</span>
            <input
              className="aura-film__seek"
              type="range"
              min="0"
              max={filmDuration}
              step="0.05"
              value={time}
              aria-label="Film position"
              aria-valuetext={`${filmTimeLabel(time)} of ${filmTimeLabel(filmDuration)}`}
              onChange={(event) => engineRef.current?.seek(event.currentTarget.valueAsNumber)}
              style={{ '--film-progress': `${time / filmDuration * 100}%` } as CSSProperties}
              disabled={locked}
            />
            <span className="aura-film__time" aria-hidden="true">{filmTimeLabel(filmDuration)}</span>
          </div>
          <div className="aura-film__actions">
            <a className="aura-film__collection" href="/#collection">Explore the collection</a>
            <div className="aura-film__utility">
              {recordedFilm && <a className="aura-film__record" href={recordedFilm} download>Download MP4</a>}
              {download ? (
                <a className="aura-film__record" href={download.url} download={`Aura-A-Study-in-Time.${download.extension}`}>
                  Save recording
                </a>
              ) : recordingSupported && (
                <button className="aura-film__record" type="button" disabled={recordingStatus === 'finalizing'} onClick={() => engineRef.current?.toggleRecording()}>
                  <span className="aura-film__record-dot" aria-hidden="true" />
                  {recordingLabel}
                </button>
              )}
              {fullscreenSupported && (
                <button className="aura-film__fullscreen" type="button" aria-label={isFullscreen ? 'Exit full screen' : 'Full screen'} title={isFullscreen ? 'Exit full screen' : 'Full screen'} onClick={toggleFullscreen} disabled={locked}>
                  <span className="aura-film__icon aura-film__icon--full" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
          <p className="aura-film__notice" role="status">{notice}</p>
        </div>
      )}

      {status === 'unavailable' && (
        <div className="aura-film__fallback">
          {recordedFilm ? (
            <>
              <video className="aura-film__video" src={recordedFilm} poster={heroPoster} aria-label="A Study in Time" controls playsInline preload="none" onPlay={() => track('play_film')} />
              <div className="aura-film__fallback-actions">
                <a className="aura-film__record" href={recordedFilm} download>Download MP4</a>
                <a className="aura-film__collection" href="/#collection">Explore the collection</a>
              </div>
            </>
          ) : (
            <>
              <div className="aura-film__title">A Study <em>in Time.</em></div>
              <p>3D playback is unavailable on this device.</p>
              <div className="aura-film__fallback-actions">
                <button className="aura-film__record" type="button" onClick={retryFilm}>Try playback again</button>
                <a className="aura-film__collection" href="/#collection">Explore the collection</a>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
