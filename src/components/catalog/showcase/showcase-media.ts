/**
 * Студійні фото товарів для вітрини каталогу (public/images/showcase, прозорий WebP).
 * ar — ширина/висота фото; scale — відносний «зріст» на сцені (1 — підлоговий кулер; помпи нижчі, але не в реальній
 * пропорції, щоб їх було добре видно). Нова версія фото — новий файл (.v2…).
 */
const f = (name: string, ar: number, scale: number, v = 1) => ({
  img: `/images/showcase/${name}-1080.v${v}.webp`,
  imgSm: `/images/showcase/${name}-560.v${v}.webp`,
  ar,
  scale,
});

export const SHOWCASE: Record<string, { img: string; imgSm: string; ar: number; scale: number }> = {
  "EIYVA-19": f("eiyva-19", 0.5363, 0.8, 2),
  // вода в малій тарі (упаковки — та сама пляшка)
  "EIYVA-0.33": f("eiyva-033", 0.4139, 0.42, 4),
  "EIYVA-0.33x12": f("eiyva-033-12", 1.3371, 0.62, 3),
  "EIYVA-1": f("eiyva-1l", 0.4524, 0.55, 4),
  "EIYVA-1x6": f("eiyva-1l-6", 1.1937, 0.72, 3),
  "EIYVA-5": f("eiyva-5l", 0.5046, 0.7, 4),
  "CLOVER-M4": f("clover-m4", 0.6414, 0.62, 2),
  "LILU-MAX-ELIT": f("lilu-maksymum-elit", 0.9525, 0.6, 2),
  "CLOVER-K7": f("clover-k7", 0.8318, 0.58, 2),
  "CLOVER-K7-BLACK": f("clover-k7-chorna", 0.8018, 0.58, 2),
  "CLOVER-K20": f("clover-k20", 0.8821, 0.6, 2),
  "CLOVER-K3": f("clover-k3", 0.4652, 0.76, 2),
  "CLOVER-LB-TWB-5T88": f("clover-lb-twb-5t88", 0.7117, 0.8, 2),
  "CLOVER-LB-TWB-05-5T88": f("clover-lb-twb-0-5-5t88", 0.7097, 0.8, 2),
  "CLOVER-LB-LWB-05-5X88": f("clover-lb-lwb-5x88", 0.3364, 1, 2),
  "CLOVER-LB-LWB-15-5X88": f("clover-lb-lwb-5x88", 0.3364, 1, 2),
  "CLOVER-LB-LWB-15-5X77": f("clover-lb-lwb-5x77", 0.3234, 1),
};
