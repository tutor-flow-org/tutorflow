import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "./Button";

describe("Issue #192: доступность состояний кнопки", () => {
  it("блокирует повторное действие во время загрузки и сохраняет название", () => {
    const html = renderToStaticMarkup(
      createElement(Button, { loading: true, type: "submit" }, "Сохранить"),
    );
    expect(html).toContain('disabled=""');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('type="submit"');
    expect(html).toContain("Сохранить");
  });
  it("сохраняет независимую блокировку и позволяет обычное действие", () => {
    expect(renderToStaticMarkup(createElement(Button, { disabled: true }, "Недоступно"))).toContain(
      'disabled=""',
    );
    const html = renderToStaticMarkup(createElement(Button, { type: "button" }, "Открыть"));
    expect(html).not.toContain('disabled=""');
    expect(html).not.toContain('aria-busy="true"');
  });
});
