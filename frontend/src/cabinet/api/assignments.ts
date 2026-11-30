import { request, requestBinary, requestBlob } from "../../shared/api/client";

export type MaterialFile = { id: string; filename: string; media_type: string; size: number };
export type Assignment = {
  id: string;
  title: string;
  description: string | null;
  text: string;
  links: string[];
  files: MaterialFile[];
  tags: string[];
  collection_ids: string[];
};
export type Collection = { id: string; title: string };
export type AssignmentInput = {
  title: string | null;
  description: string | null;
  text: string;
  links: string[];
  tags: string[];
  collection_ids: string[];
  file_ids: string[];
};

type Page<T> = { items: T[]; next_after: string | null };

async function listAll<T>(path: string, filter: Record<string, string> = {}): Promise<T[]> {
  const items: T[] = [];
  let after: string | null = null;
  do {
    const params = new URLSearchParams({ ...filter, limit: "100" });
    if (after) params.set("after_id", after);
    const page: Page<T> = await request<Page<T>>(`${path}?${params.toString()}`);
    items.push(...page.items);
    after = page.next_after;
  } while (after);
  return items;
}

export const assignmentsApi = {
  list: (query = "", collectionId = "") =>
    listAll<Assignment>("/assignments", {
      ...(query.trim() ? { q: query.trim() } : {}),
      ...(collectionId ? { collection_id: collectionId } : {}),
    }),
  get: (id: string) => request<Assignment>(`/assignments/${encodeURIComponent(id)}`),
  create: (input: AssignmentInput) => request<Assignment>("/assignments", "POST", input),
  update: (id: string, input: AssignmentInput) =>
    request<Assignment>(`/assignments/${encodeURIComponent(id)}`, "PATCH", input),
  remove: (id: string) => request<void>(`/assignments/${encodeURIComponent(id)}`, "DELETE"),
  collections: () => listAll<Collection>("/assignment-collections"),
  createCollection: (title: string) =>
    request<Collection>("/assignment-collections", "POST", { title }),
  renameCollection: (id: string, title: string) =>
    request<Collection>(`/assignment-collections/${encodeURIComponent(id)}`, "PATCH", { title }),
  removeCollection: (id: string) =>
    request<void>(`/assignment-collections/${encodeURIComponent(id)}`, "DELETE"),
  uploadFile: (file: File) =>
    requestBinary<MaterialFile>(
      `/assignment-files?filename=${encodeURIComponent(file.name)}`,
      "POST",
      file,
    ),
  downloadFile: (assignmentId: string, fileId: string) =>
    requestBlob(
      `/assignments/${encodeURIComponent(assignmentId)}/files/${encodeURIComponent(fileId)}`,
    ),
  removeFile: (fileId: string) =>
    request<void>(`/assignment-files/${encodeURIComponent(fileId)}`, "DELETE"),
};
