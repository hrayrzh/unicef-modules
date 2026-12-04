// Логотипы и дисклеймер внизу экрана выбора модуля (SelectPage › ms-credits).
//
// Логотипы вырезаны из `Logos.svg` заказчика: состав и порядок — как там.
// Izmirlian — без нижней строки «Helping to preserve a nation», так же
// обрезан в исходном файле. Растр UNICEF в файле был 4096×4096 (почти весь
// его мегабайт) — здесь он уменьшен до 288px, этого хватает с запасом.
//
// `ratio` — ширина / высота картинки: из него ставятся атрибуты width/height,
// чтобы ширина ряда была известна до загрузки и текст рядом не перескакивал.
// `k` — высота логотипа относительно общей (--lh в global.css): длинное слово
// Izmirlian ниже, плотный знак MDI чуть ниже, чтобы на глаз все были равны.
import izmirlian from '../assets/partners/izmirlian-foundation.webp';
import coatOfArms from '../assets/partners/armenia-coat-of-arms.svg';
import mdi from '../assets/partners/media-diversity-institute.svg';
import cyberhub from '../assets/partners/cyberhub.svg';
import unicef from '../assets/partners/unicef.webp';

export const LOGOS = [
  { src: izmirlian, alt: 'Izmirlian Foundation', ratio: 446 / 122, k: 0.7 },
  { src: coatOfArms, alt: 'Հայաստանի Հանրապետության զինանշան', ratio: 134 / 129, k: 1.02 },
  { src: mdi, alt: 'Media Diversity Institute', ratio: 178 / 119.1, k: 0.84 },
  { src: cyberhub, alt: 'CyberHUB', ratio: 135.5 / 140.7, k: 1.02 },
  { src: unicef, alt: 'UNICEF', ratio: 1, k: 0.96 },
];

// Дословно, как прислали. Двоеточие в конце предложений заменено армянской
// точкой «։» — так заканчиваются предложения во всех текстах приложения.
export const DISCLAIMER =
  'Մոդուլները ստեղծվել են Իզմիրլյան հիմնադրամի ֆինանսական աջակցությամբ։ ' +
  'Բովանդակության համար պատասխանատվություն են կրում CyberHUB-AM-ի հեղինակները ' +
  'և պարտադիր չէ, որ այն արտահայտի Իզմիրլյան հիմնադրամի տեսակետները։';
