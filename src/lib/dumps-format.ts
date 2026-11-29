// Napisy ekranów historii (S-07) i zgody (S-09): odmiana „sprawa” i daty po polsku. Czyste funkcje z testami.

const createdFormat = new Intl.DateTimeFormat("pl-PL", {
  timeZone: "Europe/Warsaw",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const dayFormat = new Intl.DateTimeFormat("pl-PL", { timeZone: "Europe/Warsaw", day: "numeric", month: "long" });

/** „sprawę” (1), „sprawy” (2–4, 22–24…), „spraw” (0, 5–21, 25…) — biernik, jak w „Usunąć zrzut i 3 sprawy?”. */
export function sprawy(count: number): string {
  if (count === 1) return "sprawę";
  const lastDigit = count % 10;
  const lastTwo = count % 100;
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14)) return "sprawy";
  return "spraw";
}

/** Pytanie przed usunięciem: N to wszystkie pozycje zrzutu, czyli dokładnie to, co usunie kaskada. */
export function deleteQuestion(itemCount: number): string {
  return itemCount > 0 ? `Usunąć zrzut i ${itemCount} ${sprawy(itemCount)} z niego?` : "Usunąć zrzut?";
}

/** Chwila zrzutu w czasie Europe/Warsaw, np. „29 listopada, 18:05”. */
export function formatCreated(at: Date): string {
  const parts = Object.fromEntries(createdFormat.formatToParts(at).map((p) => [p.type, p.value]));
  return `${parts.day} ${parts.month}, ${parts.hour}:${parts.minute}`;
}

/** Sam dzień w czasie Europe/Warsaw, np. „29 listopada” (stan zgody na stronie „Co wysyłamy do AI”). */
export function formatDay(at: Date): string {
  const parts = Object.fromEntries(dayFormat.formatToParts(at).map((p) => [p.type, p.value]));
  return `${parts.day} ${parts.month}`;
}
