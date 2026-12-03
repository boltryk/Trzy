import { renderToString } from "react-dom/server";
import TodayList from "@/components/today/TodayList";
const base = { dump_id: "d1", created_at: "2026-12-03T08:00:00Z", due_date: null, is_hard: false };
const items = [
  {
    ...base,
    id: "00000000-0000-4000-8000-000000000001",
    title: "Zadzwonić do przychodni",
    next_action: "Wybierz numer i zapytaj o termin",
    position: 0,
    status: "active",
    is_hard: true,
    due_date: "2026-12-03",
  },
  {
    ...base,
    id: "00000000-0000-4000-8000-000000000002",
    title: "Odpisać Karolinie",
    next_action: "Otwórz Messengera i napisz dwa zdania",
    position: 1,
    status: "done",
  },
  {
    ...base,
    id: "00000000-0000-4000-8000-000000000003",
    title: "Spakować torbę na trening",
    next_action: "Wyjmij buty z szafy",
    position: 2,
    status: "active",
  },
];
const due = [
  {
    ...base,
    id: "00000000-0000-4000-8000-000000000004",
    dump_id: "d0",
    title: "Zapłacić czynsz",
    next_action: "Otwórz aplikację banku",
    position: 0,
    status: "active",
    is_hard: true,
    due_date: "2026-12-02",
  },
];
export const full = renderToString(<TodayList items={items as never} dueItems={due as never} />);
