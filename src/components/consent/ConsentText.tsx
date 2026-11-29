import { CONSENT_TEXT } from "@/lib/consent-text";

// Treść zgody (S-09) w jednym miejscu dla karty w DumpFlow i strony /zgoda. Tekst pochodzi wyłącznie
// z CONSENT_TEXT, więc to, co widzi użytkownik, zawsze odpowiada CONSENT_VERSION.

export default function ConsentText({ headingId }: { headingId?: string }) {
  return (
    <div className="flex flex-col gap-3">
      <h2 id={headingId} className="text-lg font-semibold">
        {CONSENT_TEXT.heading}
      </h2>
      <p>{CONSENT_TEXT.intro}</p>
      <ul className="flex list-disc flex-col gap-1 pl-5">
        {CONSENT_TEXT.sent.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {CONSENT_TEXT.paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </div>
  );
}
