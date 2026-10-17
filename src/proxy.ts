import { NextResponse, type NextRequest } from "next/server";

/**
 * Мовна маршрутизація:
 *  - "/katalog"     → внутрішньо /uk/katalog (українська, адреса без префікса);
 *  - "/ru/katalog"  → російська, як є;
 *  - "/uk/katalog"  → постійний редирект на "/katalog", щоб не було дублів для пошуковиків.
 * Автоматичного редиректу за мовою браузера немає (заважає індексації).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/uk" || pathname.startsWith("/uk/")) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.redirect(url, 308);
  }

  // Адмінка — окремий розділ лише українською, без мовного префікса
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return NextResponse.next();
  }

  if (pathname === "/ru" || pathname.startsWith("/ru/")) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = pathname === "/" ? "/uk" : `/uk${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Не чіпаємо API, службові файли Next.js і статичні файли з розширенням.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
