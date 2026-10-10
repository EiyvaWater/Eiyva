import { notFound } from "next/navigation";

/** Будь-яка невідома адреса показує сторінку 404 з шапкою і підвалом сайту. */
export default function CatchAll() {
  notFound();
}
