import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import styles from "./ui.module.css";

type Props = { columns: string[]; minWidth: number; label?: string; children: ReactNode };

export function DataTable({ columns, minWidth, label, children }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const [overflowing, setOverflowing] = useState(false);
  useEffect(() => {
    const region = scroller.current;
    const content = table.current;
    if (!region || !content) return;
    const measure = () => setOverflowing(region.scrollWidth > region.clientWidth);
    const observer = new ResizeObserver(measure);
    observer.observe(region);
    observer.observe(content);
    measure();
    return () => observer.disconnect();
  }, []);
  return (
    <div className={styles.tableContainer}>
      {overflowing && (
        <div className={styles.tableControls}>
          <span>Прокрутка таблицы</span>
          <button
            type="button"
            aria-label="Прокрутить таблицу влево"
            onClick={() => scroller.current?.scrollBy({ left: -240 })}
          >
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Прокрутить таблицу вправо"
            onClick={() => scroller.current?.scrollBy({ left: 240 })}
          >
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      )}
      <div
        ref={scroller}
        className={styles.tableScroll}
        role="region"
        aria-label={label ?? "Таблица"}
      >
        <table ref={table} className={styles.table} style={{ minWidth }} aria-label={label}>
          <thead>
            <tr>
              {columns.map((column, index) => (
                <th key={index} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </div>
  );
}
