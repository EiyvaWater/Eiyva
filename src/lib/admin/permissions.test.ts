import { test } from "node:test";
import assert from "node:assert/strict";
import { PERMISSIONS, can, canChangeStatus, homeFor, type Permission, type Role } from "./permissions.ts";

test("адмін має всі права", () => {
  for (const p of Object.keys(PERMISSIONS) as Permission[]) assert.equal(can("ADMIN", p), true, p);
});

test("курʼєру закрито все, крім своїх доставок", () => {
  for (const p of Object.keys(PERMISSIONS) as Permission[]) {
    assert.equal(can("COURIER", p), p === "courier.own", p);
  }
});

test("менеджер не керує співробітниками й налаштуваннями", () => {
  assert.equal(can("MANAGER", "staff.manage"), false);
  assert.equal(can("MANAGER", "settings.update"), false);
  assert.equal(can("MANAGER", "orders.update"), true);
  assert.equal(can("MANAGER", "prices.update"), true);
  assert.equal(can("MANAGER", "content.manage"), true);
  assert.equal(can("MANAGER", "payments.view"), true);
  assert.equal(can("MANAGER", "payments.refund"), false);
  assert.equal(can("MANAGER", "orders.delete"), false);
});

test("переходи статусів", () => {
  assert.equal(canChangeStatus("MANAGER", "NEW", "CONFIRMED"), true);
  assert.equal(canChangeStatus("MANAGER", "DELIVERED", "NEW"), false);
  assert.equal(canChangeStatus("COURIER", "DELIVERING", "DELIVERED"), true);
  assert.equal(canChangeStatus("COURIER", "NEW", "CONFIRMED"), false);
  assert.equal(canChangeStatus("COURIER", "DELIVERING", "CANCELLED"), false);
});

test("домашня сторінка за роллю", () => {
  const roles: Role[] = ["ADMIN", "MANAGER", "COURIER"];
  assert.deepEqual(roles.map(homeFor), ["/admin", "/admin", "/admin/courier"]);
});
