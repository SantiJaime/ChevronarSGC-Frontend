import { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest, fetchCurrentUser, onSessionExpired } from "./authQueries";
import { api } from "./axiosClient";

// Reemplaza la red: cada pedido responde con el status y cuerpo que indique `handler`
const mockServer = (handler: (url: string) => [number, unknown]) => {
  const calls: string[] = [];
  api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = config.url as string;
    calls.push(url);
    const [status, data] = handler(url);
    const response = { status, data, statusText: "", headers: {}, config };
    if (status >= 400) {
      throw new AxiosError("error", "ERR_BAD_REQUEST", config, null, response);
    }
    return response;
  };
  return calls;
};

const originalAdapter = api.defaults.adapter;
afterEach(() => {
  api.defaults.adapter = originalAdapter;
});

describe("apiRequest", () => {
  it("renueva la sesión una sola vez para pedidos concurrentes y reintenta", async () => {
    let refreshed = false;
    const calls = mockServer((url) => {
      if (url === "/users/refresh-token") {
        refreshed = true;
        return [200, {}];
      }
      return refreshed ? [200, { url }] : [401, {}];
    });

    await expect(Promise.all([apiRequest("/a"), apiRequest("/b")])).resolves.toEqual([
      { url: "/a" },
      { url: "/b" },
    ]);
    expect(calls.filter((url) => url === "/users/refresh-token")).toHaveLength(1);
  });

  it("avisa que la sesión venció si no se puede renovar", async () => {
    mockServer(() => [401, {}]);
    const listener = vi.fn();
    const unsubscribe = onSessionExpired(listener);

    await expect(apiRequest("/a")).rejects.toMatchObject({
      error: expect.stringContaining("sesión expiró"),
    });
    expect(listener).toHaveBeenCalledOnce();
    unsubscribe();
  });

  it("propaga el error del backend y traduce una respuesta sin JSON", async () => {
    mockServer((url) =>
      url === "/a" ? [422, { status: "fail", error: "Dato inválido" }] : [502, "<html>"],
    );

    await expect(apiRequest("/a")).rejects.toEqual({ status: "fail", error: "Dato inválido" });
    await expect(apiRequest("/b")).rejects.toMatchObject({
      error: expect.stringContaining("502"),
    });
  });

  it("fetchCurrentUser devuelve null sin sesión", async () => {
    mockServer(() => [401, {}]);
    await expect(fetchCurrentUser()).resolves.toBeNull();
  });
});
