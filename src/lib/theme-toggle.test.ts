import { beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_KEY } from "./theme";

// Minimalne atrapy dokumentu i okna: tylko to, czego używa initThemeToggle (środowisko testów to node, bez DOM).
interface FakeButton {
  dataset: { themeChoice: string };
  attrs: Record<string, string>;
  setAttribute: (name: string, value: string) => void;
  addEventListener: (type: string, listener: () => void) => void;
  click: () => void;
}

function fakeButton(choice: string): FakeButton {
  let onClick: (() => void) | undefined;
  const button: FakeButton = {
    dataset: { themeChoice: choice },
    attrs: {},
    setAttribute: (name, value) => {
      button.attrs[name] = value;
    },
    addEventListener: (_type, listener) => {
      onClick = listener;
    },
    click: () => onClick?.(),
  };
  return button;
}

function setup(storage: "working" | "throwing", systemDark: boolean) {
  const store = new Map<string, string>();
  const classes = new Set<string>();
  const buttons = [fakeButton("light"), fakeButton("dark")];
  let onSystemChange: (() => void) | undefined;
  const media = {
    matches: systemDark,
    addEventListener: (_type: string, listener: () => void) => {
      onSystemChange = listener;
    },
  };
  const localStorage =
    storage === "working"
      ? {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => store.set(key, value),
        }
      : {
          getItem: () => {
            throw new Error("SecurityError");
          },
          setItem: () => {
            throw new Error("SecurityError");
          },
        };
  const doc = {
    querySelectorAll: () => buttons,
    documentElement: {
      classList: {
        toggle: (name: string, force: boolean) => {
          if (force) classes.add(name);
          else classes.delete(name);
          return force;
        },
      },
    },
  } as unknown as Document;
  const win = { matchMedia: () => media, localStorage } as unknown as Window;
  const changeSystem = (dark: boolean) => {
    media.matches = dark;
    onSystemChange?.();
  };
  const pressed = () => buttons.filter((b) => b.attrs["aria-pressed"] === "true").map((b) => b.dataset.themeChoice);
  return { doc, win, store, classes, buttons, changeSystem, pressed };
}

// Wybór bez localStorage żyje w zmiennej modułu: każdy test dostaje świeży moduł.
async function loadInit() {
  vi.resetModules();
  const { initThemeToggle } = await import("./theme-toggle");
  return initThemeToggle;
}

describe("initThemeToggle", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("kliknięcie zapisuje wybór w localStorage i ustawia klasę dark", async () => {
    const initThemeToggle = await loadInit();
    const t = setup("working", false);
    initThemeToggle(t.doc, t.win);
    expect(t.classes.has("dark")).toBe(false);

    t.buttons[1].click();

    expect(t.store.get(THEME_KEY)).toBe("dark");
    expect(t.classes.has("dark")).toBe(true);
    expect(t.pressed()).toEqual(["dark"]);
  });

  it("bez localStorage wybór z kliknięcia przetrwa zmianę motywu urządzenia", async () => {
    const initThemeToggle = await loadInit();
    const t = setup("throwing", false);
    initThemeToggle(t.doc, t.win);

    t.buttons[1].click();
    expect(t.classes.has("dark")).toBe(true);

    t.changeSystem(false);
    expect(t.classes.has("dark")).toBe(true);
    expect(t.pressed()).toEqual(["dark"]);
  });

  it("bez wyboru zmiana motywu urządzenia przestawia motyw", async () => {
    const initThemeToggle = await loadInit();
    const t = setup("working", false);
    initThemeToggle(t.doc, t.win);
    expect(t.pressed()).toEqual(["light"]);

    t.changeSystem(true);

    expect(t.classes.has("dark")).toBe(true);
    expect(t.pressed()).toEqual(["dark"]);
  });
});
