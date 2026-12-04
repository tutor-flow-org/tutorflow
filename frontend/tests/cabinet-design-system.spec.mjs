import { expect, test } from "@playwright/test"

const demo = process.env.TUTORFLOW_DEMO_URL

test.describe("Issue #192 — общая оболочка и компоненты без backend", () => {
  test.skip(!demo, "Укажите TUTORFLOW_DEMO_URL для демо-сборки")

  for (const width of [360, 390, 768, 1024, 1440]) {
    test(`три оболочки без переполнения на ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      const apiCalls = []
      page.on("request", request => { if (new URL(request.url()).pathname.startsWith("/api/v1")) apiCalls.push(request.url()) })
      await page.goto(demo + "/teacher/ui")
      for (const role of ["Репетитор", "Ученик", "Родитель"]) {
        await page.getByRole("button", { name: role, exact: true }).click()
        await expect(page.getByRole("heading", { name: "Компоненты кабинета", exact: true })).toBeVisible()
        await expect(page.getByRole("main")).toHaveCount(1)
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      }
      expect(apiCalls).toEqual([])
    })
  }

  test("мобильная навигация: Enter, focus trap, Esc и возврат фокуса", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(demo + "/teacher/ui")
    const trigger = page.getByRole("button", { name: "Открыть меню", exact: true })
    await trigger.focus()
    await page.keyboard.press("Enter")
    const menu = page.getByRole("dialog", { name: "Меню", exact: true })
    await expect(menu).toBeVisible()
    await menu.getByRole("link").last().focus()
    await page.keyboard.press("Tab")
    await expect(menu.getByRole("button", { name: "Закрыть меню", exact: true })).toBeFocused()
    await page.keyboard.press("Escape")
    await expect(menu).not.toBeVisible()
    await expect(trigger).toBeFocused()
    await trigger.click()
    await expect(menu).toBeVisible()
    await menu.getByRole("link", { name: "Ученики", exact: true }).click()
    await expect(menu).not.toBeVisible()
    await expect(page).toHaveURL(/\/teacher\/students$/)
  })

  test("форма, состояния, подтверждение и reduced motion", async ({ page }) => {
    await page.goto(demo + "/teacher/ui")
    await page.getByRole("button", { name: "Сохранить в демо", exact: true }).click()
    await expect(page.getByRole("alert")).toContainText("Укажите название")
    await page.getByLabel("Название", { exact: true }).fill("Геометрия")
    const save = page.getByRole("button", { name: "Сохранить в демо", exact: true })
    await save.click()
    await expect(save).toBeDisabled()
    await expect(save).toHaveAttribute("aria-busy", "true")
    await expect(page.getByRole("status")).toContainText("Изменения сохранены в демо")
    await expect(save).toBeEnabled()
    await page.getByRole("button", { name: "Удалить пример", exact: true }).click()
    const dialog = page.getByRole("dialog", { name: "Удалить пример строки?", exact: true })
    await expect(dialog.getByRole("button", { name: "Отмена", exact: true })).toBeFocused()
    await page.keyboard.press("Escape")
    await expect(dialog).not.toBeVisible()
    await expect(page.getByRole("table").getByRole("row")).toHaveCount(3)
    await page.getByRole("button", { name: "Удалить пример", exact: true }).click()
    await dialog.getByRole("button", { name: "Удалить пример", exact: true }).click()
    await expect(page.getByRole("table").getByRole("row")).toHaveCount(2)
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.getByRole("button", { name: "Загрузка", exact: true }).click()
    const spinner = page.getByRole("status").locator("svg")
    expect(await spinner.evaluate(node => getComputedStyle(node).animationName)).toBe("none")
  })
})
