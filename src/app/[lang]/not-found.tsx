import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { ButtonLink } from "@/components/ui/button";

export default async function NotFound() {
  const { locale, t } = await getDictionary();

  return (
    <section className="container-page flex min-h-[60svh] flex-col justify-center py-24">
      <title>{t.meta.notFoundTitle}</title>
      <h1 className="text-h1">{t.notFound.title}</h1>
      <p className="mt-4 max-w-[44ch] text-lead text-fg-muted">{t.notFound.text}</p>
      <ButtonLink href={localizePath(locale, routes.home)} className="mt-8 w-fit">
        {t.notFound.back}
      </ButtonLink>
    </section>
  );
}
