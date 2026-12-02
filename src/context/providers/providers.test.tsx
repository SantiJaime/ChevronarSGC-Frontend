import { act, renderHook } from "@testing-library/react";
import { type ReactNode, useContext } from "react";
import { describe, expect, it } from "vitest";
import { SalesContext } from "../SalesContext";
import { SessionContext } from "../SessionContext";
import SalesProvider from "./SalesProvider";

describe("cierre de sesión", () => {
  it("descarta los datos del usuario anterior", () => {
    let session = true;
    const wrapper = ({ children }: { children: ReactNode }) => (
      <SessionContext.Provider value={{ session } as SessionContextType}>
        <SalesProvider>{children}</SalesProvider>
      </SessionContext.Provider>
    );
    const { result, rerender } = renderHook(() => useContext(SalesContext)!, { wrapper });

    act(() => result.current.setSales([{} as FullSaleWithPayments]));
    expect(result.current.sales).toHaveLength(1);

    session = false;
    rerender();
    expect(result.current.sales).toHaveLength(0);

    // Al volver a entrar no reaparece nada
    session = true;
    rerender();
    expect(result.current.sales).toHaveLength(0);
  });
});
