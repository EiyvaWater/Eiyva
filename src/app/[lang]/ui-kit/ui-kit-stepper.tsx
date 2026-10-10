"use client";

import { useState } from "react";
import { QuantityStepper } from "@/components/ui/quantity-stepper";

export function UiKitStepper() {
  const [value, setValue] = useState(2);
  return (
    <QuantityStepper
      value={value}
      onChange={setValue}
      label="Кількість бутлів"
      decreaseLabel="Менше"
      increaseLabel="Більше"
    />
  );
}
