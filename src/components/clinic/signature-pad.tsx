'use client';

import { Eraser } from 'lucide-react';
import * as React from 'react';
import { Button } from '@/components/ui/button';

/** Drawn signature on a canvas (mouse, pen or finger). Emits a PNG data URL, or null when cleared. */
export function SignaturePad({ id, onChange, invalid }: { id: string; onChange: (png: string | null) => void; invalid?: boolean }) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const drawing = React.useRef(false);
  const [empty, setEmpty] = React.useState(true);

  React.useEffect(() => {
    const c = canvasRef.current!;
    const ratio = window.devicePixelRatio || 1;
    c.width = c.offsetWidth * ratio;
    c.height = c.offsetHeight * ratio;
    const ctx = c.getContext('2d')!;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1e293b';
  }, []);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const ctx = e.currentTarget.getContext('2d')!;
    const p = point(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = e.currentTarget.getContext('2d')!;
    const p = point(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    setEmpty(false);
    onChange(canvasRef.current!.toDataURL('image/png'));
  };
  const clear = () => {
    const c = canvasRef.current!;
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
    setEmpty(true);
    onChange(null);
  };

  return (
    <div>
      <div className={`relative rounded-lg border-2 border-dashed bg-white ${invalid ? 'border-destructive' : 'border-input'}`}>
        <canvas
          id={id}
          ref={canvasRef}
          role="img"
          aria-label={empty ? 'Signature area, empty. Draw your signature here.' : 'Signature drawn'}
          className="h-36 w-full touch-none"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerLeave={up}
        />
        {empty && <span className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs text-slate-400">Sign here with your finger or mouse</span>}
      </div>
      <Button type="button" size="sm" variant="ghost" className="mt-1" onClick={clear} disabled={empty}>
        <Eraser /> Clear
      </Button>
    </div>
  );
}
