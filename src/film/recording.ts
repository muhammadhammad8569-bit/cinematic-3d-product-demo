import type { FilmFrame } from './timeline';

type Result = { blob: Blob; extension: 'mp4' | 'webm' };
export type FilmRecorder = {
  paint: (frame: FilmFrame, wide: boolean) => void;
  stop: (cancelled?: boolean) => void;
};

const formats = [
  'video/mp4;codecs=avc1.42001f',
  'video/mp4',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
];

export function canRecordFilm() {
  return typeof MediaRecorder === 'function' && typeof HTMLCanvasElement.prototype.captureStream === 'function';
}

function openRecorder(stream: MediaStream) {
  for (const mimeType of formats) {
    if (!MediaRecorder.isTypeSupported(mimeType)) continue;
    try {
      return new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 });
    } catch {
      // A platform may advertise a codec that its encoder cannot open at this resolution.
    }
  }
  return new MediaRecorder(stream, { videoBitsPerSecond: 4_000_000 });
}

function caption(context: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  for (const letter of text) {
    context.fillText(letter, x, y);
    x += context.measureText(letter).width + spacing;
  }
}

function compose(context: CanvasRenderingContext2D, source: HTMLCanvasElement, frame: FilmFrame, wide: boolean) {
  const { width, height } = context.canvas;
  const center = wide ? width * 0.71 : width * 0.50;
  const backdrop = context.createRadialGradient(center, height * 0.48, 0, center, height * 0.48, Math.max(width, height) * 0.64);
  backdrop.addColorStop(0, '#3f1e22');
  backdrop.addColorStop(0.57, '#241015');
  backdrop.addColorStop(1, '#160a0d');
  context.fillStyle = backdrop;
  context.fillRect(0, 0, width, height);
  context.globalAlpha = frame.watchOpacity;
  context.drawImage(source, 0, 0, width, height);
  context.globalAlpha = 1;

  const x = width * (wide ? 0.083 : 0.065);
  const y = height * (wide ? 0.36 : 0.092);
  const fontSize = Math.min(wide ? width * 0.077 : width * 0.137, height * 0.16);
  const labelSize = Math.max(10, Math.round(fontSize * 0.135));

  context.globalAlpha = frame.titlesOpacity;
  context.textBaseline = 'top';
  context.fillStyle = '#d4a88c';
  context.font = `600 ${labelSize}px "DM Sans Variable", sans-serif`;
  caption(context, frame.shot.caption, x, y, labelSize * 0.26);

  const textY = y + labelSize * 2.2;
  context.fillStyle = '#f5eee6';
  context.font = `${fontSize}px "Instrument Serif", Georgia, serif`;
  context.fillText(frame.shot.title, x, textY);
  if (frame.shot.italic) {
    context.fillStyle = '#d6ac97';
    context.font = `italic ${fontSize}px "Instrument Serif", Georgia, serif`;
    context.fillText(frame.shot.italic, x, textY + fontSize * 0.93);
  }
  context.globalAlpha = 1;
}

export function recordFilm(source: HTMLCanvasElement, onComplete: (result: Result | null, error?: string) => void): FilmRecorder {
  const output = document.createElement('canvas');
  const scale = Math.min(1, 1280 / source.width, 720 / source.height);
  output.width = Math.max(2, Math.floor(source.width * scale * 0.5) * 2);
  output.height = Math.max(2, Math.floor(source.height * scale * 0.5) * 2);
  const context = output.getContext('2d', { alpha: false });
  if (!context) throw new Error('The recording canvas could not be opened.');

  const stream = output.captureStream(30);
  const stopTracks = () => stream.getTracks().forEach((track) => track.stop());
  let recorder: MediaRecorder;
  try {
    recorder = openRecorder(stream);
  } catch (error) {
    stopTracks();
    throw error;
  }

  const chunks: Blob[] = [];
  let cancelled = false;
  let settled = false;
  function complete(result: Result | null, error?: string) {
    if (settled) return;
    settled = true;
    stopTracks();
    onComplete(result, error);
  }

  recorder.addEventListener('dataavailable', (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  });
  recorder.addEventListener('error', () => complete(null, 'The browser could not record this film.'));
  recorder.addEventListener('stop', () => {
    if (cancelled) {
      complete(null);
      return;
    }

    const type = recorder.mimeType || chunks[0]?.type || 'video/webm';
    const extension = type.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: `video/${extension}` });
    complete(blob.size ? { blob, extension } : null, blob.size ? undefined : 'The browser returned an empty recording.');
  });

  try {
    recorder.start();
  } catch (error) {
    stopTracks();
    throw error;
  }

  return {
    paint: (frame, wide) => compose(context, source, frame, wide),
    stop: (discard = false) => {
      cancelled = discard;
      if (recorder.state !== 'inactive') recorder.stop();
    },
  };
}
