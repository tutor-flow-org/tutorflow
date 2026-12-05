import { describe, expect, it } from "vitest";
import { availableCabinets, isCabinetActive } from "./navigation";

describe("Issue #192 / BR-071: кабинеты в навигации", () => {
  it("не предлагает недоступные роли", () => {
    expect(
      availableCabinets({
        teacherEnabled: true,
        studentAvailable: false,
        parentAvailable: false,
      }).map((item) => item.id),
    ).toEqual(["teacher"]);
    expect(
      availableCabinets({
        teacherEnabled: false,
        studentAvailable: true,
        parentAvailable: true,
      }).map((item) => item.id),
    ).toEqual(["student", "parent"]);
    expect(
      availableCabinets({ teacherEnabled: false, studentAvailable: false, parentAvailable: false }),
    ).toEqual([]);
  });

  it("определяет вложенную страницу без совпадения чужого префикса", () => {
    expect(isCabinetActive("/student", "/student")).toBe(true);
    expect(isCabinetActive("/student/cards/123", "/student")).toBe(true);
    expect(isCabinetActive("/students-other", "/student")).toBe(false);
    expect(isCabinetActive("/parent", "/student")).toBe(false);
  });
});
