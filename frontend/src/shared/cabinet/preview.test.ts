import { expect, it } from "vitest";
import { CABINET_UI_PREVIEW_PATH, isCabinetUiPreview } from "./preview";

it("Issue #192: просмотр компонентов доступен только в явно включённом деморежиме", () => {
  expect(isCabinetUiPreview(CABINET_UI_PREVIEW_PATH, true)).toBe(true);
  expect(isCabinetUiPreview(CABINET_UI_PREVIEW_PATH, false)).toBe(false);
  expect(isCabinetUiPreview("/teacher/ui/other", true)).toBe(false);
});
