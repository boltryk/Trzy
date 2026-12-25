import { defineMiddleware } from "astro:middleware";
import { createClient } from "@/lib/supabase";

// Trasy tylko dla zalogowanych. Dopasowanie całej ścieżki albo podścieżki ("/dzisiaj", "/dzisiaj/…"),
// a nie samego prefiksu: "/".startsWith przechwyciłby /auth/* i /api/auth/*, a "/dzisiajowy" pasowałby do "/dzisiaj".
const PROTECTED_ROUTES = ["/", "/dzisiaj", "/historia", "/zgoda", "/ustawienia"];

const isProtected = (pathname: string) =>
  PROTECTED_ROUTES.some((route) => pathname === route || (route !== "/" && pathname.startsWith(`${route}/`)));

export const onRequest = defineMiddleware(async (context, next) => {
  const supabase = createClient(context.request.headers, context.cookies);

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    context.locals.user = user ?? null;
  } else {
    context.locals.user = null;
  }

  if (isProtected(context.url.pathname) && !context.locals.user) {
    return context.redirect("/auth/signin");
  }

  return next();
});
