'use client';

import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

type Props = {
  title: string;
  children: ReactNode;
  open?: boolean;
  onDismiss: () => void;
};

// The dialog owns focus, Escape and page inertness. Only the header handles
// dragging so that scrolling long meals and AI results remains native.
export default function DashboardSheet({ title, children, open = true, onDismiss }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();

  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (!open) return;

    const header = dialog.querySelector('header')!;
    const body = dialog.querySelector('.sheet-body')!;
    const mobile = window.matchMedia('(max-width: 720px)');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let y = 0;
    let velocity = 0;
    let drag: { id: number; offset: number; samples: { time: number; y: number }[] } | null = null;

    function paint() {
      dialog.style.transform = `translateY(${y}px)`;
      dialog.style.setProperty('--shade', String(.35 * (1 - Math.min(1, Math.max(0, y / dialog.offsetHeight)))));
    }

    function settle(dismiss: boolean) {
      cancelAnimationFrame(frame);
      const target = dismiss ? dialog.offsetHeight + 4 : 0;
      function finish() {
        y = velocity = 0;
        dialog.style.removeProperty('transform');
        dialog.style.removeProperty('--shade');
        if (dismiss) dialog.close();
      }
      if (!mobile.matches || reduce.matches) return finish();

      let previous = performance.now();
      function tick(now: number) {
        // Integrate the spring in small steps even when frames are dropped.
        let elapsed = Math.min(.04, (now - previous) / 1000);
        previous = now;
        while (elapsed > 0) {
          const dt = Math.min(.005, elapsed);
          elapsed -= dt;
          velocity += ((target - y) * 625 - velocity * 50) * dt;
          y += velocity * dt;
        }
        if ((dismiss && y >= target) || (Math.abs(y - target) < .45 && Math.abs(velocity) < 12)) {
          finish();
          return;
        }
        paint();
        frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }

    function start(event: PointerEvent) {
      if (!mobile.matches || !event.isPrimary || event.button !== 0 ||
          (event.target as Element).closest('button')) return;
      cancelAnimationFrame(frame);
      header.setPointerCapture(event.pointerId);
      drag = {
        id: event.pointerId, offset: event.clientY - y,
        samples: [{ time: event.timeStamp, y: event.clientY }],
      };
    }
    function move(event: PointerEvent) {
      if (drag?.id !== event.pointerId) return;
      const position = event.clientY - drag.offset;
      y = position >= 0 ? position : position * .42 / (1 + Math.abs(position) / 120);
      drag.samples = drag.samples.filter(sample => event.timeStamp - sample.time < 95);
      drag.samples.push({ time: event.timeStamp, y: event.clientY });
      paint();
    }
    function release(event: PointerEvent) {
      if (drag?.id !== event.pointerId) return;
      const sample = drag.samples[0];
      const dt = event.timeStamp - sample.time;
      velocity = dt > 0 && dt < 140 ? Math.min(3000, Math.max(-3000, (event.clientY - sample.y) * 1000 / dt)) : 0;
      drag = null;
      settle(event.type === 'pointerup' && y + .2 * velocity > dialog.offsetHeight / 2);
    }
    function dismiss(event: Event) {
      event.preventDefault();
      drag = null;
      settle(true);
    }
    function backdrop(event: MouseEvent) {
      if (event.target === dialog) dismiss(event);
    }

    dialog.showModal();
    body.scrollTop = 0;
    if (mobile.matches && !reduce.matches) {
      y = dialog.offsetHeight;
      paint();
      settle(false);
    }
    const controller = new AbortController();
    const options = { signal: controller.signal };
    dialog.addEventListener('cancel', dismiss, options);
    dialog.addEventListener('click', backdrop, options);
    header.querySelector('button')!.addEventListener('click', dismiss, options);
    header.addEventListener('pointerdown', start, options);
    header.addEventListener('pointermove', move, options);
    header.addEventListener('pointerup', release, options);
    header.addEventListener('pointercancel', release, options);
    return () => {
      controller.abort();
      cancelAnimationFrame(frame);
      dialog.close();
    };
  }, [open]);

  return (
    <dialog ref={ref} className="dashboard-sheet" aria-labelledby={heading}
      onClose={event => { if (!event.currentTarget.open) onDismiss(); }}>
      <div className="sheet-panel">
        <header>
          <h2 id={heading}>{title}</h2>
          <button type="button" aria-label="ปิด" className="icon-button"><X size={20}/></button>
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </dialog>
  );
}
