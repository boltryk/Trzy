// Jedno źródło statusów, między którymi użytkownik przełącza pozycję (F5 z S-04).
// Bez importów (także bez zod), żeby wyspa /dzisiaj nie wciągała walidatora, a typy się nie rozjechały.
// dismissed i archived nie są tu celowo: tych statusów odhaczanie nie zmienia.

export const SWITCHABLE_STATUSES = ["active", "done"] as const;

export type ItemStatus = (typeof SWITCHABLE_STATUSES)[number];
