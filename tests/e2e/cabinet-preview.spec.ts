import { expect, test } from "@playwright/test";

const origin = "http://127.0.0.1:4175";

// Проверка интерфейса на HTTP-фикстурах; права и бизнес-правила проверяет настоящий backend.
test("локальный просмотр сохраняет профиль и карточку через рабочий API-клиент @BR-002 @BR-003", async ({
  page,
}) => {
  await page.goto(`${origin}/teacher/settings`);
  await page.getByRole("button", { name: "Настроить профиль", exact: true }).click();
  await page.getByLabel("Отображаемое имя").fill("Имя в просмотре");
  await page.getByRole("button", { name: "Сохранить профиль", exact: true }).click();
  await expect(page.getByText("Профиль сохранён.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Имя в просмотре", exact: true })).toBeVisible();
  await page.goto(`${origin}/teacher/students`);
  await page.getByRole("button", { name: "Добавить ученика", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Добавить ученика", exact: true });
  await dialog.getByRole("textbox").fill("Новый ученик в просмотре");
  await dialog.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Новый ученик в просмотре", exact: true }),
  ).toBeVisible();
  await page.goto(`${origin}/teacher/students`);
  await expect(page.getByText("Новый ученик в просмотре", { exact: true }).first()).toBeVisible();
});

test("три рабочих кабинета доступны на узком экране; ошибка восстанавливается повтором @BR-003", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [path, title] of [
    ["/teacher/settings", "Настройки профиля"],
    ["/student", "Кабинет ученика"],
    ["/parent", "Кабинет родителя"],
  ]) {
    await page.goto(origin + path);
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  await page.getByText("Просмотр · тестовые данные", { exact: true }).click();
  await page.getByLabel("Состояние", { exact: true }).selectOption("error");
  await page.getByRole("button", { name: "Применить и сбросить данные" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await page.getByText("Просмотр · тестовые данные", { exact: true }).click();
  await page.getByRole("button", { name: "Восстановить API для повтора загрузки" }).click();
  await expect(
    page.getByRole("button", { name: "Восстановить API для повтора загрузки" }),
  ).toHaveCount(0);
  await page.getByText("Просмотр · тестовые данные", { exact: true }).click();
  await page.getByRole("button", { name: "Повторить", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByText("Александр Иванов", { exact: true }).first()).toBeVisible();
});
