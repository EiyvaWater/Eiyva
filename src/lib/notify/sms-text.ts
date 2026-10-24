/** Текст SMS з кодом входу. Кирилиця — до 70 символів, щоб це було одне SMS (і одна оплата). */
export function loginSmsText(code: string): string {
  return `Eiyva: код для входу ${code}. Нікому його не повідомляйте.`;
}
