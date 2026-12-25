import { StoreError } from "./plan-service";

/**
 * Odczyt, bez którego strona działa dalej: błąd bazy daje `null`, a do logu idzie tylko jego kod (reguła 6).
 * Każdy inny błąd leci dalej, żeby usterka w kodzie nie udawała braku danych.
 */
export async function readOrNull<T>(read: Promise<T>, label: string): Promise<T | null> {
  try {
    return await read;
  } catch (error) {
    if (!(error instanceof StoreError)) throw error;
    // eslint-disable-next-line no-console -- celowy log samego kodu błędu do wrangler tail (reguła 6)
    console.error(label, { code: error.code });
    return null;
  }
}
