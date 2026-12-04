import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatusPanel } from "./StatusPanel";

describe("Issue #192: состояния кабинета", () => {
  it("объявляет загрузку и не показывает успешный результат", () => {
    const html = renderToStaticMarkup(
      createElement(StatusPanel, { tone: "loading", title: "Загружаем…" }),
    );
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain('role="alert"');
  });
  it("сохраняет сообщение об ошибке и действие повтора", () => {
    const html = renderToStaticMarkup(
      createElement(StatusPanel, {
        tone: "error",
        title: "Ошибка загрузки",
        action: createElement("button", { type: "button" }, "Повторить"),
      }),
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("Ошибка загрузки");
    expect(html).toContain('type="button">Повторить</button>');
    expect(html).not.toContain('aria-busy="true"');
  });
  it("не превращает пустой список в ошибку или объявление успеха", () => {
    const html = renderToStaticMarkup(
      createElement(StatusPanel, { title: "Пока нет учеников", text: "Добавьте первого ученика" }),
    );
    expect(html).toContain("Пока нет учеников");
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain('role="status"');
  });
});
