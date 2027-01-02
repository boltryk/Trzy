import { pieceKey, type ContextJudge } from "./context-judge";
import { AIProviderError, type AIProvider, type ProposalInput } from "./provider";

// Wersja testowa dostawcy: deterministyczna, bez sieci.
// Kształt pozycji z context/research/idea-brief.md; schemat i walidację definiuje S-01,
// więc S-01 może zmienić ten kształt razem z danymi poniżej.

const SAMPLE_LINES = [
  "Jutro do 12 wysłać raport kwartalny do Marty.",
  "Odpisać Michałowi w sprawie weekendu.",
  "Kupić karmę dla Sadika.",
  "Umówić przegląd auta.",
  "Przeczytać artykuł o śnie.",
];
/** Dodatkowe linie, żeby każda z 20 pozycji `many-items` miała własne pokrycie (F3 z przeglądu F-01). */
const EXTRA_LINES = Array.from({ length: 15 }, (_, i) => `Drobna sprawa numer ${String(i + 1)}.`);

/** Stały przykładowy zrzut; `source_text` pozycji w scenariuszach odnosi się do niego. */
export const SAMPLE_DUMP = [...SAMPLE_LINES, ...EXTRA_LINES].join("\n");

interface MockItem {
  title: string;
  next_action: string;
  source_text: string;
  bucket: "today" | "later";
  is_hard: boolean;
  due_date: string | null;
}

const REPORT: MockItem = {
  title: "Wysłać raport kwartalny do Marty",
  next_action: "Aby wysłać raport, otwórz arkusz z danymi kwartału.",
  source_text: "Jutro do 12 wysłać raport kwartalny do Marty.",
  bucket: "today",
  is_hard: true,
  due_date: "2026-11-29",
};
const REPLY: MockItem = {
  title: "Odpisać Michałowi",
  next_action: "Zacznij od jednego zdania o sobocie.",
  source_text: "Odpisać Michałowi w sprawie weekendu.",
  bucket: "today",
  is_hard: false,
  due_date: null,
};
const CAT_FOOD: MockItem = {
  title: "Kupić karmę dla Sadika",
  next_action: "Wystarczy, że dopiszesz karmę do listy zakupów.",
  source_text: "Kupić karmę dla Sadika.",
  bucket: "today",
  is_hard: false,
  due_date: null,
};
const CAR: MockItem = {
  title: "Umówić przegląd auta",
  next_action: "Do umówienia przeglądu: znajdź numer do warsztatu.",
  source_text: "Umówić przegląd auta.",
  bucket: "later",
  is_hard: false,
  due_date: null,
};
const ARTICLE: MockItem = {
  title: "Przeczytać artykuł o śnie",
  next_action: "Jeśli chcesz przeczytać artykuł, otwórz go w przeglądarce.",
  source_text: "Przeczytać artykuł o śnie.",
  bucket: "later",
  is_hard: false,
  due_date: null,
};

/** 20 pozycji, każda z unikalnym `source_text` z `SAMPLE_DUMP`; 3 pierwsze model daje na dziś. */
function manyItems(): MockItem[] {
  return [...SAMPLE_LINES, ...EXTRA_LINES].map((line, i) => ({
    ...CAR,
    title: `Pozycja ${String(i + 1)}`,
    source_text: line,
    bucket: i < 3 ? "today" : "later",
  }));
}

/** Każdy scenariusz odpowiada przypadkowi testowemu z US-003 (context/research/backlog.md). */
const scenarios = {
  valid: () => Promise.resolve({ items: [REPORT, REPLY, CAT_FOOD, CAR, ARTICLE] }),
  empty: () => Promise.resolve({ items: [] }),
  "single-item": () => Promise.resolve({ items: [REPLY] }),
  "many-items": () => Promise.resolve({ items: manyItems() }),
  "too-many-today": () => Promise.resolve({ items: [REPORT, REPLY, CAT_FOOD, { ...CAR, bucket: "today" }] }),
  "ungrounded-item": () =>
    Promise.resolve({
      items: [REPLY, { ...CAT_FOOD, title: "Zadzwonić do mamy", source_text: "Zadzwonić do mamy w niedzielę." }],
    }),
  malformed: () => Promise.resolve('{"items": [ { "title": "Raport"'),
  timeout: () => Promise.reject(new AIProviderError("timeout")),
  unavailable: () => Promise.reject(new AIProviderError("unavailable")),
} satisfies Record<string, () => Promise<unknown>>;

export type MockScenario = keyof typeof scenarios;

export class MockProvider implements AIProvider {
  constructor(private readonly scenario: MockScenario) {}

  propose(_input: ProposalInput): Promise<unknown> {
    return scenarios[this.scenario]();
  }
}

/** Zdania, które `MockJudge` uznaje za nastrój; każdy inny kawałek to dla niego sprawa. */
export const MOCK_MOODS = ["jestem dziś padnięty", "ale mi się nic nie chce"];

/** Wersja testowa oceny nastroju (S-26): kształt odpowiedzi jak z Decisions API. */
export class MockJudge implements ContextJudge {
  judge(pieces: string[]): Promise<unknown> {
    const answers = pieces.map((piece, index) => {
      const context = MOCK_MOODS.includes(piece.toLowerCase()) ? 1 : 0;
      return [pieceKey(index), { type: "choice", probabilities: { task: 1 - context, context } }];
    });
    return Promise.resolve({ answers: Object.fromEntries(answers) as unknown });
  }
}
