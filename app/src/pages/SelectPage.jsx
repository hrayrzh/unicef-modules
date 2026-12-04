import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { MODULES } from '../data/module01';
import { useProgressStore } from '../store/progress';
import { reducedMotion } from '../components/ix/shared';
import { CARD_GLOW, READER_GLOW, readerGlowScale } from '../readerGlow';
import { LOGOS, DISCLAIMER } from '../data/credits';

const ANGLE_STEP = 20; // was an editor-tunable prop in the source design

// Карточка → весь экран. Лист цвета читалки (--ms-page) вырастает из карточки
// клип-маской, а не масштабом: так скругление и текст не растягиваются, а в
// конце лист совпадает с фоном читалки и смена страницы не видна. Обратный
// путь (✕ в читалке) сжимает лист в ту же карточку.
const OPEN_MS = 680;
const CLOSE_MS = 560;
const clipOf = (r) => {
  const W = window.innerWidth;
  const H = window.innerHeight;
  return `inset(${r.top}px ${W - r.right}px ${H - r.bottom}px ${r.left}px round 18px)`;
};
const FULL = 'inset(0px 0px 0px 0px round 0px)';

export default function SelectPage() {
  const navigate = useNavigate();
  const done = useProgressStore((s) => s.done);
  const reset = useProgressStore((s) => s.reset);
  const lastModule = useProgressStore((s) => s.lastModule);
  const n = MODULES.length;
  // Which card the wheel is focused on. Starts on the module the reader was
  // closed from, so ✕ brings you back to the card you left, not to module 1.
  const [active, setActive] = useState(() => Math.min(n - 1, Math.max(0, lastModule || 0)));
  const a = MODULES[active];

  const jump = useCallback(
    (i) => setActive(Math.min(n - 1, Math.max(0, i))),
    [n, setActive],
  );

  const location = useLocation();
  const cardRefs = useRef([]);
  const sheetRef = useRef(null);
  const glowRef = useRef(null);
  // { dir: 'open' | 'close', i, rect } while the card ↔ screen transition runs.
  const [launch, setLaunch] = useState(null);

  const start = useCallback(() => {
    if (launch) return;
    const el = cardRefs.current[active];
    if (!el || reducedMotion()) { navigate(`/module/${active + 1}`); return; }
    setLaunch({ dir: 'open', i: active, rect: el.getBoundingClientRect() });
  }, [active, navigate, launch]);

  // Высота подвала с логотипами → `--foot` на корне. От неё отсчитываются
  // кнопки, текст модуля и место под колоду (global.css › ms-deck-stage):
  // текст дисклеймера переносится по-разному на разной ширине, и любое
  // число, вписанное руками, на каком-то экране дало бы наложение.
  // Эффект стоит ПЕРВЫМ: эффект возврата из читалки ниже мерит карточку,
  // и к этому моменту колода уже должна стоять на своём месте.
  // Переходы колоды включаются кадром позже (класс is-measured): иначе
  // смена --foot после первого расчёта анимировала бы карточки на загрузке.
  const rootRef = useRef(null);
  const footRef = useRef(null);
  useLayoutEffect(() => {
    const root = rootRef.current;
    const foot = footRef.current;
    if (!root || !foot) return undefined;
    const measure = () => root.style.setProperty('--foot', `${Math.ceil(foot.getBoundingClientRect().height)}px`);
    measure();
    const raf = requestAnimationFrame(() => root.classList.add('is-measured'));
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(measure); ro.observe(foot); }
    else window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(raf);
      if (ro) ro.disconnect(); else window.removeEventListener('resize', measure);
    };
  }, []);

  // Back from the reader: the sheet starts full screen and shrinks into the
  // card of the module that was just closed.
  useLayoutEffect(() => {
    if (location.state?.from !== 'reader') return;
    navigate('/', { replace: true, state: null });
    const el = cardRefs.current[active];
    if (!el || reducedMotion()) return;
    setLaunch({ dir: 'close', i: active, rect: el.getBoundingClientRect() });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // `navigate` changes identity with the location; the animation must not
  // restart because of that, so it is read through a ref.
  const navRef = useRef(navigate);
  navRef.current = navigate;

  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    if (!launch || !sheet) return undefined;
    const open = launch.dir === 'open';
    const card = clipOf(launch.rect);
    const timing = { duration: open ? OPEN_MS : CLOSE_MS, easing: 'cubic-bezier(.72,0,.18,1)', fill: 'forwards' };
    const anim = sheet.animate([{ clipPath: open ? card : FULL }, { clipPath: open ? FULL : card }], timing);
    // The card's glow rides along: its anchor is the card's top-right corner,
    // which travels to the screen's top-right corner as the sheet grows, and
    // it lands exactly where the reader shows it at scroll 0 (readerGlow.js,
    // ReaderPage › .ms-reader-glow), so the hand-over is invisible.
    const glow = glowRef.current;
    if (glow) {
      const r = launch.rect;
      const atCard = { transform: 'translate(0px, 0px) scale(1)' };
      // Corner of the glow box: on the card (r.right + 90, r.top − 100), in
      // the reader (screen right + 290, −220).
      const dx = window.innerWidth + READER_GLOW.outRight - (r.right - CARD_GLOW.right);
      const dy = READER_GLOW.top - (r.top + CARD_GLOW.top);
      const atScreen = { transform: `translate(${dx}px, ${dy}px) scale(${readerGlowScale()})` };
      glow.animate(open ? [atCard, atScreen] : [atScreen, atCard], timing);
    }
    let live = true;
    anim.finished.then(() => {
      if (!live) return;
      if (open) navRef.current(`/module/${launch.i + 1}`);
      else setLaunch(null);
    }).catch(() => {});
    return () => { live = false; anim.cancel(); };
  }, [launch]);

  // Swipe left/right anywhere on the screen moves the deck. Pointer events
  // cover touch, mouse drag and pen alike. A recognised swipe suppresses the
  // click that the browser fires on release, so the card under the finger
  // doesn't also open or refocus.
  const swipe = useRef({ x: 0, y: 0, id: null, fired: false });
  const SWIPE_MIN = 48;
  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId, fired: false };
  };
  const onPointerUp = (e) => {
    const s = swipe.current;
    if (s.id !== e.pointerId) return;
    s.id = null;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    s.fired = true;
    jump(dx < 0 ? active + 1 : active - 1);
  };
  const onClickCapture = (e) => {
    if (swipe.current.fired) { swipe.current.fired = false; e.stopPropagation(); e.preventDefault(); }
  };

  useEffect(() => {
    const onKey = (e) => {
      if (launch) return;
      if (['ArrowDown', 'ArrowRight'].includes(e.key)) { e.preventDefault(); jump(active + 1); }
      if (['ArrowUp', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); jump(active - 1); }
      if (e.key === 'Enter') start();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, jump, start, launch]);

  return (
    <div
      ref={rootRef}
      className="ms-select"
      style={{ position: 'relative', height: '100dvh', overflow: 'hidden', touchAction: 'pan-y', userSelect: 'none' }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { swipe.current.id = null; }}
      onClickCapture={onClickCapture}
    >
      <header
        className="ms-select-head"
        style={{
          position: 'fixed', top: 0, left: 0, right: 0, zIndex: 40,
          padding: '22px 34px', display: 'flex', alignItems: 'center', gap: 20,
          animation: 'msFadeIn .9s ease both',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
          <div style={{ width: 34, height: 34, borderRadius: 11, background: 'rgba(246,244,239,.08)', border: '1px solid rgba(246,244,239,.18)', display: 'grid', placeItems: 'center' }}>
            <div style={{ width: 13, height: 13, borderRadius: '4px 4px 7px 7px', border: '2.5px solid #1CABE2' }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.05 }}>
            <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: '-.2px' }}>SafeSteps</span>
            <span style={{ fontSize: 10.5, color: '#8891A0', letterSpacing: '.1em', textTransform: 'uppercase' }}>Digital safety</span>
          </div>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 26 }}>
          <span className="ms-select-hint" style={{ fontSize: 12, letterSpacing: '.16em', textTransform: 'uppercase', color: '#7C8593' }}>Ընտրեք մոդուլը</span>
          <span style={{ display: 'flex', alignItems: 'baseline', gap: 3, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', flexShrink: 0 }}>
            <span style={{ fontSize: 22, fontWeight: 600, letterSpacing: '-.5px', color: '#F6F4EF' }}>
              {String(active + 1).padStart(2, '0')}
            </span>
            <span style={{ fontSize: 12.5, color: '#6E7787' }}>/ {String(n).padStart(2, '0')}</span>
          </span>
        </div>
      </header>

      {/* Left dot rail */}
      <div className="ms-deck-rail" style={{ position: 'fixed', left: 34, top: '50%', transform: 'translateY(-50%)', zIndex: 40, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {MODULES.map((m, i) => (
          <div
            key={i}
            role="button"
            tabIndex={0}
            aria-label={`Մոդուլ ${i + 1}`}
            onClick={() => jump(i)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jump(i); } }}
            style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer', opacity: i === active ? 1 : 0.6, transition: 'opacity .4s ease' }}
          >
            <span style={{ width: i === active ? 34 : 14, height: 2, background: i === active ? a.accent : 'rgba(246,244,239,.3)', transition: 'width .5s cubic-bezier(.4,0,.2,1), background .5s' }} />
            <span style={{ fontSize: 11, letterSpacing: '.1em', color: i === active ? '#F6F4EF' : '#6E7787', fontVariantNumeric: 'tabular-nums', transition: 'color .5s' }}>
              {String(i + 1).padStart(2, '0')}
            </span>
          </div>
        ))}
      </div>

      {/* The arc of cards */}
      {/* Размер и место колоды — в global.css (.ms-deck-stage): они зависят
          от высоты подвала с логотипами. */}
      <div
        className="ms-deck-stage"
        style={{ position: 'fixed', left: '50%', width: 0, height: 0, zIndex: 20 }}
      >
        {MODULES.map((m, i) => {
          const d = i - active;
          const dist = Math.abs(d);
          const focused = dist === 0;
          const isDone = !!done[i];
          return (
            <div
              key={i}
              // Side card: bring it into focus. Focused card: open the module,
              // same as the CTA below — the card itself is the biggest tap target.
              onClick={() => { if (!focused) jump(i); else if (m.ready) start(); }}
              role={focused && m.ready ? 'button' : undefined}
              aria-label={focused && m.ready ? `Սկսել՝ ${m.title}` : undefined}
              style={{
                position: 'absolute', left: 0, top: 0,
                width: 'var(--cw)', height: 'var(--ch)',
                marginLeft: 'calc(var(--cw) / -2)', marginTop: 'calc(var(--ch) / -2)',
                transform: `rotate(${(d * ANGLE_STEP).toFixed(2)}deg) translateY(calc(-1 * var(--R)))`,
                transformOrigin: '50% 50%',
                opacity: focused ? 1 : dist === 1 ? 0.5 : dist === 2 ? 0.18 : 0,
                filter: `blur(${focused ? '0px' : dist === 1 ? '5px' : '11px'}) grayscale(${focused ? 0 : 0.85})`,
                zIndex: 20 - dist,
                cursor: focused && !m.ready ? 'default' : 'pointer',
                pointerEvents: dist > 2 ? 'none' : 'auto',
                transition: 'transform 460ms cubic-bezier(.62,0,.26,1), opacity 280ms ease-out, filter 300ms ease-out',
                willChange: 'transform, opacity',
              }}
            >
              <div
                ref={(el) => { cardRefs.current[i] = el; }}
                className="ms-deck-card"
                style={{
                  position: 'relative', width: '100%', height: '100%', borderRadius: 18, overflow: 'hidden',
                  background: '#F7F5F0',
                  border: `1px solid ${focused ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.4)'}`,
                  boxShadow: focused
                    ? '0 46px 90px -40px rgba(0,0,0,.85), 0 0 0 1px rgba(255,255,255,.08)'
                    : '0 30px 60px -40px rgba(0,0,0,.7)',
                  transition: 'box-shadow 320ms ease-out, border-color 320ms ease-out',
                }}
              >
                <div style={{ position: 'absolute', inset: 0, background: m.wash }} />
                <div style={{ position: 'absolute', width: CARD_GLOW.size, height: CARD_GLOW.size, borderRadius: '50%', right: CARD_GLOW.right, top: CARD_GLOW.top, background: m.glow, filter: 'blur(26px)' }} />
                <div style={{ position: 'relative', height: '100%', padding: 'calc(var(--ch) * .072)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontSize: 'max(9px, calc(var(--ch) * .034))', letterSpacing: '.16em', textTransform: 'uppercase', color: '#7B8492', whiteSpace: 'nowrap' }}>
                      {m.kicker}
                    </span>
                    <span style={{ flexShrink: 0, width: 9, height: 9, borderRadius: '50%', background: isDone ? '#24A783' : 'rgba(20,24,31,.16)', boxShadow: `0 0 0 4px ${isDone ? 'rgba(36,167,131,.2)' : 'rgba(20,24,31,.05)'}` }} />
                  </div>
                  <div style={{ fontFamily: "'Spectral', serif", fontSize: 'calc(var(--ch) * .25)', lineHeight: .8, fontWeight: 600, letterSpacing: '-.04em', color: '#151A21', marginTop: 'auto' }}>
                    {String(i + 1).padStart(2, '0')}
                  </div>
                  <div className="ms-deck-title" style={{ marginTop: 'calc(var(--ch) * .04)', fontSize: 'max(13px, calc(var(--ch) * .057))', lineHeight: 1.2, fontWeight: 600, letterSpacing: '-.5px', color: '#151A21' }}>
                    {m.title}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Active module summary + CTA */}
      <div className="ms-select-cta" style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', zIndex: 30, width: 'min(620px, 80vw)', textAlign: 'center' }}>
        <div style={{ animation: 'msRise .5s cubic-bezier(.2,.85,.2,1) both' }}>
          <div className="ms-select-kicker" style={{ fontSize: 11.5, letterSpacing: '.18em', textTransform: 'uppercase', color: a.accent, transition: 'color .5s' }}>{a.kicker}</div>
          <h1 className="ms-select-title" style={{ margin: '14px 0 0', fontSize: 'clamp(28px, 3.4vw, 44px)', lineHeight: 1.08, letterSpacing: '-1.6px', fontWeight: 600 }}>{a.title}</h1>
          {a.subtitle && (
            <p className="ms-select-sub" style={{ margin: '10px auto 0', maxWidth: 520, fontSize: 15.5, lineHeight: 1.4, color: '#C7CEDA', fontWeight: 400 }}>{a.subtitle}</p>
          )}
          <p className="ms-select-blurb" style={{ margin: '14px auto 0', maxWidth: 500, fontSize: 14.5, lineHeight: 1.65, color: '#9BA4B2', fontWeight: 300 }}>{a.blurb}</p>
          <div className="ms-select-actions" style={{ marginTop: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
            {/* Модули 2–5 ещё не написаны: кнопка не ведёт на заглушку, а честно
                говорит, что открывать нечего. */}
            <button
              className={a.ready ? 'ms-lift' : undefined}
              onClick={a.ready ? start : undefined}
              disabled={!a.ready}
              style={{
                padding: '15px 28px', borderRadius: 13, border: 'none',
                background: a.ready ? '#1CABE2' : 'rgba(246,244,239,.10)',
                color: a.ready ? '#fff' : '#6E7787',
                fontSize: 14.5, fontWeight: 600,
                cursor: a.ready ? 'pointer' : 'not-allowed',
                boxShadow: a.ready ? '0 14px 34px -12px rgba(28,171,226,.55)' : 'none',
              }}
            >
              {!a.ready ? 'Դեռ հասանելի չէ' : done[active] ? 'Վերանայել մոդուլը' : 'Սկսել մոդուլը'}
            </button>
            {(!a.ready || done[active]) && (
              <span style={{ fontSize: 12.5, color: '#6E7787' }}>
                {!a.ready ? 'Պատրաստվում է' : 'Ավարտված է'}
              </span>
            )}
            {/* D11 — explicit progress reset, so a reviewer can retest the
                gating from a clean state. */}
            <button
              onClick={() => { if (window.confirm('Զրոյացնե՞լ ընթացքը։')) reset(); }}
              style={{ padding: '8px 14px', borderRadius: 10, background: 'transparent', border: '1px solid rgba(246,244,239,.24)', color: '#8891A0', fontSize: 11.5, cursor: 'pointer' }}
            >
              Զրոյացնել ընթացքը
            </button>
          </div>
        </div>
      </div>

      {/* Prev / next */}
      <div className="ms-footer-nav" style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', zIndex: 31, width: 'var(--row-w)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', pointerEvents: 'none' }}>
        <button
          className="ms-card-btn"
          onClick={() => jump(active - 1)}
          disabled={active === 0}
          style={{ pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: 11, padding: '13px 20px 13px 15px', borderRadius: 14, background: 'rgba(246,244,239,.14)', border: '1.5px solid rgba(246,244,239,.42)', backdropFilter: 'blur(10px)', boxShadow: '0 12px 30px -16px rgba(0,0,0,.7)', color: active > 0 ? '#F6F4EF' : '#7A828F', fontSize: 13.5, fontWeight: 500, cursor: active > 0 ? 'pointer' : 'not-allowed', opacity: active > 0 ? 1 : 0.45, transition: 'background .22s ease, transform .22s cubic-bezier(.2,.85,.2,1), opacity .3s ease' }}
        >
          <span style={{ fontSize: 15 }}>←</span>
          <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.25 }}>
            <span style={{ fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', color: '#9BA4B2' }}>Նախորդ</span>
            <span>{active > 0 ? `Մոդուլ ${String(active).padStart(2, '0')}` : 'Ցանկի սկիզբ'}</span>
          </span>
        </button>
        <button
          className="ms-card-btn"
          onClick={() => jump(active + 1)}
          disabled={active === n - 1}
          style={{ pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: 11, padding: '13px 15px 13px 20px', borderRadius: 14, background: 'rgba(246,244,239,.14)', border: '1.5px solid rgba(246,244,239,.42)', backdropFilter: 'blur(10px)', boxShadow: '0 12px 30px -16px rgba(0,0,0,.7)', color: active < n - 1 ? '#F6F4EF' : '#7A828F', fontSize: 13.5, fontWeight: 500, cursor: active < n - 1 ? 'pointer' : 'not-allowed', opacity: active < n - 1 ? 1 : 0.45, transition: 'background .22s ease, transform .22s cubic-bezier(.2,.85,.2,1), opacity .3s ease' }}
        >
          <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', lineHeight: 1.25 }}>
            <span style={{ fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', color: '#9BA4B2' }}>Հաջորդ</span>
            <span>{active < n - 1 ? `Մոդուլ ${String(active + 2).padStart(2, '0')}` : 'Ցանկի վերջ'}</span>
          </span>
          <span style={{ fontSize: 15 }}>→</span>
        </button>
      </div>

      {/* Логотипы и дисклеймер (data/credits.js). Светлая плашка: логотипы
          показываются в своих цветах, на тёмном фоне половина из них не видна,
          а перекрашивать чужие знаки и герб нельзя. */}
      <footer ref={footRef} className="ms-credits">
        <div className="ms-credits-card">
          <ul className="ms-credits-logos">
            {LOGOS.map((l) => (
              <li key={l.alt} style={{ '--k': l.k }}>
                <img src={l.src} alt={l.alt} width={Math.round(l.ratio * 100)} height={100} decoding="async" draggable={false} />
              </li>
            ))}
          </ul>
          <span className="ms-credits-rule" aria-hidden="true" />
          {/* Слова с дефисом («CyberHUB-AM-ի») не разрываются между строками. */}
          <p className="ms-credits-text">
            {DISCLAIMER.split(/(\S+-\S+)/).map((part, i) => (i % 2 ? <span key={i} style={{ whiteSpace: 'nowrap' }}>{part}</span> : part))}
          </p>
        </div>
      </footer>

      {/* Лист перехода. Внутри — копия лица карточки на её месте: при открытии
          она гаснет, пока лист растёт, при возврате проявляется в конце. */}
      {launch && (() => {
        const m = MODULES[launch.i];
        const r = launch.rect;
        return (
          <div
            ref={sheetRef}
            className={`ms-launch is-${launch.dir}`}
            aria-hidden
            style={{ clipPath: launch.dir === 'open' ? clipOf(r) : FULL }}
          >
            <div className="ms-launch-wash" style={{ background: m.wash }} />
            {/* Пятно из правого верхнего угла карточки: то же место и размер,
                что на самой карточке (240px, сдвиг −90/−100). */}
            <span
              ref={glowRef}
              className="ms-launch-glow"
              style={{ left: r.right - CARD_GLOW.right - CARD_GLOW.size, top: r.top + CARD_GLOW.top, background: m.glow }}
            />
            <div className="ms-launch-card" style={{ left: r.left, top: r.top, width: r.width, height: r.height, '--ch': `${r.height}px` }}>
              <span style={{ position: 'relative', fontSize: 'max(9px, calc(var(--ch) * .034))', letterSpacing: '.16em', textTransform: 'uppercase', color: '#7B8492' }}>{m.kicker}</span>
              <span style={{ position: 'relative', fontFamily: "'Spectral', serif", fontSize: 'calc(var(--ch) * .25)', lineHeight: .8, fontWeight: 600, letterSpacing: '-.04em', marginTop: 'auto' }}>
                {String(launch.i + 1).padStart(2, '0')}
              </span>
              <span style={{ position: 'relative', marginTop: 'calc(var(--ch) * .04)', fontSize: 'max(13px, calc(var(--ch) * .057))', lineHeight: 1.2, fontWeight: 600, letterSpacing: '-.5px' }}>{m.title}</span>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
