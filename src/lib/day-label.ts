/** „Piątek” i „25 grudnia” dla klucza dnia. Południe UTC: strefa nie przesunie daty. */
export function dayLabel(day: string): { weekday: string; date: string } {
  const parts = new Intl.DateTimeFormat("pl-PL", {
    timeZone: "Europe/Warsaw",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).formatToParts(new Date(`${day}T12:00:00Z`));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  const weekday = part("weekday");
  return { weekday: `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}`, date: `${part("day")} ${part("month")}` };
}
