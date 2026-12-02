// @vitest-environment node
/**
 * Espaço do navegador: pedir o modo permanente (o navegador não apaga os projetos
 * quando o disco enche) e mostrar o quanto é usado.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { lerArmazenamento, pedirArmazenamentoPermanente, tamanho } from "../../src/lib/db/armazenamento";

afterEach(() => vi.unstubAllGlobals());

const comStorage = (storage: Partial<StorageManager>) => vi.stubGlobal("navigator", { storage });

describe("armazenamento", () => {
  it("pede o modo permanente só se ainda não tem", async () => {
    const persist = vi.fn(async () => true);
    comStorage({ persisted: async () => false, persist });
    expect(await pedirArmazenamentoPermanente()).toBe(true);
    expect(persist).toHaveBeenCalledTimes(1);

    const outro = vi.fn(async () => true);
    comStorage({ persisted: async () => true, persist: outro });
    expect(await pedirArmazenamentoPermanente()).toBe(true);
    expect(outro).not.toHaveBeenCalled();
  });

  it("navegador sem o recurso ou que recusa: segue sem erro", async () => {
    comStorage({});
    expect(await pedirArmazenamentoPermanente()).toBe(false);
    expect(await lerArmazenamento()).toBeNull();
    comStorage({ persisted: async () => false, persist: async () => Promise.reject(new Error("não")) });
    expect(await pedirArmazenamentoPermanente()).toBe(false);
  });

  it("lê usado e livre", async () => {
    comStorage({ persisted: async () => true, estimate: async () => ({ usage: 50 * 1024 ** 2, quota: 2 * 1024 ** 3 }) });
    expect(await lerArmazenamento()).toEqual({ permanente: true, usadoBytes: 50 * 1024 ** 2, livreBytes: 2 * 1024 ** 3 - 50 * 1024 ** 2 });
  });

  it("tamanho em MB ou GB, em português", () => {
    expect(tamanho(1.25 * 1024 ** 2)).toBe("1,3 MB");
    expect(tamanho(1.5 * 1024 ** 3)).toBe("1,5 GB");
  });
});
