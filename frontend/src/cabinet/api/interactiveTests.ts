import { request, requestAll, requestBlob } from "../../shared/api/client";

export type AnswerType = "free" | "short" | "single" | "multiple";
export type QuestionSpec = {
  text: string;
  links: string[];
  file_ids: string[];
  answer_type: AnswerType;
  options: string[];
  correct_indices: number[];
  points: number;
  private_note: string | null;
  explanation: string | null;
};
export type QuestionPreview = Pick<
  QuestionSpec,
  "text" | "links" | "file_ids" | "answer_type" | "options"
> & { id: string };
export type QuestionView = QuestionSpec & { id: string; ready: boolean };
export type BankMetadata = { title?: string | null; tags?: string[]; collection_ids?: string[] };
export type BankQuestion = QuestionView & {
  title: string;
  tags: string[];
  collection_ids: string[];
};
export type TestItemInput =
  | { item_id?: string; question: QuestionSpec; points?: number }
  | { item_id?: string; question_id: string; points?: number }
  | { item_id: string; points?: number };
export type TestInput = {
  title: string | null;
  items: TestItemInput[];
  time_limit_seconds: number | null;
  shuffle: boolean;
};
export type TestPreview = {
  id: string;
  title: string;
  items: QuestionPreview[];
  time_limit_seconds: number | null;
  shuffle: boolean;
};
export type InteractiveTest = Omit<TestPreview, "items"> & {
  items: QuestionView[];
  ready: boolean;
};
const tests = "/assignment-tests";
const questions = "/assignment-questions";
const path = (base: string, id: string) => `${base}/${encodeURIComponent(id)}`;

export const interactiveTestsApi = {
  list: (query = "") => requestAll<InteractiveTest>(tests, { q: query.trim() || undefined }),
  get: (id: string) => request<InteractiveTest>(path(tests, id)),
  create: (input: TestInput) => request<InteractiveTest>(tests, "POST", input),
  update: (id: string, input: TestInput) => request<InteractiveTest>(path(tests, id), "PUT", input),
  copy: (id: string) => request<InteractiveTest>(`${path(tests, id)}/copy`, "POST"),
  remove: (id: string) => request<void>(path(tests, id), "DELETE"),
  preview: (id: string) => request<TestPreview>(`${path(tests, id)}/preview`),
  saveItemToBank: (id: string, itemId: string, metadata: BankMetadata = {}) =>
    request<BankQuestion>(
      `${path(tests, id)}/items/${encodeURIComponent(itemId)}/bank`,
      "POST",
      metadata,
    ),
  listQuestions: (query = "") =>
    requestAll<BankQuestion>(questions, { q: query.trim() || undefined }),
  createQuestion: (input: QuestionSpec & BankMetadata) =>
    request<BankQuestion>(questions, "POST", input),
  updateQuestion: (id: string, input: QuestionSpec & BankMetadata) =>
    request<BankQuestion>(path(questions, id), "PUT", input),
  copyQuestion: (id: string) => request<BankQuestion>(`${path(questions, id)}/copy`, "POST"),
  removeQuestion: (id: string) => request<void>(path(questions, id), "DELETE"),
  downloadFile: (testId: string, fileId: string) =>
    requestBlob(`${path(tests, testId)}/files/${encodeURIComponent(fileId)}`),
};
