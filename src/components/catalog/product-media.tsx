import Image from "next/image";
import type { ProductArtKind } from "@/lib/catalog";
import { productPhoto } from "@/lib/catalog/photos";
import { cn } from "@/lib/cn";
import { ProductArt } from "./product-art";
import { COVERS, ProductCover } from "./product-covers";
import "./product-stage.css";

/**
 * Головне зображення на сторінці товару: фото, якщо є (уже на «сцені» в кольорах сайту), інакше — ілюстрація.
 * Фото займає всю площу блоку; ілюстрація — з відступами на градієнті.
 */
export function ProductMedia({
  sku,
  art,
  label,
  priority = false,
  className,
}: {
  sku: string;
  art: ProductArtKind;
  label: string;
  priority?: boolean;
  className?: string;
}) {
  const photo = productPhoto(sku);
  if (photo)
    return (
      // Єдина «студія» для всіх фото без фону: товар стоїть на спільній «підлозі» (низ блоку), однакові поля,
      // мʼяка тінь під ним і ледь помітна тінь від самого товару — фото різного походження виглядають як одна серія.
      <div className={cn("product-photo relative overflow-hidden rounded-block", className)}>
        <span aria-hidden className="product-photo-floor" />
        <div className="absolute inset-x-[12%] top-[8%] bottom-[11%]">
          <Image
            src={photo.src}
            alt={label}
            width={photo.width}
            height={photo.height}
            unoptimized
            priority={priority}
            sizes="(min-width: 768px) 50vw, 100vw"
            className="product-photo-item h-full w-full object-contain object-bottom"
          />
        </div>
      </div>
    );
  // обкладинка з каталогу (вода в малій тарі тощо) — те саме фото, що й у картці товару
  if (COVERS[sku])
    return (
      <div className={cn("relative aspect-square overflow-hidden rounded-block bg-surface-2", className)}>
        <ProductCover sku={sku} label={label} />
      </div>
    );
  return (
    <div className={cn("relative rounded-block bg-gradient-to-b from-surface to-surface-2", className)}>
      {/* Ілюстрація — в абсолютному шарі з відступами: висота блоку береться лише з aspect-square.
          (h-full w-auto у flex-блоці з aspect-ratio в Safari схлопувало ілюстрацію в нуль.) */}
      <div className="absolute inset-8 md:inset-10">
        <ProductArt kind={art} label={label} className="h-full w-full" />
      </div>
    </div>
  );
}
