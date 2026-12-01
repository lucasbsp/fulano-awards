import { describe, expect, it, vi } from "vitest";
import {
  activeSkipped,
  createSkippedStore,
  parseSkipped,
  skippedKey,
  toggleSkipped,
} from "@/lib/skipped";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe("parseSkipped", () => {
  it("lê a lista de ids, sem repetir", () => {
    expect(parseSkipped("[3,1,3]")).toEqual([3, 1]);
  });

  it("ignora texto inválido e valores que não são inteiros", () => {
    expect(parseSkipped("")).toEqual([]);
    expect(parseSkipped("{oops")).toEqual([]);
    expect(parseSkipped('{"a":1}')).toEqual([]);
    expect(parseSkipped("null")).toEqual([]);
    expect(parseSkipped('[1,"2",2.5,null,4]')).toEqual([1, 4]);
  });
});

describe("toggleSkipped", () => {
  it("marca e desmarca", () => {
    expect(toggleSkipped([1], 2, true)).toEqual([1, 2]);
    expect(toggleSkipped([1, 2], 1, false)).toEqual([2]);
  });

  it("sem mudança devolve a mesma lista", () => {
    const ids = [1];
    expect(toggleSkipped(ids, 1, true)).toBe(ids);
    expect(toggleSkipped(ids, 2, false)).toBe(ids);
  });
});

describe("activeSkipped", () => {
  const categories = [{ id: 1 }, { id: 2 }, { id: 3 }];

  it("ignora categorias com voto e ids que não existem mais", () => {
    expect([...activeSkipped([1, 2, 99], categories, { 2: 7 }, "open")]).toEqual([1]);
  });

  it("não marca nada fora da votação aberta", () => {
    expect(activeSkipped([1], categories, {}, "closed").size).toBe(0);
    expect(activeSkipped([1], categories, {}, "draft").size).toBe(0);
    expect(activeSkipped([1], categories, {}, undefined).size).toBe(0);
  });
});

describe("createSkippedStore", () => {
  it("grava por edição e avisa quem assina", () => {
    const storage = fakeStorage();
    const store = createSkippedStore(() => storage);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    store.set(5, 1, true);
    store.set(5, 2, true);
    expect(storage.data.get(skippedKey(5))).toBe("[1,2]");
    expect(store.read(6)).toBe("");

    store.set(5, 1, false);
    expect(parseSkipped(store.read(5))).toEqual([2]);
    expect(listener).toHaveBeenCalledTimes(3);

    // Sem mudança não grava nem avisa.
    store.set(5, 1, false);
    expect(listener).toHaveBeenCalledTimes(3);

    unsubscribe();
    store.set(5, 3, true);
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it("recomeça a lista quando o valor gravado é inválido", () => {
    const storage = fakeStorage({ [skippedKey(1)]: "lixo" });
    createSkippedStore(() => storage).set(1, 4, true);
    expect(storage.data.get(skippedKey(1))).toBe("[4]");
  });

  it("guarda na memória quando o armazenamento está bloqueado", () => {
    const store = createSkippedStore(() => {
      throw new Error("SecurityError");
    });
    expect(store.read(1)).toBe("");
    store.set(1, 4, true);
    expect(parseSkipped(store.read(1))).toEqual([4]);
  });

  it("prefere a memória quando só a gravação falha", () => {
    const store = createSkippedStore(() => ({
      getItem: () => "[1]",
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    }));
    store.set(1, 1, false);
    expect(parseSkipped(store.read(1))).toEqual([]);
  });
});
