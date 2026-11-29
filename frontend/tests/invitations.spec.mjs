import { expect, test } from "@playwright/test"
import { readFile, readdir, stat } from "node:fs/promises"
import { join } from "node:path"
import { randomUUID } from "node:crypto"

// Сценарий на стеке ./scripts/dev.sh check: интерфейс на React, API students и lessons.
const password = "тестовая фраза для входа 2026"
// Зона браузера из списка городов формы — профиль получит тот же пояс, что и даты в тесте.
const timezoneId = "Europe/Moscow"

async function confirmationCode(contact, type) {
  const inbox = process.env.TUTORFLOW_TEST_INBOX
  if (type === "email") {
    const mailpit = process.env.TUTORFLOW_TEST_MAILPIT
    let code
    await expect.poll(async () => {
      const result = await fetch(mailpit + "/api/v1/messages")
      if (!result.ok) return undefined
      const listing = await result.json()
      const message = listing.messages.find(item => item.To.some(to => to.Address === contact))
      if (!message) return undefined
      const detail = await fetch(mailpit + "/api/v1/message/" + message.ID)
      if (!detail.ok) return undefined
      code = (await detail.json()).Text.match(/\b[0-9]{8}\b/)?.[0]
      return code
    }, { timeout: 8000 }).toMatch(/^\d{8}$/)
    return code
  }
  let code
  await expect.poll(async () => {
    const files = await Promise.all((await readdir(inbox)).map(async file => {
      const path = join(inbox, file)
      const [address, value] = (await readFile(path, "utf8")).trim().split("\n")
      return { address, value, time: (await stat(path)).mtimeMs }
    }))
    code = files.filter(file => file.address === `phone: ${contact}`)
      .sort((left, right) => right.time - left.time)[0]?.value
    return code
  }, { timeout: 8000 }).toMatch(/^\d{8}$/)
  return code
}

/** Форма регистрации — на главной (#signup) и на странице приглашения. */
async function register(scope, contact, type, name) {
  const label = type === "email" ? "Почта" : "Телефон"
  await scope.getByRole("button", { name: label, exact: true }).click()
  await scope.getByLabel(label, { exact: true }).fill(contact)
  await scope.getByRole("checkbox").check()
  await scope.getByRole("button", { name: "Получить код" }).click()
  // Полный код в первое поле — как автозаполнение из письма или SMS.
  await scope.getByLabel("Цифра 1").fill(await confirmationCode(contact, type))
  await scope.getByLabel("Как к вам обращаться").fill(name)
  await scope.getByLabel("Пароль", { exact: true }).fill(password)
  await scope.getByRole("button", { name: "Создать аккаунт" }).click()
}

async function registerTeacher(page, contact, name) {
  await page.goto("/")
  await register(page.locator("#signup"), contact, "email", name)
  await page.getByRole("button", { name: "Перейти в кабинет" }).click()
  const enable = page.getByRole("button", { name: "Включить кабинет", exact: true })
  await expect(enable.or(page.getByRole("heading", { name: "Сегодня в работе", level: 1 }))).toBeVisible()
  if (await enable.isVisible()) await enable.click()
  await expect(page).toHaveURL(/\/teacher$/)
  await expect(page.getByRole("heading", { name: "Сегодня в работе", level: 1 })).toBeVisible()
}

async function createCard(teacher, name) {
  await teacher.goto("/teacher/students")
  await teacher.getByRole("button", { name: "Добавить ученика", exact: true }).first().click()
  const dialog = teacher.getByRole("dialog")
  await dialog.getByLabel("Имя", { exact: true }).fill(name)
  const response = teacher.waitForResponse(r => new URL(r.url()).pathname === "/api/v1/students/cards" && r.request().method() === "POST")
  await dialog.getByRole("button", { name: "Сохранить" }).click()
  const created = await response
  expect(created.status()).toBe(201)
  const card = await created.json()
  await expect(teacher.getByRole("dialog").getByRole("heading", { name, exact: true })).toBeVisible()
  return card.id
}

async function invitation(teacher, role, cardId) {
  const sheet = teacher.getByRole("dialog")
  const path = role === "student" ? "invitation" : "adult-invitations"
  const response = teacher.waitForResponse(r => new URL(r.url()).pathname === "/api/v1/students/cards/" + cardId + "/" + path && r.request().method() === "POST")
  await sheet.getByRole("button", { name: role === "student" ? "Пригласить ученика" : "Пригласить родителя", exact: true }).click()
  expect((await response).status()).toBe(201)
  const link = sheet.getByLabel(role === "student" ? "Ссылка для приглашения" : "Ссылка для родителя")
  await expect(link).toHaveValue(role === "student" ? /\/invite#token=/ : /\/parent-invite#token=/)
  return link.inputValue()
}

const email = () => `browser-${randomUUID()}@example.org`

test("API E2E: карточка, приглашения, собственные кабинеты и отзыв доступа", async ({ browser }) => {
  test.skip(!process.env.TUTORFLOW_TEST_WEB_URL || !process.env.TUTORFLOW_TEST_MAILPIT, "Нужен настоящий TutorFlow и Mailpit")
  const baseURL = process.env.TUTORFLOW_TEST_WEB_URL
  const teacherContext = await browser.newContext({ baseURL, timezoneId })
  const learnerContext = await browser.newContext({ baseURL, timezoneId, viewport: { width: 390, height: 844 }, isMobile: true })
  const parentContext = await browser.newContext({ baseURL, timezoneId })
  try {
    const teacher = await teacherContext.newPage()
    await registerTeacher(teacher, email(), "Анна Репетитор")
    const cardId = await createCard(teacher, "Илья Ученик")
    const learnerUrl = await invitation(teacher, "student", cardId)
    const learner = await learnerContext.newPage()
    await learner.goto(learnerUrl)
    await expect(learner.getByRole("heading", { name: "Приглашение для ученика" })).toBeVisible()
    await register(learner, email(), "email", "Илья Ученик")
    await expect(learner).toHaveURL(/\/student$/)
    await expect(learner.getByRole("link", { name: /Анна Репетитор/ })).toBeVisible()
    expect(await learner.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const ownTeachers = await learner.request.get("/api/v1/me/teachers")
    expect(ownTeachers.ok()).toBeTruthy()
    expect((await ownTeachers.json()).items).toEqual(expect.arrayContaining([expect.objectContaining({ card_id: cardId })]))
    await teacher.reload()
    const parentUrl = await invitation(teacher, "parent", cardId)
    const parent = await parentContext.newPage()
    await parent.goto(parentUrl)
    await expect(parent.getByRole("heading", { name: "Приглашение для родителя" })).toBeVisible()
    await register(parent, email(), "email", "Ольга Родитель")
    await expect(parent).toHaveURL(/\/parent$/)
    await expect(parent.getByRole("link", { name: /Илья Ученик/ })).toBeVisible()
    const ownStudents = await parent.request.get("/api/v1/me/students")
    expect(ownStudents.ok()).toBeTruthy()
    expect((await ownStudents.json()).items).toEqual(expect.arrayContaining([expect.objectContaining({ card_id: cardId })]))
    await parent.getByRole("link", { name: /Илья Ученик/ }).click()
    const detailUrl = parent.url()
    await teacher.reload()
    await expect(teacher.getByText("Ольга Родитель", { exact: true })).toBeVisible()
    await teacher.getByRole("button", { name: "Отозвать доступ", exact: true }).click()
    await expect(teacher.getByText("Доступ отозван", { exact: true }).first()).toBeVisible()
    await parent.goto(detailUrl)
    await expect(parent.getByRole("alert")).toBeVisible()
    await expect(parent.getByRole("heading", { name: "Илья Ученик", exact: true })).toHaveCount(0)
    await teacher.getByRole("dialog").getByRole("button", { name: "В архив", exact: true }).click()
    await expect(teacher.getByRole("button", { name: "Вернуть из архива" })).toBeVisible()
    await teacher.getByRole("button", { name: "Вернуть из архива" }).click()
    await expect(teacher.getByRole("button", { name: "В архив", exact: true })).toBeVisible()
  } finally {
    await Promise.all([teacherContext, learnerContext, parentContext].map(context => context.close()))
  }
})

// WEB-INTEGRATION-2: изображения вне /assets не должны подменяться HTML страницы.
test("публичные ресурсы лендинга и маршруты SPA доступны в рабочей сборке", async ({ request }) => {
  test.skip(!process.env.TUTORFLOW_TEST_WEB_URL, "Нужен URL рабочей сборки")
  for (const path of ["/favicon.svg", "/landing/assets/brand/tyutor-logo.svg"]) {
    const resource = await request.get(path)
    expect(resource.ok()).toBeTruthy()
    expect(resource.headers()["content-type"]).toContain("image/svg+xml")
    expect(await resource.text()).toContain("<svg")
  }
  const image = await request.get("/og-image.png")
  expect(image.ok()).toBeTruthy()
  expect(image.headers()["content-type"]).toContain("image/png")
  const page = await request.get("/teacher/students")
  expect(page.ok()).toBeTruthy()
  expect(page.headers()["content-type"]).toContain("text/html")
  expect(await page.text()).toContain('id="root"')
})
