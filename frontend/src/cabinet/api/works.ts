import { request, requestAll, requestBlob } from "../../shared/api/client";
import type { MaterialFile } from "./assignments";

export type WorkSource = { assignment_id: string } | { test_id: string };
export type WorkInput = {
  items: WorkSource[];
  card_ids: string[];
  group_ids: string[];
  title: string | null;
  opens_at: string | null;
  due_at: string | null;
  allow_late: boolean;
};
export type WorkSummary = {
  id: string;
  card_id: string;
  lesson_id: string | null;
  title: string;
  created_at: string;
  opens_at: string;
  due_at: string | null;
  allow_late: boolean;
  cancelled_at: string | null;
};
export type TeacherWork = WorkSummary & { batch_id: string };
export type StudentWork = WorkSummary & { archived: boolean; content_visible: boolean };
export type QuestionPreview = {
  id: string;
  text: string;
  links: string[];
  file_ids: string[];
  answer_type: string;
  options: string[];
};
export type TestPreview = {
  id: string;
  title: string;
  items: QuestionPreview[];
  time_limit_seconds: number | null;
  shuffle: boolean;
};
export type BankTest = TestPreview & { ready: boolean };
export type WorkItem = {
  id: string;
  started_at: string | null;
  material: {
    title: string;
    description: string | null;
    text: string;
    links: string[];
    file_ids: string[];
  } | null;
  test: TestPreview | null;
};
export type WorkDetail = TeacherWork & {
  archived: boolean;
  items: WorkItem[];
  files: MaterialFile[];
};
export type StudentWorkDetail = StudentWork & { items: WorkItem[] | null; files: MaterialFile[] };
export type GroupChoice = { id: string; name: string; archived: boolean };
export type ChangeResult = { changed: string[]; unchanged: string[] };
export type CancelResult = { deleted: string[]; cancelled: string[]; unchanged: string[] };

const id = encodeURIComponent;
const work = (workId: string) => `/works/${id(workId)}`;
const batch = (batchId: string) => `/work-batches/${id(batchId)}`;
const student = (cardId: string) => `/me/teachers/${id(cardId)}/works`;
export const worksApi = {
  list: (filters: { card_id?: string; batch_id?: string } = {}) =>
    requestAll<TeacherWork>("/works", filters),
  detail: (workId: string) => request<WorkDetail>(work(workId)),
  create: (input: WorkInput) =>
    request<{ batch_id: string; works: TeacherWork[]; item_ids: string[] }>(
      "/works",
      "POST",
      input,
    ),
  deadline: (batchId: string, cardIds: string[], dueAt: string | null, allowLate: boolean) =>
    request<ChangeResult>(`${batch(batchId)}/deadline`, "PATCH", {
      card_ids: cardIds,
      due_at: dueAt,
      allow_late: allowLate,
    }),
  correct: (batchId: string, itemId: string, cardIds: string[], source: WorkSource) =>
    request<ChangeResult>(`${batch(batchId)}/items/${id(itemId)}`, "PATCH", {
      card_ids: cardIds,
      source,
    }),
  cancel: (batchId: string, cardIds: string[]) =>
    request<CancelResult>(`${batch(batchId)}/cancel`, "POST", { card_ids: cardIds }),
  groups: () => requestAll<GroupChoice>("/groups"),
  tests: () => requestAll<BankTest>("/assignment-tests"),
  studentList: (cardId: string) => requestAll<StudentWork>(student(cardId)),
  studentDetail: (cardId: string, workId: string) =>
    request<StudentWorkDetail>(`${student(cardId)}/${id(workId)}`),
  file: (workId: string, itemId: string, fileId: string, cardId?: string) =>
    requestBlob(
      `${cardId ? `${student(cardId)}/${id(workId)}` : work(workId)}/items/${id(itemId)}/files/${id(fileId)}`,
    ),
};
