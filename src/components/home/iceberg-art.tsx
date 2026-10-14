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
  // Попереднє завантаження лише потрібного варіанта (браузер обирає за media; AVIF — бо його підтримують
  // усі сучасні браузери; старі просто пропустять preload і візьмуть WebP з <picture>)
  for (const v of [ICEBERG.mobile, ICEBERG.desktop]) {
    preload(v.avifSrcSet.split(" ")[0], {
      as: "image",
      type: "image/avif",
      imageSrcSet: v.avifSrcSet,
      imageSizes: v.sizes,
      media: v.media,
      fetchPriority: "high",
    });
  }

  return (
    <>
      {/* Декоративний растр з прозорістю — звичайний <picture>, next/image тут не потрібен */}
      <picture>
        {[ICEBERG.mobile, ICEBERG.desktop].map((v) => [
          <source
            key={`${v.media}-avif`}
            type="image/avif"
            media={v.media}
            srcSet={v.avifSrcSet}
            sizes={v.sizes}
          />,
          <source
            key={`${v.media}-webp`}
            type="image/webp"
            media={v.media}
            srcSet={v.srcSet}
            sizes={v.sizes}
          />,
        ])}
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
