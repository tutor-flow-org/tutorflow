import { CabinetDetails } from "../../../../shared/cabinet/CabinetDetails";
import { CabinetLink } from "../../../ui/CabinetLink";
import { teacherRoutes } from "../../../../config/routes";
import { List, Table2 } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/kit/toggle-group";
import { StudentsJournal } from "../StudentsJournal";
import { cardColor } from "../../../model/cardColor";
import { initialsOf } from "../../../model/newStudent";
import { nowIn } from "../../../model/zoned";
import { useSession } from "../../../session/SessionContext";
import {
  Archive as PhArchive,
  CloudSlash as PhCloudSlash,
  MagnifyingGlass as PhMagnifyingGlass,
  UserPlus as PhUserPlus,
} from "@phosphor-icons/react";
import { Search, UserPlus } from "lucide-react";
import { useState } from "react";
import { studentsApi, studentsErrorCode, type TeacherCard } from "../../../api/students";
import { cabinet } from "../../../content/cabinet.ru";
import { Button } from "../../../ui/Button";
import { EmptyState } from "../../../ui/EmptyState";
import { useNotifier } from "../../../ui/Notifications";
import { StudentsHeading } from "../StudentsHeading";
import styles from "../students.module.css";
import { Tabs } from "../../../ui/Tabs";
import { Input } from "@/shared/ui/kit/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/shared/ui/kit/dialog";
import { LiveStudentSheet } from "./LiveStudentSheet";
import { LiveStudentCards, LiveStudentsTable } from "./LiveStudentsTable";
import { liveStudentsHref, useLiveStudentsUrl, type LiveTab } from "./useLiveStudentsUrl";
import { placeCard, useTeacherStudents } from "./useTeacherStudents";

const text = cabinet.teacher.live;

export function matchesQuery(card: TeacherCard, query: string): boolean {
  const needle = query.trim().toLocaleLowerCase("ru");
  return needle === "" || card.name.toLocaleLowerCase("ru").includes(needle);
}

export function LiveStudentsPage() {
  const { notify } = useNotifier();
  const { timezone } = useSession();
  const [view, setView] = useState<"journal" | "list">("journal");
  const { state, retry, update } = useTeacherStudents();
  const { tab, studentId, go } = useLiveStudentsUrl();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const create = async () => {
    if (busy || !name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const card = await studentsApi.create(name);
      update((data) => placeCard(data, card));
      setCreating(false);
      setName("");
      go({ tab: "active", studentId: card.id });
      notify(text.sheet.saved);
    } catch (caught) {
      setError(text.errors[studentsErrorCode(caught)]);
    } finally {
      setBusy(false);
    }
  };

  const invite = (
    <Button
      variant="primary"
      icon={UserPlus}
      onClick={() => {
        setError("");
        setCreating(true);
      }}
      disabled={state.kind !== "ready"}
    >
      {text.createCard}
    </Button>
  );

  const restoreFocus = (event: Event) => {
    event.preventDefault();
    for (const button of document.querySelectorAll<HTMLElement>("[data-student-button]")) {
      if (button.dataset.studentButton === studentId && button.offsetParent !== null) {
        button.focus();
        return;
      }
    }
  };

  const body = () => {
    if (state.kind === "loading") {
      return (
        <p className="m-0 py-10 text-center text-sm font-bold text-muted-foreground" role="status">
          {text.loading}
        </p>
      );
    }
    if (state.kind === "failed")
      return (
        <EmptyState
          icon={PhCloudSlash}
          title={text.failed}
          action={<Button onClick={retry}>{text.retry}</Button>}
        />
      );

    const { data } = state;
    const cards = data[tab].filter((card) => matchesQuery(card, query));
    if (cards.length === 0) {
      if (query.trim() !== "")
        return <EmptyState icon={PhMagnifyingGlass} title={text.empty.search} />;
      if (tab === "archived") return <EmptyState icon={PhArchive} title={text.empty.archived} />;
      return (
        <EmptyState
          icon={PhUserPlus}
          title={text.empty.first.title}
          text={text.empty.first.text}
          action={<div className="flex flex-wrap justify-center gap-2">{invite}</div>}
        />
      );
    }
    return (
      <>
        {view === "journal" ? (
          <StudentsJournal
            today={nowIn(timezone).today}
            selectedId={studentId}
            onOpen={(id) => go({ studentId: id })}
            students={cards.map((card) => ({
              id: card.id,
              name: card.name,
              initials: initialsOf(card.name),
              color: cardColor(card.id),
              goal: card.note ?? "",
              balance: null,
              recentLessons: [],
              homeworkKnown: false,
              attendanceKnown: false,
            }))}
          />
        ) : (
          <LiveStudentsTable
            cards={cards}
            selectedId={studentId}
            onOpen={(id) => go({ studentId: id })}
          />
        )}
        <LiveStudentCards
          cards={cards}
          selectedId={studentId}
          onOpen={(id) => go({ studentId: id })}
        />
      </>
    );
  };

  const data = state.kind === "ready" ? state.data : null;
  const selected = data
    ? (data.active.find((card) => card.id === studentId) ??
      data.archived.find((card) => card.id === studentId) ??
      null)
    : null;
  const counts: Record<LiveTab, number> = {
    active: data?.active.length ?? 0,
    archived: data?.archived.length ?? 0,
  };

  return (
    <div className={styles.page}>
      <StudentsHeading title={text.title} actions={invite} />
      <div className={styles.toolbar}>
        <Tabs
          label={text.tabsLabel}
          selectedId={tab}
          items={(["active", "archived"] as LiveTab[]).map((id) => ({
            id,
            label: text.tabs[id],
            count: counts[id],
            href: liveStudentsHref(id),
          }))}
        />
        <div className={styles.actions}>
          <ToggleGroup
            type="single"
            value={view}
            onValueChange={(value) => {
              if (value === "journal" || value === "list") setView(value);
            }}
            aria-label="Вид списка учеников"
            className={styles.viewSwitch}
          >
            <ToggleGroupItem value="journal">
              <Table2 size={15} aria-hidden="true" />
              Журнал
            </ToggleGroupItem>
            <ToggleGroupItem value="list">
              <List size={15} aria-hidden="true" />
              Список
            </ToggleGroupItem>
          </ToggleGroup>
          <div className="relative min-w-0 max-[520px]:w-full">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={text.searchPlaceholder}
              aria-label={text.searchLabel}
              className="h-9 w-60 bg-card pl-9 max-[520px]:w-full"
            />
          </div>
        </div>
      </div>

      {body()}
      <CabinetDetails title="Подробнее: группы и подключения">
        <CabinetLink href={teacherRoutes.groups}>Группы учеников</CabinetLink>
        <p>
          Учебные профили и доступ родителей открываются из карточки ученика. Показатели
          посещаемости, проверки и финансов подключаются отдельно.
        </p>
      </CabinetDetails>

      <LiveStudentSheet
        card={selected}
        onClose={() => go({ studentId: null })}
        onCloseAutoFocus={restoreFocus}
        onChanged={(card) => update((current) => placeCard(current, card))}
        onDeleted={(id) => {
          update((current) => ({
            active: current.active.filter((card) => card.id !== id),
            archived: current.archived.filter((card) => card.id !== id),
          }));
          go({ studentId: null });
        }}
      />
      <Dialog
        open={creating}
        onOpenChange={(open) => {
          if (!busy) setCreating(open);
        }}
      >
        <DialogContent>
          <DialogTitle>{text.createCard}</DialogTitle>
          <DialogDescription>{text.createCardHint}</DialogDescription>
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void create();
            }}
          >
            <label className="grid gap-1">
              {text.sheet.fields.name}
              <Input
                required
                value={name}
                maxLength={120}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
            <Button variant="primary" type="submit" disabled={busy || !name.trim()}>
              {text.sheet.save}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
