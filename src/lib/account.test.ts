import { afterEach, describe, expect, it, vi } from "vitest";

import { ACCOUNT_MESSAGES, deleteAllData, type AccountStore } from "./account";
import { StoreError } from "./plan-service";

class FakeAccount implements AccountStore {
  calls: string[] = [];
  exists = true;
  failDelete = false;
  failSignOut = false;

  deleteAccount() {
    this.calls.push("deleteAccount");
    if (this.failDelete) return Promise.reject(new StoreError("42501"));
    this.exists = false;
    return Promise.resolve();
  }
  signOut() {
    this.calls.push("signOut");
    if (this.failSignOut) return Promise.reject(new Error("AuthApiError"));
    return Promise.resolve();
  }
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("deleteAllData", () => {
  it("200: najpierw usuwa konto, potem wylogowuje", async () => {
    const store = new FakeAccount();
    expect(store.exists).toBe(true); // strażnik: konto było
    expect(await deleteAllData(store)).toEqual({ status: 200, body: { deleted: true } });
    expect(store.calls).toEqual(["deleteAccount", "signOut"]);
    expect(store.exists).toBe(false);
  });

  it("błąd usuwania → 500, bez wylogowania, log samego kodu", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = new FakeAccount();
    store.failDelete = true;
    expect(await deleteAllData(store)).toEqual({ status: 500, body: { error: ACCOUNT_MESSAGES.deleteFailed } });
    expect(store.calls).toEqual(["deleteAccount"]);
    expect(store.exists).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith("account.delete.failed", { code: "42501" });
  });

  it("nieznany błąd usuwania → log z kodem unknown", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = new FakeAccount();
    store.deleteAccount = () => Promise.reject(new Error("treść, której nie wolno logować"));
    expect((await deleteAllData(store)).status).toBe(500);
    expect(warn).toHaveBeenCalledWith("account.delete.failed", { code: "unknown" });
    expect(JSON.stringify(warn.mock.calls)).not.toContain("treść");
  });

  it("błąd wylogowania nie zmienia wyniku → 200", async () => {
    const store = new FakeAccount();
    store.failSignOut = true;
    expect(await deleteAllData(store)).toEqual({ status: 200, body: { deleted: true } });
    expect(store.calls).toEqual(["deleteAccount", "signOut"]);
  });
});
