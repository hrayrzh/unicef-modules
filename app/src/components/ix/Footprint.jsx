import { Fragment, useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import { Frame, markParts, reducedMotion, sentences, useDone } from './shared';

/**
 * `merge` — слово из двух (файл «Նոր ինտերակտիվ տարբերակներ», модуль 5,
 * «Թվային հետք»): «share» и «parenting» с переводами из абзаца съезжаются,
 * «pare» выпадает, получается «sharenting» — и открывается абзац. Слова и
 * переводы — те, что в самом абзаце.
 *
 * Поля: `title`, `a` / `b` — `{word, gloss}`, у `b` ещё `cut` — сколько букв
 * выпадает в начале; `result` — слово абзаца («Շերենթինգ»); `text`.
 */
// Ревью модуля 5: «առանց բութ».
const MERGE_HINT = 'Սեղմեք երկու բառերը միացնելու համար։';

export function Merge({ block: b, done, onDone, R }) {
  const a = b.a || {};
  const c = b.b || {};
  const cut = c.cut || 0;
  const [phase, setPhase] = useState(done ? 2 : 0);
  const timer = useRef(null);
  useDone(phase === 2, onDone);
  useEffect(() => () => clearTimeout(timer.current), []);

  const join = () => {
    if (phase) return;
    if (reducedMotion()) { setPhase(2); return; }
    setPhase(1);
    timer.current = setTimeout(() => setPhase(2), 950);
  };

  return (
    <Frame icon={<Icon name="merge" />} title={b.title} hint={phase === 2 ? null : MERGE_HINT} done={phase === 2}>
      <div className={`ix-merge is-p${phase}`}>
        <div className="ix-merge-stage">
          <div className="ix-merge-row" lang="en">
            <span className="ix-merge-w is-a">{a.word}</span>
            <span className="ix-merge-plus" aria-hidden>+</span>
            <span className="ix-merge-w is-b">
              <span className="ix-merge-cut">{(c.word || '').slice(0, cut)}</span>
              {(c.word || '').slice(cut)}
            </span>
          </div>
          <div className="ix-merge-gloss">
            {phase < 2 ? (
              <>
                <span>{a.gloss}</span>
                <span>{c.gloss}</span>
              </>
            ) : (
              <span className="ix-merge-res">{b.result}</span>
            )}
          </div>
          {phase === 0 && (
            <button type="button" className="ix-round is-primary is-lg ix-merge-btn" onClick={join} aria-label={MERGE_HINT}>
              <Icon name="merge" size={20} />
            </button>
          )}
        </div>
        {phase === 2 && <p className="ix-text ix-merge-text">{R(b.text)}</p>}
      </div>
    </Frame>
  );
}

/**
 * `maturity` — три шага перед публикацией («Երեխայի վերաբերյալ
 * բովանդակություն հրապարակելուց առաջ…», модуль 5, «Թվային հետք»).
 *
 * ⚠ До 28.11 здесь был ползунок возраста: фигура росла от малыша к
 * подростку, и предложения открывались по ходу. Заказчица: с ползунком
 * абзац читается так, будто советоваться перед публикацией надо с малышом —
 * «ընչը աբսուրդ է… Գուցե ուրիշ անիմացիա անենք՞». Возраст из сцены убран.
 *
 * Теперь: пост ждёт публикации, под сценой три шага — по одному на
 * предложение абзаца. Шаг 1 — взрослый и ребёнок обмениваются репликами;
 * шаг 2 — голос ребёнка набирает вес (столбики); шаг 3 — над постом
 * загорается сердце («լավագույն շահը»). Когда пройдены все три, кнопка
 * публикации получает галочку. Нажимать можно в любом порядке.
 * Имя блока `maturity` оставлено, чтобы не терять сохранённый прогресс.
 *
 * Поля: `text` — абзац из трёх предложений, дословно.
 */
// Тот же оборот, что у `pipeline` («Սեղմեք յուրաքանչյուր գործողության վրա։»).
const MAT_HINT = 'Սեղմեք յուրաքանչյուր քայլի վրա։';
const MAT_ICONS = ['msg', 'grow', 'heart'];

export function Maturity({ block: b, done, onDone, R }) {
  const ss = sentences(b.text);
  const N = ss.length;
  const [on, setOn] = useState(() => (done ? ss.map((_, i) => i) : []));
  const all = on.length >= N;
  useDone(all, onDone);
  const has = (i) => on.includes(i);
  const tap = (i) => setOn((prev) => (prev.includes(i) ? prev : [...prev, i]));

  return (
    <Frame icon={<Icon name="post" />} hint={MAT_HINT} progress={`${on.length} / ${N}`} done={all}>
      <div className={`ix-pre${all ? ' is-all' : ''}`}>
        <svg viewBox="0 0 420 176" className="ix-pre-svg" aria-hidden>
          <path className="ix-pre-ground" d="M24 164h372" />
          {/* взрослый и ребёнок */}
          <g className="ix-pre-who">
            <circle cx="62" cy="62" r="15" className="ix-pre-fill" />
            <path d="M38 164v-54a24 24 0 0148 0v54z" className="ix-pre-fill" />
            <circle cx="62" cy="62" r="15" className="ix-pre-line" />
            <path d="M38 164v-54a24 24 0 0148 0v54" className="ix-pre-line" />
            <circle cx="128" cy="96" r="12" className="ix-pre-fill is-kid" />
            <path d="M110 164v-34a18 18 0 0136 0v34z" className="ix-pre-fill is-kid" />
            <circle cx="128" cy="96" r="12" className="ix-pre-line" />
            <path d="M110 164v-34a18 18 0 0136 0v34" className="ix-pre-line" />
          </g>
          {/* шаг 1 — реплики */}
          <g className={`ix-pre-talk${has(0) ? ' is-on' : ''}`}>
            <path d="M72 14h40a9 9 0 019 9v12a9 9 0 01-9 9H92l-12 10 3-10h-11a9 9 0 01-9-9V23a9 9 0 019-9z" className="ix-pre-bubble" />
            <path d="M74 25h36M74 34h22" className="ix-pre-bl" />
            <path d="M150 50h36a9 9 0 019 9v10a9 9 0 01-9 9h-18l-14 9 5-9h-9a9 9 0 01-9-9V59a9 9 0 019-9z" className="ix-pre-bubble is-kid" />
            <path d="M152 61h32M152 69h18" className="ix-pre-bl" />
          </g>
          {/* шаг 2 — голос ребёнка набирает вес */}
          <g className={`ix-pre-bars${has(1) ? ' is-on' : ''}`}>
            {[0, 1, 2].map((i) => (
              <rect key={i} x={158 + i * 14} y={150 - i * 14} width="9" height={14 + i * 14} rx="3" style={{ '--i': i }} className="ix-pre-bar" />
            ))}
          </g>
          {/* пост, ждущий публикации */}
          <g className="ix-pre-post">
            <rect x="236" y="34" width="112" height="130" rx="12" className="ix-pre-paper" />
            <rect x="248" y="46" width="88" height="62" rx="7" className="ix-pre-photo" />
            <circle cx="320" cy="62" r="6" className="ix-pre-sun" />
            <path d="M254 102l24-30 18 20 10-11 24 21" className="ix-pre-hill" />
            <rect x="248" y="122" width="88" height="28" rx="14" className="ix-pre-pub" />
            <path d="M284 136l6 6 11-12" className="ix-pre-tick" />
          </g>
          {/* шаг 3 — лучший интерес ребёнка */}
          <g className={`ix-pre-heart${has(2) ? ' is-on' : ''}`}>
            <circle cx="384" cy="40" r="22" className="ix-pre-halo" />
            <path d="M384 52c-13-9-17-15-17-21a9 9 0 0117-4 9 9 0 0117 4c0 6-4 12-17 21z" className="ix-pre-hr" />
          </g>
        </svg>
        <div className="ix-pre-steps">
          {ss.map((s, i) => (
            <button
              key={i}
              type="button"
              className={`ix-pre-btn${has(i) ? ' is-on' : ''}`}
              onClick={() => tap(i)}
              aria-pressed={has(i)}
              aria-label={s}
            >
              <span className="ix-pre-n">{i + 1}</span>
              <Icon name={has(i) ? 'check' : MAT_ICONS[i % MAT_ICONS.length]} size={18} />
            </button>
          ))}
        </div>
        <p className="ix-text ix-pre-text" aria-live="polite">
          {ss.map((s, i) => (has(i) ? (
            <Fragment key={i}>
              <span className="ix-grow-s">{R(s)}</span>{' '}
            </Fragment>
          ) : null))}
        </p>
      </div>
    </Frame>
  );
}

/**
 * `copies` — что бывает с опубликованным (тот же файл, «…կարող է
 * պահպանվել, կրկնօրինակվել կամ հասանելի դառնալ ավելի լայն լսարանի համար»):
 * кнопка «поделиться» трижды — фото уходит в облако (сохранилось), из него
 * разлетаются копии (скопировалось), вокруг появляются люди (стало доступно
 * широкой аудитории). Каждое нажатие подсвечивает в абзаце своё слово.
 *
 * Поля: `text`, `marks[3]` — дословные слова абзаца по порядку.
 */
const COPY_HINT = 'Սեղմեք կոճակին՝ տեսնելու, թե ինչ է լինում հրապարակված բովանդակության հետ։';
const SHARE = 'Կիսվել';
const CX = 300;
const CY = 138;
const COPIES = [[-178, -52], [178, -52], [-206, 34], [206, 34], [-112, 70], [112, 70]];
const PEOPLE = [
  [40, 40], [86, 22], [520, 22], [566, 40], [24, 120], [584, 120], [44, 214], [560, 214],
  [150, 228], [452, 228], [236, 230], [366, 230], [176, 20], [426, 20], [300, 230], [16, 76], [590, 172],
];

function Photo({ w = 60, h = 46 }) {
  return (
    <>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="6" className="ix-cp-card" />
      <circle cx={w / 2 - 14} cy={-h / 2 + 12} r="5" className="ix-cp-sun" />
      <path d={`M${-w / 2 + 5} ${h / 2 - 5}l${w * 0.3} ${-h * 0.42}l${w * 0.22} ${h * 0.26}l${w * 0.12} ${-h * 0.14}l${w * 0.26} ${h * 0.3}`} className="ix-cp-hill" />
    </>
  );
}

export function Copies({ block: b, done, onDone, R }) {
  const marks = b.marks || [];
  const total = marks.length || 3;
  const [n, setN] = useState(done ? total : 0);
  const complete = n >= total;
  useDone(complete, onDone);
  const parts = markParts(b.text, marks);

  return (
    <Frame icon={<Icon name="copy" />} hint={COPY_HINT} progress={`${n} / ${total}`} done={complete}>
      <div className={`ix-cp is-s${n}`}>
        <div className="ix-cp-stage">
          <svg viewBox="0 0 600 250" className="ix-cp-svg" aria-hidden>
            <g className="ix-cp-cloud">
              <path d="M262 74a22 22 0 01-2-44 30 30 0 0157-8 24 24 0 0137 22 20 20 0 01-6 30z" />
              <g transform="translate(305 52)"><Photo w={30} h={22} /></g>
              <path d="M300 112V86" className="ix-cp-up" />
              <path d="M292 94l8-9 8 9" className="ix-cp-up" />
            </g>
            {COPIES.map(([dx, dy], k) => (
              <g key={k} transform={`translate(${CX} ${CY})`}>
                <g className="ix-cp-copy" style={{ '--x': `${dx}px`, '--y': `${dy}px`, '--k': k }}>
                  <Photo w={48} h={36} />
                </g>
              </g>
            ))}
            {PEOPLE.map(([x, y], k) => (
              <g key={k} transform={`translate(${x} ${y})`}>
                <g className="ix-cp-man" style={{ '--k': k }}>
                  <circle cx="0" cy="-7" r="5.5" />
                  <path d="M-9 9a9 9 0 0118 0z" />
                </g>
              </g>
            ))}
            <g transform={`translate(${CX} ${CY})`} className="ix-cp-photo">
              <Photo />
            </g>
          </svg>
          {!complete && (
            <button type="button" className="ix-round is-primary is-lg ix-cp-btn" onClick={() => setN((x) => Math.min(total, x + 1))} aria-label={SHARE} title={SHARE}>
              <Icon name="share" size={20} />
            </button>
          )}
        </div>
        <p className="ix-text ix-cp-text">
          {parts.map((p, k) => (p.i == null ? (
            <Fragment key={k}>{R(p.t)}</Fragment>
          ) : (
            <mark key={k} className={`ix-ice-mark is-top${p.i < n ? ' is-on' : ''}`}>{p.t}</mark>
          )))}
        </p>
      </div>
    </Frame>
  );
}
