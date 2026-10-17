import type { CheckoutForm } from "@/lib/payments/liqpay";

/**
 * Перехід на сторінку оплати LiqPay: звичайна POST-форма (data + signature), як вимагає LiqPay.
 * Приватного ключа тут немає — підпис уже зроблено на сервері.
 */
export function submitToLiqpay(form: CheckoutForm) {
  // лише справжня сторінка LiqPay або імітація для розробки
  if (form.action !== "https://www.liqpay.ua/api/3/checkout" && form.action !== "/api/dev/liqpay")
    throw new Error("Unexpected payment URL");
  const el = document.createElement("form");
  el.method = "POST";
  el.action = form.action;
  el.acceptCharset = "utf-8";
  el.style.display = "none";
  for (const [name, value] of [
    ["data", form.data],
    ["signature", form.signature],
  ]) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    el.appendChild(input);
  }
  document.body.appendChild(el);
  el.submit();
}
