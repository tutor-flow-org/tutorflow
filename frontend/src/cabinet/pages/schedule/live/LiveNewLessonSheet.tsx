import { useEffect, useRef, useState, type ReactNode } from "react";
import { lessonsApi, lessonWarning, type LiveLesson } from "../../../api/lessons";
import { groupsApi, rubPrice, type Group } from "../../../api/groups";
import { teachingSettingsApi } from "../../../api/teachingSettings";
import { describeError } from "../../../../shared/api/client";
import { profilesApi, type LearningProfile } from "../../students/live/profilesApi";
import type { TeacherCard } from "../../../api/students";
import { cabinet } from "../../../content/cabinet.ru";
import {
  attemptKey,
  liveDraftErrors,
  MAX_SERIES_COUNT,
  MAX_LIVE_DURATION,
  MIN_LIVE_DURATION,
  MIN_SERIES_COUNT,
  TITLE_MAX,
  type LiveDraft,
  type LiveDraftError,
} from "../../../model/liveLesson";
import { TIME_STEP_MIN } from "../../../model/newLesson";
import { nowIn, zonedParts, zonedToUtc } from "../../../model/zoned";
import { Button } from "../../../ui/Button";
import { useNotifier } from "../../../ui/Notifications";
import { Input } from "@/shared/ui/kit/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/kit/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/shared/ui/kit/sheet";

const text = cabinet.teacher.schedule.live.create;
const DEFAULT_DURATION = 60;
const DEFAULT_COUNT = 8;
const DEFAULT_START = "16:00";

export type LiveLessonSeed = { date: string; start?: string; cardId?: string };

type Props = {
  seed: LiveLessonSeed | null;
  cards: TeacherCard[];
  timeZone: string;
  onClose: () => void;
  onCreated: (lessons: LiveLesson[]) => void;
};

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1.5">
      <span className="text-xs font-bold text-muted-foreground">
        {label}
        {hint && <span className="font-semibold"> · {hint}</span>}
      </span>
      {children}
      {error && <span className="text-sm font-semibold text-[var(--color-error)]">{error}</span>}
    </label>
  );
}

function Form({ seed, cards, timeZone, onClose, onCreated }: Props & { seed: LiveLessonSeed }) {
  const { notify } = useNotifier();
  // Карточка ученика существует независимо от регистрации его аккаунта (UC-005).
  const linked = cards.filter((card) => card.status === "active");
  const { today, now } = nowIn(timeZone);
  const [draft, setDraft] = useState<LiveDraft>({
    cardId: linked.some((card) => card.id === seed.cardId)
      ? (seed.cardId ?? null)
      : linked.length === 1
        ? (linked[0]?.id ?? null)
        : null,
    title: "",
    // Из прошлого дня в календаре урок ставится на сегодня.
    date: seed.date < today ? today : seed.date,
    start: seed.start ?? DEFAULT_START,
    durationMin: DEFAULT_DURATION,
    repeat: false,
    count: DEFAULT_COUNT,
  });
  const [price, setPrice] = useState("");
  const [defaultPrice, setDefaultPrice] = useState<string | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupId, setGroupId] = useState("");
  const [profiles, setProfiles] = useState<LearningProfile[]>([]);
  const [profileId, setProfileId] = useState("");
  const [lookupError, setLookupError] = useState("");
  const durationTouched = useRef(false);
  const [confirmation, setConfirmation] = useState(false);
  useEffect(() => {
    let alive = true;
    void teachingSettingsApi.get().then(
      (settings) => {
        if (!alive) return;
        setDefaultPrice(settings.default_price?.amount ?? null);
        if (!durationTouched.current)
          setDraft((current) => ({ ...current, durationMin: settings.duration_minutes }));
      },
      (error) => {
        if (alive) setLookupError(describeError(error));
      },
    );
    void groupsApi.list().then(
      (items) => {
        if (alive) setGroups(items.filter((group) => !group.archived));
      },
      (error) => {
        if (alive) setLookupError(describeError(error));
      },
    );
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!draft.cardId || groupId) return;
    let alive = true;
    void profilesApi.list(draft.cardId).then(
      (items) => {
        if (alive) setProfiles(items);
      },
      (error) => {
        if (alive) setLookupError(describeError(error));
      },
    );
    return () => {
      alive = false;
    };
  }, [draft.cardId, groupId]);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<{ key: string; payload: string } | null>(null);

  const errors = liveDraftErrors({ ...draft, cardId: groupId || draft.cardId }, today, now);
  const selectedProfile = profiles.find((profile) => profile.id === profileId);
  const inheritedPrice = selectedProfile?.price.amount ?? defaultPrice;
  const explicitPrice = rubPrice(price);
  const priceValid = Boolean(groupId || (price.trim() ? explicitPrice : inheritedPrice !== null));
  const errorOf = (error: LiveDraftError) =>
    tried && errors.includes(error) ? text.errors[error] : undefined;
  const update = (patch: Partial<LiveDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setFailure(null);
  };

  const seriesInput = () => ({
    cardId: draft.cardId ?? "",
    firstLocalStart: `${draft.date}T${draft.start}`,
    timezone: timeZone,
    count: draft.count,
    durationMinutes: draft.durationMin,
  });

  const submit = async () => {
    setTried(true);
    if (errors.length > 0 || busy || !priceValid || createdSeries) return;
    const startsAt = zonedToUtc(draft.date, draft.start, timeZone);
    const local = zonedParts(startsAt, timeZone);
    if (local.date !== draft.date || local.time !== draft.start) {
      setFailure("Такого местного времени нет. Выберите другое время.");
      return;
    }
    const recipients = groupId
      ? { groupId }
      : {
          ...(explicitPrice ? { price: explicitPrice.amount } : {}),
          ...(selectedProfile ? { profileId: selectedProfile.id } : {}),
        };
    const payload = JSON.stringify({
      ...draft,
      title: draft.title.trim(),
      timeZone,
      recipients,
      confirmation,
    });
    const next = attemptKey(attempt, payload, () => crypto.randomUUID());
    setAttempt(next);
    setBusy(true);
    setFailure(null);
    try {
      const single = {
        cardId: draft.cardId ?? "",
        startsAt,
        timezone: timeZone,
        durationMinutes: draft.durationMin,
        title: draft.title.trim(),
        clientRequestId: next.key,
        ...recipients,
        confirmation,
      };
      if (draft.repeat) {
        const result = await lessonsApi.createSeries({
          ...seriesInput(),
          title: draft.title.trim(),
          clientRequestId: next.key,
          ...recipients,
          confirmation,
        });
        notify(
          `Серия сохранена. Подготовлено занятий: ${result.lessons.length}. Конфликтов: ${result.conflicts.length}.`,
        );
        if (result.conflicts.length) {
          setFailure(
            `Не подготовлены даты: ${result.conflicts.map((item) => `${item.local_date} ${item.local_time}`).join(", ")}. Серия уже сохранена.`,
          );
          // Закрытие формы после ознакомления исключает повторное создание серии.
          setCreatedSeries(result.lessons);
        } else onCreated(result.lessons);
      } else {
        const created = await lessonsApi.create(single);
        notify(lessonWarning(created) ?? text.created);
        onCreated([created]);
      }
    } catch (error) {
      setFailure(describeError(error));
    } finally {
      setBusy(false);
    }
  };
  const [createdSeries, setCreatedSeries] = useState<LiveLesson[] | null>(null);

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <SheetHeader className="pr-12">
        <SheetTitle className="m-0 font-[family-name:var(--font-display)] text-xl font-black">
          {text.title}
        </SheetTitle>
        <SheetDescription className="m-0">{text.description}</SheetDescription>
      </SheetHeader>

      <div className="grid gap-4 overflow-y-auto p-4">
        {groups.length > 0 && (
          <Field label="Группа (необязательно)">
            <select
              className="w-full rounded-xl border bg-card p-2 text-sm"
              value={groupId}
              onChange={(event) => setGroupId(event.target.value)}
            >
              <option value="">Индивидуальный урок</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        {!groupId &&
          (linked.length === 0 ? (
            <p className="m-0 rounded-xl border border-dashed p-4 text-sm font-semibold text-muted-foreground">
              {text.noStudents}
            </p>
          ) : (
            <Field label={text.student} error={errorOf("student")}>
              <Select
                value={draft.cardId ?? ""}
                onValueChange={(cardId) => {
                  setProfileId("");
                  setProfiles([]);
                  update({ cardId });
                }}
              >
                <SelectTrigger
                  aria-label={text.student}
                  aria-invalid={Boolean(errorOf("student"))}
                  className="w-full"
                >
                  <SelectValue placeholder={text.chooseStudent} />
                </SelectTrigger>
                <SelectContent>
                  {linked.map((card) => (
                    <SelectItem key={card.id} value={card.id}>
                      {card.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ))}
        {!groupId && profiles.length > 0 && (
          <Field label="Учебный профиль">
            <select
              className="w-full rounded-xl border bg-card p-2 text-sm"
              value={profileId}
              onChange={(event) => setProfileId(event.target.value)}
            >
              <option value="">Без профиля</option>
              {profiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.subject ?? "Профиль"} · {profile.price.amount} ₽
                </option>
              ))}
            </select>
          </Field>
        )}
        {!groupId && (
          <Field
            label="Стоимость урока, ₽"
            hint={
              inheritedPrice !== null
                ? `По умолчанию ${inheritedPrice} ₽`
                : "Укажите стоимость, 0 — бесплатный урок"
            }
            error={tried && !priceValid ? "Укажите сумму в рублях" : undefined}
          >
            <Input
              inputMode="decimal"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              placeholder={inheritedPrice ?? "0.00"}
            />
          </Field>
        )}
        {lookupError && (
          <p role="alert" className="text-sm text-destructive">
            Не удалось загрузить часть настроек: {lookupError}
          </p>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={confirmation}
            onChange={(event) => setConfirmation(event.target.checked)}
          />
          Запросить подтверждение участия
        </label>

        <Field label={text.topic} hint="необязательно">
          <Input
            value={draft.title}
            maxLength={TITLE_MAX}
            placeholder={text.topicPlaceholder}
            onChange={(event) => update({ title: event.target.value })}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label={text.date} error={errorOf("date") ?? errorOf("past") ?? errorOf("future")}>
            <Input
              type="date"
              value={draft.date}
              min={draft.recorded ? undefined : today}
              max={draft.recorded ? today : undefined}
              aria-invalid={Boolean(errorOf("past") ?? errorOf("future"))}
              onChange={(event) => update({ date: event.target.value })}
            />
          </Field>
          <Field label={text.time}>
            <Input
              type="time"
              step={TIME_STEP_MIN * 60}
              value={draft.start}
              onChange={(event) => update({ start: event.target.value })}
            />
          </Field>
        </div>

        <Field label={text.duration} error={errorOf("duration")}>
          <Input
            type="number"
            inputMode="numeric"
            min={MIN_LIVE_DURATION}
            max={MAX_LIVE_DURATION}
            step={1}
            value={draft.durationMin || ""}
            aria-invalid={Boolean(errorOf("duration"))}
            onChange={(event) => {
              durationTouched.current = true;
              update({ durationMin: Number(event.target.value) });
            }}
          />
        </Field>

        {!draft.recorded && (
          <label className="flex items-center gap-2.5 text-sm font-bold">
            <input
              type="checkbox"
              className="size-4 accent-[var(--color-blue)]"
              checked={draft.repeat}
              onChange={(event) => update({ repeat: event.target.checked })}
            />
            {text.repeat}
          </label>
        )}

        {draft.repeat && !draft.recorded && (
          <div className="grid gap-3 rounded-xl border bg-secondary/40 p-3">
            <Field
              label={text.count}
              hint={text.countHint(MAX_SERIES_COUNT)}
              error={errorOf("count")}
            >
              <Input
                type="number"
                inputMode="numeric"
                min={MIN_SERIES_COUNT}
                max={MAX_SERIES_COUNT}
                value={draft.count || ""}
                aria-invalid={Boolean(errorOf("count"))}
                onChange={(event) => update({ count: Number(event.target.value) })}
              />
            </Field>
            <p className="m-0 text-xs text-muted-foreground">
              Сервер проверит пересечения при сохранении серии.
            </p>
          </div>
        )}

        {failure && (
          <p className="m-0 text-sm font-semibold text-destructive" role="alert">
            {failure}
          </p>
        )}
      </div>

      <SheetFooter className="mt-auto grid grid-cols-2 gap-2">
        <Button
          type="button"
          onClick={() => (createdSeries ? onCreated(createdSeries) : onClose())}
        >
          {text.cancel}
        </Button>
        {createdSeries ? (
          <Button type="button" variant="primary" onClick={() => onCreated(createdSeries)}>
            К расписанию
          </Button>
        ) : (
          <Button
            type="submit"
            variant="primary"
            disabled={busy || (!groupId && linked.length === 0)}
          >
            {draft.repeat ? text.submitSeries(draft.count) : text.submit}
          </Button>
        )}
      </SheetFooter>
    </form>
  );
}

/** Новый урок рабочей сборки: разовый или серия раз в неделю (docs/api/lessons.md). */
export function LiveNewLessonSheet(props: Props) {
  const { seed, onClose } = props;
  return (
    <Sheet open={seed !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="gap-0">
        {seed && (
          <Form
            key={`${seed.date}-${seed.start ?? ""}-${seed.cardId ?? ""}`}
            {...props}
            seed={seed}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
