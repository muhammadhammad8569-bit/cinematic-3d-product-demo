import { useEffect, useId, useRef, useState } from 'react';
import { editions } from '../catalog';
import type { WatchFinish } from './watchScene';
import { mountWatchViewer } from './viewerControls';
import type { ViewerStatus, WatchView } from './viewerControls';
import './watch-viewer.css';

type WatchViewerProps = {
  finish: WatchFinish;
  onFinishChange?: (finish: WatchFinish) => void;
  poster?: string;
  showFinishes?: boolean;
};

const views = [
  { id: 'whole', label: 'Full watch' },
  { id: 'dial', label: 'Dial' },
  { id: 'case', label: 'Case' },
  { id: 'bracelet', label: 'Bracelet' },
] as const;

export default function WatchViewer({ finish, onFinishChange, poster, showFinishes = true }: WatchViewerProps) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewer = useRef<ReturnType<typeof mountWatchViewer> | undefined>(undefined);
  const [status, setStatus] = useState<ViewerStatus>('loading');
  const [dragging, setDragging] = useState(false);
  const [view, setView] = useState<WatchView | null>('whole');
  const [internalFinish, setInternalFinish] = useState(finish);
  const currentFinish = onFinishChange ? finish : internalFinish;
  const model = editions.find((item) => item.id === currentFinish)?.name;
  const instructionsId = useId();
  const initialFinish = useRef(finish);

  useEffect(() => {
    if (!stage.current || !canvas.current) return;
    const controls = mountWatchViewer(canvas.current, stage.current, initialFinish.current, {
      onStatus: setStatus,
      onDrag: setDragging,
      onOrbit: () => setView(null),
      onReset: () => setView('whole'),
    });
    viewer.current = controls;
    return () => {
      viewer.current = undefined;
      controls.dispose();
    };
  }, []);

  useEffect(() => setInternalFinish(finish), [finish]);

  useEffect(() => {
    viewer.current?.setFinish(currentFinish);
  }, [currentFinish]);

  function chooseView(value: WatchView) {
    setView(value);
    viewer.current?.setView(value);
  }

  function chooseFinish(value: WatchFinish) {
    if (onFinishChange) onFinishChange(value);
    else setInternalFinish(value);
  }

  return (
    <div className="aura-watch-viewer" data-status={status}>
      <div className="aura-watch-stage" ref={stage} data-dragging={dragging || undefined}>
        {poster && <img className="aura-watch-poster" src={poster} alt="" loading="lazy" decoding="async" />}
        <canvas
          className="aura-watch-canvas"
          ref={canvas}
          role="group"
          aria-label={`${model} interactive watch model`}
          aria-describedby={instructionsId}
          aria-hidden={status !== 'ready' || undefined}
          tabIndex={status === 'ready' ? 0 : -1}
        />
        <span className="aura-watch-visually-hidden" id={instructionsId}>
          Use the arrow keys or drag to rotate the watch. Use plus or minus to zoom and Home to reset.
        </span>
        {status === 'ready' ? (
          <>
            <span className="aura-watch-instruction" aria-hidden="true">Drag to rotate</span>
            <div className="aura-watch-zoom" role="group" aria-label="Zoom controls">
              <button type="button" className="aura-watch-zoom-step" aria-label="Zoom in" onClick={() => viewer.current?.zoom(0.84)}>+</button>
              <button type="button" className="aura-watch-zoom-step" aria-label="Zoom out" onClick={() => viewer.current?.zoom(1.19)}>−</button>
              <button type="button" className="aura-watch-zoom-reset" onClick={() => chooseView('whole')}>Reset</button>
            </div>
          </>
        ) : (
          <span className="aura-watch-instruction" role="status">
            {status === 'loading' ? 'Loading the 3D view' : '3D view unavailable on this device'}
          </span>
        )}
      </div>
      <div className="aura-watch-controls">
        {showFinishes && (
          <div className="aura-watch-finishes" role="group" aria-label="Watch finish">
            {editions.map((item) => (
              <button type="button" key={item.id} onClick={() => chooseFinish(item.id)} aria-pressed={item.id === currentFinish}>
                <span className="aura-watch-swatch" aria-hidden="true" style={{ backgroundColor: item.swatch }} />
                {item.finish}
              </button>
            ))}
          </div>
        )}
        {status !== 'unavailable' && (
          <div className="aura-watch-views" role="group" aria-label="Watch details">
            {views.map((item) => (
              <button
                type="button"
                key={item.id}
                aria-pressed={item.id === view}
                disabled={status === 'loading'}
                onClick={() => chooseView(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
