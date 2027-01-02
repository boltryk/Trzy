// Stałe zgody bez zależności (bez zod i kodu serwera): importują je wyspy React w przeglądarce,
// więc ten plik trafia do paczki klienta. Logika zgody i walidacja są w consent.ts.

/**
 * Wersja treści zgody. Każda zmiana CONSENT_TEXT wymaga podbicia wersji: wtedy dotychczasowe zgody
 * przestają obowiązywać i użytkownik widzi nową treść przed kolejnym „Uporządkuj” (test w consent.test.ts).
 */
export const CONSENT_VERSION = 3;

/** Treść zgody w wersji CONSENT_VERSION, jako dane do wyświetlenia w karcie i na stronie „Co wysyłamy do AI”. */
export const CONSENT_TEXT = {
  heading: "Zanim uporządkujemy Twój tekst",
  intro: "Żeby zaproponować plan dnia, wysyłamy do modelu AI:",
  sent: [
    "tekst, który wpisujesz w pole,",
    "dzisiejszą datę i godzinę (czas polski),",
    "tytuły spraw z Twojej listy „Później”.",
  ],
  paragraphs: [
    "Nie wysyłamy Twojego e-maila ani identyfikatorów konta.",
    "Model to Claude firmy Anthropic, a pośrednikiem jest OpenRouter. Ich serwery mogą być poza Unią Europejską. Oba działają w trybie bez przechowywania danych: tekst służy tylko do tej jednej propozycji, nie jest zapisywany ani używany do trenowania modeli.",
    "Drugi model, Jev firmy TypeSafe, sprawdza, czy pominięty kawałek tekstu to sprawa, czy na przykład nastrój. Działa przez OpenRouter, też bez przechowywania danych. Serwery mogą być poza Unią Europejską.",
    "Jest jeden wyjątek: OpenRouter może automatycznie sprawdzać, czy tekst nie zawiera treści przedstawiających seksualne wykorzystywanie dzieci. Oznaczony tekst może zachować, dać do sprawdzenia człowiekowi i zgłosić, gdy wymaga tego prawo.",
    "W tekście mogą się znaleźć informacje o zdrowiu albo o innych osobach. Wpisuj tylko to, czym chcesz się podzielić.",
    "Zgodę możesz wycofać w każdej chwili w „Co wysyłamy do AI”.",
  ],
} as const;

/** Odmowa „Uporządkuj” bez zgody (403 consent_required); pokazuje ją też karta zgody po „Nie teraz”. */
export const CONSENT_REQUIRED_MESSAGE = "Bez zgody nie wysyłamy tekstu do AI. Twój tekst zostaje w polu.";
