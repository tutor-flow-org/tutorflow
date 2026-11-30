import { useEffect, useState } from "react";
import {
  participantSchedule as api,
  type Slot,
  type Booking,
  type Hours,
} from "../../cabinet/api/participantSchedule";
import type { CabinetRole } from "../../cabinet/api/students";
import { describeError } from "../../shared/api/client";
import { Button } from "../../cabinet/ui/Button";
import { displayTime, localInstant } from "./model";

const bookingLabels: Record<Booking["state"], string> = {
  pending: "Ожидает решения",
  accepted: "Запись подтверждена",
  rejected: "Отклонена",
  withdrawn: "Отозвана",
  expired: "Срок истёк",
  invalidated: "Недействительна",
};
export function AvailabilityPanel({
  role,
  cardId,
  zone,
  from,
  to,
  onChanged,
}: {
  role: CabinetRole;
  cardId: string;
  zone: string;
  from: string;
  to: string;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [hours, setHours] = useState<Hours | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<{ slot: Slot; requestId: string } | null>(null);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [kind, setKind] = useState<"free" | "busy">("free");
  useEffect(() => {
    if (!open) return;
    let active = true;
    Promise.all([
      api.slots(role, cardId, from, to),
      api.bookings(role, cardId),
      api.hours(role, cardId),
    ]).then(
      ([nextSlots, nextBookings, nextHours]) => {
        if (active) {
          setSlots(nextSlots);
          setBookings(nextBookings);
          setHours(nextHours);
        }
      },
      (caught) => {
        if (active) setError(describeError(caught));
      },
    );
    return () => {
      active = false;
    };
  }, [open, role, cardId, from, to, attempt]);
  const run = async (operation: () => Promise<string>) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      setMessage(await operation());
      setAttempt((n) => n + 1);
      onChanged();
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  };
  const saveHours = (next: Hours) =>
    run(async () => {
      setHours(await api.saveHours(role, next, zone));
      return "Удобные часы сохранены.";
    });
  const add = () => {
    if (!hours) return;
    try {
      const starts_at = localInstant(start, zone),
        ends_at = localInstant(end, zone);
      if (Date.parse(ends_at) <= Date.parse(starts_at))
        throw new Error("Конец должен быть позже начала.");
      void saveHours({
        ...hours,
        [kind]: [...hours[kind], { starts_at, ends_at, recurrence: null }],
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Проверьте время.");
    }
  };
  return (
    <div className="grid gap-2">
      <div>
        <Button aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          {open ? "Скрыть запись и удобные часы" : "Запись и удобные часы"}
        </Button>
      </div>
      {open && (
        <div className="grid gap-3 rounded-xl border p-3">
          <p className="text-sm text-muted-foreground">
            Запись и изменение часов доступны ответственному за расписание. Часовой пояс: {zone}.
          </p>
          <b>Свободные слоты на выбранной неделе</b>
          {!slots && !error && <p role="status">Загружаем доступность…</p>}
          {slots?.length === 0 && <p>Свободных слотов нет.</p>}
          {slots?.map((slot) => (
            <div
              className="flex flex-wrap items-center justify-between gap-2 border-b pb-2"
              key={slot.publication_id + slot.starts_at}
            >
              <span>
                {displayTime(slot.starts_at, zone)} — {displayTime(slot.ends_at, zone)} ·{" "}
                {slot.price.amount} ₽
              </span>
              <Button
                disabled={busy}
                onClick={() => setSelected({ slot, requestId: crypto.randomUUID() })}
              >
                Выбрать слот
              </Button>
            </div>
          ))}
          {selected && (
            <div className="grid gap-2 rounded-lg border p-2">
              <p>
                Записаться на {displayTime(selected.slot.starts_at, zone)} за{" "}
                {selected.slot.price.amount} ₽? Запись может требовать согласования.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      const booking = await api.book(
                        role,
                        cardId,
                        selected.slot,
                        selected.requestId,
                      );
                      setSelected(null);
                      return bookingLabels[booking.state];
                    })
                  }
                >
                  Подтвердить запись
                </Button>
                <Button disabled={busy} onClick={() => setSelected(null)}>
                  Назад
                </Button>
              </div>
            </div>
          )}
          <b>Мои записи</b>
          {bookings?.length === 0 && <p>Записей нет.</p>}
          {bookings?.map((booking) => (
            <div key={booking.id} className="grid gap-1 border-b pb-2">
              <span>
                {displayTime(booking.starts_at, zone)} · {bookingLabels[booking.state]}
              </span>
              {booking.state === "pending" && (
                <div>
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void run(
                        async () =>
                          bookingLabels[
                            (await api.withdrawBooking(role, cardId, booking.id)).state
                          ],
                      )
                    }
                  >
                    Отозвать запись
                  </Button>
                </div>
              )}
            </div>
          ))}
          <b>Удобные часы</b>
          {hours && (
            <fieldset disabled={busy} className="grid gap-2">
              {(["free", "busy"] as const).map((type) => (
                <div key={type} className="grid gap-1">
                  <span className="font-bold">
                    {type === "free" ? "Свободное время" : "Занятость"}
                  </span>
                  {hours[type].length === 0 && <p>Не указано.</p>}
                  {hours[type].map((window, index) => (
                    <div className="flex flex-wrap gap-2 items-center" key={index}>
                      <span>
                        {displayTime(window.starts_at, zone)} — {displayTime(window.ends_at, zone)}
                        {window.recurrence && " · повторяется"}
                      </span>
                      <Button
                        disabled={busy}
                        onClick={() =>
                          void saveHours({
                            ...hours,
                            [type]: hours[type].filter((_, i) => i !== index),
                          })
                        }
                      >
                        Удалить интервал
                      </Button>
                    </div>
                  ))}
                </div>
              ))}
              <label className="grid gap-1">
                Тип интервала
                <select
                  className="rounded-md border bg-card p-2"
                  value={kind}
                  onChange={(event) => setKind(event.target.value as "free" | "busy")}
                >
                  <option value="free">Свободен</option>
                  <option value="busy">Занят</option>
                </select>
              </label>
              <label className="grid gap-1">
                Начало
                <input
                  className="min-w-0 rounded-md border bg-card p-2"
                  type="datetime-local"
                  value={start}
                  onChange={(event) => setStart(event.target.value)}
                />
              </label>
              <label className="grid gap-1">
                Конец
                <input
                  className="min-w-0 rounded-md border bg-card p-2"
                  type="datetime-local"
                  value={end}
                  onChange={(event) => setEnd(event.target.value)}
                />
              </label>
              <div>
                <Button disabled={!start || !end || busy} onClick={add}>
                  Добавить интервал
                </Button>
              </div>
            </fieldset>
          )}
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {error && (
        <div role="alert">
          <p>{error}</p>
          <Button
            disabled={busy}
            onClick={() => {
              setError("");
              setAttempt((n) => n + 1);
            }}
          >
            Обновить данные
          </Button>
        </div>
      )}
    </div>
  );
}
