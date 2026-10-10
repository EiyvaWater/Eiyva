import { preload } from "react-dom";
import { cn } from "@/lib/cn";
import { ICEBERG } from "./iceberg-assets";
import { IcebergMotion } from "./iceberg-motion";

/**
 * Айсберг першого екрана — зображення власника (scripts/art/source/iceberg.png + iceberg-anim.gif).
 * Спершу одразу показується статична картинка (швидкий перший екран), потім поверх неї
 * плавно з'являється анімація — легке мерехтіння світла в льоду (IcebergMotion).
 * Небо й воду будь-якої теми малює CSS (.scene) і WaterFx, тож картинка одна для обох тем.
 */
export function IcebergArt() {
  // Попереднє завантаження лише потрібного варіанта (браузер обирає за media)
  for (const v of [ICEBERG.mobile, ICEBERG.desktop]) {
    preload(v.srcSet.split(" ")[0], {
      as: "image",
      imageSrcSet: v.srcSet,
      imageSizes: v.sizes,
      media: v.media,
      fetchPriority: "high",
    });
  }

  return (
    <>
      {/* Декоративний растр з прозорістю — звичайний <picture>, next/image тут не потрібен */}
      <picture>
        <source media={ICEBERG.mobile.media} srcSet={ICEBERG.mobile.srcSet} sizes={ICEBERG.mobile.sizes} />
        <source media={ICEBERG.desktop.media} srcSet={ICEBERG.desktop.srcSet} sizes={ICEBERG.desktop.sizes} />
        <img
          src={ICEBERG.src}
          width={ICEBERG.width}
          height={ICEBERG.height}
          alt=""
          aria-hidden="true"
          decoding="async"
          fetchPriority="high"
          draggable={false}
          className={cn("scene-art pointer-events-none absolute -z-10 select-none")}
        />
      </picture>
      <IcebergMotion />
    </>
  );
}
