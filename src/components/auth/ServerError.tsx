import { CircleAlert } from "lucide-react";

interface ServerErrorProps {
  message?: string | null;
}

// Błąd z serwera w pastelowej brzoskwini, bez czerwieni (reguła 2: brak winy).
export function ServerError({ message }: ServerErrorProps) {
  if (!message) return null;

  return (
    <p className="bg-peach-surface text-peach-ink flex items-center gap-2 rounded-2xl px-4 py-3 text-sm">
      <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}
