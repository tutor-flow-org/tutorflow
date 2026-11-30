import { useState } from "react";
import { worksApi, type WorkItem } from "../../../api/works";
import type { MaterialFile } from "../../../api/assignments";
import { describeError } from "../../../../shared/api/client";
import { Button } from "../../../ui/Button";

function SafeLinks({ links }: { links: string[] }) {
  return (
    <ul className="grid gap-1">
      {links
        .filter((link) => /^https?:\/\//i.test(link))
        .map((link) => (
          <li key={link}>
            <a
              className="break-all underline"
              href={link}
              target="_blank"
              rel="noopener noreferrer"
            >
              {link}
            </a>
          </li>
        ))}
    </ul>
  );
}

export function WorkContent({
  item,
  files,
  workId,
  cardId,
}: {
  item: WorkItem;
  files: MaterialFile[];
  workId: string;
  cardId?: string;
}) {
  const [error, setError] = useState("");
  const fileIds = new Set(
    item.material?.file_ids ?? item.test?.items.flatMap((question) => question.file_ids) ?? [],
  );
  const download = async (file: MaterialFile) => {
    setError("");
    try {
      const blob = await worksApi.file(workId, item.id, file.id, cardId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.filename;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (caught) {
      setError(describeError(caught));
    }
  };
  return (
    <div className="grid gap-2 break-words">
      <h3 className="font-bold">{item.material?.title ?? item.test?.title}</h3>
      {item.material && (
        <>
          {item.material.description && <p>{item.material.description}</p>}
          <p className="whitespace-pre-wrap">{item.material.text}</p>
          <SafeLinks links={item.material.links} />
        </>
      )}
      {item.test && (
        <ol className="grid list-decimal gap-3 pl-5">
          {item.test.items.map((question) => (
            <li key={question.id}>
              <p className="whitespace-pre-wrap">{question.text}</p>
              <SafeLinks links={question.links} />
              <ul className="list-disc pl-5">
                {question.options.map((option, index) => (
                  <li key={index}>{option}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
      {files
        .filter((file) => fileIds.has(file.id))
        .map((file) => (
          <div key={file.id}>
            <Button onClick={() => void download(file)}>{file.filename}</Button>
          </div>
        ))}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
