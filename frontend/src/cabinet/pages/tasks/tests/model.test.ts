import { describe, expect, it } from "vitest";
import {
  blankQuestion,
  changeAnswerType,
  fromTest,
  moveQuestion,
  questionReady,
  questionSpec,
  removeOption,
  toInput,
  toggleCorrect,
} from "./model";
import type { InteractiveTest } from "../../../api/interactiveTests";

describe("UC-012: модель конструктора", () => {
  it("четыре типа и готовность по правилам сервера", () => {
    const free = { ...blankQuestion(), text: "Условие" };
    expect(questionReady(blankQuestion())).toBe(false);
    expect(questionReady(free)).toBe(true);
    expect(questionReady(changeAnswerType(free, "short"))).toBe(true);
    const single = { ...changeAnswerType(free, "single"), options: ["А", "Б"] };
    expect(questionReady(single)).toBe(false);
    expect(questionReady(toggleCorrect(single, 1))).toBe(true);
    expect(questionReady({ ...single, correct_indices: [0, 1] })).toBe(false);
    const multiple = { ...changeAnswerType(single, "multiple"), correct_indices: [0, 1] };
    expect(questionReady(multiple)).toBe(true);
    expect(questionReady({ ...multiple, options: ["А", " А "] })).toBe(false);
    expect(changeAnswerType(multiple, "free")).toMatchObject({ options: [], correct_indices: [] });
  });
  it("удаление варианта сдвигает индексы правильных ответов", () => {
    const spec = {
      ...blankQuestion(),
      answer_type: "multiple" as const,
      options: ["А", "Б", "В"],
      correct_indices: [0, 2],
    };
    expect(removeOption(spec, 0)).toMatchObject({ options: ["Б", "В"], correct_indices: [1] });
    expect(changeAnswerType(spec, "single").correct_indices).toEqual([0]);
  });
  it("редактирование снимка сохраняет ID и вложения, копия независима", () => {
    const spec = { ...blankQuestion(), text: "Вопрос", file_ids: ["f"], points: 5 };
    const test: InteractiveTest = {
      id: "t",
      title: "Тест",
      items: [{ ...spec, id: "i", ready: true }],
      shuffle: true,
      time_limit_seconds: 30,
      ready: true,
    };
    const draft = fromTest(test);
    const copy = questionSpec(spec);
    copy.file_ids.push("other");
    expect(spec.file_ids).toEqual(["f"]);
    draft.items.push({ key: "new", spec: copy });
    draft.items = moveQuestion(draft.items, 1, -1);
    expect(toInput(draft)).toEqual({
      title: "Тест",
      items: [{ question: copy }, { item_id: "i", question: spec }],
      time_limit_seconds: 30,
      shuffle: true,
    });
    expect(test.items).toHaveLength(1);
  });
  it("пробельные ссылки удаляются, невалидное время отклоняется", () => {
    const draft = {
      title: "",
      items: [
        { key: "new", spec: { ...blankQuestion(), links: ["", " https://example.org ", " "] } },
      ],
      shuffle: false,
      timeLimit: "",
    };
    expect(toInput(draft).items[0]).toMatchObject({ question: { links: ["https://example.org"] } });
    expect(toInput(draft).time_limit_seconds).toBeNull();
    expect(() => toInput({ ...draft, timeLimit: "0" })).toThrow();
    expect(() => toInput({ ...draft, timeLimit: "1.5" })).toThrow();
  });
});
