import { chromium } from "playwright";
import sharp from "sharp";
import assert from "node:assert/strict";
const browser = await chromium.launch(
  process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : { channel: "chrome" },
);
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  const button = (name, exact = true) =>
    page.getByRole("button", { name, exact }).first().click();
  const heading = (name) => page.getByRole("heading", { name }).waitFor();
  const title = (value) =>
    page.getByRole("textbox", { name: "Название" }).fill(value);
  const checkWidth = async () =>
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  await page.goto(process.env.APP_URL || "http://127.0.0.1:8765");
  await button("Создать образ");
  await button("Стритвир", false);
  await button("Дальше", false);
  await button("Попробовать демо-гардероб");
  await page.getByText("Демо-гардероб добавлен").waitFor();
  await button("Выбрать вещь");
  await button("Белая футболка");
  await button("На учёбу");
  await button("Подобрать образ");
  await heading("Готовые образы");
  await button("Сохранить");
  await page.getByText("Образ сохранён").waitFor();
  await checkWidth();
  await page.locator("#mobile-nav").getByText("Гардероб").click();
  await button("Добавить");
  await page.locator("[name=gallery]").setInputFiles({
    name: "test.png",
    mimeType: "image/png",
    buffer: await sharp({
      create: { width: 80, height: 80, channels: 3, background: "pink" },
    })
      .png()
      .toBuffer(),
  });
  await title("Тестовая вещь");
  await button("Добавить в гардероб");
  await button("Тестовая вещь");
  await title("Розовый свитер");
  await button("Сохранить");
  await page.getByText("Розовый свитер").waitFor();
  await button("Собрать образ из моих вещей", false);
  await button("Белая футболка");
  await button("Широкие джинсы");
  await button("Сохранить образ");
  await title("Мой тестовый лук");
  await button("Сохранить");
  await heading("Мой тестовый лук");
  await page.reload();
  await heading("Мой тестовый лук");
  await checkWidth();
  await page.setViewportSize({ width: 1280, height: 900 });
  await button("Вещи");
  await button("Верх");
  await page.getByText("Розовый свитер").waitFor();
  await checkWidth();
  await page.locator("#desktop-nav").getByText("Профиль").click();
  await page.getByLabel("Твоё имя").fill("Николай");
  await button("Сохранить имя");
  await heading("Николай");
  await page.reload();
  await heading("Николай");
  assert.deepEqual(errors, []);
  console.log("Mobile and desktop smoke checks passed");
} finally {
  await browser.close();
}
