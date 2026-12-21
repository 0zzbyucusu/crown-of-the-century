import React, { useEffect, useRef, useState } from 'react';

// Uygulama genelinde açıklama kutusu.
// - `data-tip` ya da `title` taşıyan her öğe için çalışır (title otomatik data-tip'e çevrilir,
//   böylece tarayıcının kendi küçük kutusu çıkmaz).
// - Fare ile üzerine gelince 250 ms sonra, dokunmatik ekranda 450 ms basılı tutunca açılır.
// - Metindeki "\n" satır başı olarak gösterilir.

interface TipState {
  text: string;
  x: number;
  y: number;
  above: boolean;
}

const HOVER_DELAY = 250;
const LONG_PRESS = 450;

function findTipTarget(el: EventTarget | null): HTMLElement | null {
  if (!(el instanceof Element)) return null;
  const t = el.closest('[data-tip],[title]') as HTMLElement | null;
  if (!t) return null;
  const title = t.getAttribute('title');
  if (title) {
    t.setAttribute('data-tip', title);
    t.removeAttribute('title');
  }
  return t.getAttribute('data-tip') ? t : null;
}

export const TooltipLayer: React.FC = () => {
  const [tip, setTip] = useState<TipState | null>(null);
  const timer = useRef<number | null>(null);
  const current = useRef<HTMLElement | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => {
    const clear = () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = null;
    };
    const show = (t: HTMLElement) => {
      const text = t.getAttribute('data-tip');
      if (!text) return;
      const r = t.getBoundingClientRect();
      const above = r.bottom + 120 > window.innerHeight;
      setTip({ text, x: r.left + r.width / 2, y: above ? r.top - 6 : r.bottom + 6, above });
    };

    const onOver = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const t = findTipTarget(e.target);
      if (t === current.current) return;
      current.current = t;
      clear();
      setTip(null);
      if (t) timer.current = window.setTimeout(() => show(t), HOVER_DELAY);
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') {
        clear();
        setTip(null);
        return;
      }
      const t = findTipTarget(e.target);
      clear();
      setTip(null);
      current.current = t;
      if (t) {
        timer.current = window.setTimeout(() => {
          show(t);
          suppressClick.current = true;
        }, LONG_PRESS);
      }
    };
    const onUpOrMove = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      if (e.type === 'pointermove' && timer.current === null) return;
      if (e.type === 'pointermove') {
        // parmak kayarsa uzun basma iptal
        if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clear();
        return;
      }
      clear();
    };
    const onClickCapture = (e: MouseEvent) => {
      if (suppressClick.current) {
        // açıklama için uzun basıldıysa düğmenin kendisi tetiklenmesin
        suppressClick.current = false;
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const hide = () => {
      clear();
      setTip(null);
      current.current = null;
    };

    document.addEventListener('pointerover', onOver, true);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointerup', onUpOrMove, true);
    document.addEventListener('pointermove', onUpOrMove, true);
    document.addEventListener('click', onClickCapture, true);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      document.removeEventListener('pointerover', onOver, true);
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointerup', onUpOrMove, true);
      document.removeEventListener('pointermove', onUpOrMove, true);
      document.removeEventListener('click', onClickCapture, true);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
      clear();
    };
  }, []);

  if (!tip) return null;
  const maxW = 280;
  const left = Math.max(8, Math.min(window.innerWidth - maxW - 8, tip.x - maxW / 2));
  return (
    <div
      role="tooltip"
      className="fixed z-[200] pointer-events-none px-2.5 py-1.5 rounded-lg bg-[#2E1A12]/97 border border-[#C9A24B]/60 shadow-2xl text-[11.5px] leading-snug text-[#F3E8CF] whitespace-pre-line"
      style={{
        left,
        maxWidth: maxW,
        top: tip.above ? undefined : tip.y,
        bottom: tip.above ? window.innerHeight - tip.y : undefined,
      }}
    >
      {tip.text}
    </div>
  );
};
