import type {
  AnswerType,
  InteractiveTest,
  QuestionSpec,
  TestInput,
} from "../../../api/interactiveTests";

export const MAX_QUESTIONS = 100;
export const MAX_OPTIONS = 20;
export const MAX_POINTS = 1000;
export const MAX_TIME_SECONDS = 86400;
export const answerLabels: Record<AnswerType, string> = {
  free: "Свободный ответ",
  short: "Короткий ответ",
  single: "Один вариант",
  multiple: "Несколько вариантов",
};
export const isChoice = (type: AnswerType) => type === "single" || type === "multiple";

export type EditorQuestion = { key: string; id?: string; spec: QuestionSpec };
export type EditorDraft = {
  title: string;
  items: EditorQuestion[];
  timeLimit: string;
  shuffle: boolean;
};

export function blankQuestion(): QuestionSpec {
  return {
    text: "",
    links: [],
    file_ids: [],
    answer_type: "free",
    options: [],
    correct_indices: [],
    points: 1,
    private_note: null,
    explanation: null,
  };
}

export function questionSpec(question: QuestionSpec): QuestionSpec {
  return {
    text: question.text,
    links: [...question.links],
    file_ids: [...question.file_ids],
    answer_type: question.answer_type,
    options: [...question.options],
    correct_indices: [...question.correct_indices],
    points: question.points,
    private_note: question.private_note,
    explanation: question.explanation,
  };
}

export function fromTest(test: InteractiveTest): EditorDraft {
  return {
    title: test.title,
    items: test.items.map((item) => ({ key: item.id, id: item.id, spec: questionSpec(item) })),
    timeLimit: test.time_limit_seconds === null ? "" : String(test.time_limit_seconds),
    shuffle: test.shuffle,
  };
}

export function changeAnswerType(spec: QuestionSpec, type: AnswerType): QuestionSpec {
  const options = isChoice(type) ? (isChoice(spec.answer_type) ? spec.options : ["", ""]) : [];
  const indices = isChoice(type) && isChoice(spec.answer_type) ? spec.correct_indices : [];
  return {
    ...spec,
    answer_type: type,
    options,
    correct_indices: type === "single" ? indices.slice(0, 1) : indices,
  };
}

export function removeOption(spec: QuestionSpec, index: number): QuestionSpec {
  return {
    ...spec,
    options: spec.options.filter((_, i) => i !== index),
    correct_indices: spec.correct_indices
      .filter((i) => i !== index)
      .map((i) => (i > index ? i - 1 : i)),
  };
}

export function toggleCorrect(spec: QuestionSpec, index: number): QuestionSpec {
  const selected = spec.correct_indices.includes(index);
  return {
    ...spec,
    correct_indices: selected
      ? spec.correct_indices.filter((i) => i !== index)
      : spec.answer_type === "single"
        ? [index]
        : [...spec.correct_indices, index],
  };
}

export function questionReady(spec: QuestionSpec): boolean {
  if (!(spec.text.trim() || spec.links.some((link) => link.trim()) || spec.file_ids.length))
    return false;
  if (!isChoice(spec.answer_type)) return !spec.options.length && !spec.correct_indices.length;
  const options = spec.options.map((option) => option.trim());
  return (
    options.length >= 2 &&
    options.every(Boolean) &&
    new Set(options).size === options.length &&
    spec.correct_indices.length > 0 &&
    spec.correct_indices.every((i) => i >= 0 && i < options.length) &&
    (spec.answer_type === "multiple" || spec.correct_indices.length === 1)
  );
}

export function toInput(draft: EditorDraft): TestInput {
  const seconds = draft.timeLimit.trim() ? Number(draft.timeLimit) : null;
  if (
    seconds !== null &&
    (!Number.isInteger(seconds) || seconds < 1 || seconds > MAX_TIME_SECONDS)
  ) {
    throw new Error("Ограничение времени — целое число от 1 до 86400 секунд.");
  }
  return {
    title: draft.title.trim() || null,
    items: draft.items.map((item) => ({
      ...(item.id ? { item_id: item.id } : {}),
      question: {
        ...questionSpec(item.spec),
        links: item.spec.links.map((link) => link.trim()).filter(Boolean),
      },
    })),
    time_limit_seconds: seconds,
    shuffle: draft.shuffle,
  };
}

export function moveQuestion(
  items: EditorQuestion[],
  index: number,
  direction: -1 | 1,
): EditorQuestion[] {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  const a = next[index],
    b = next[target];
  if (!a || !b) return items;
  next[index] = b;
  next[target] = a;
  return next;
}
