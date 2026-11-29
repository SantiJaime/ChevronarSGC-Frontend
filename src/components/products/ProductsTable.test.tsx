import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { searchProducts } from "../../helpers/productsQueries";
import ProductsTable from "./ProductsTable";

vi.mock("../../helpers/productsQueries");

const response = (productName: string) =>
  ({
    msg: "",
    products: [{ _id: productName, productId: 1, productName, price: 1, stock: 1 }],
  }) as unknown as Awaited<ReturnType<typeof searchProducts>>;

describe("ProductsTable", () => {
  it("ignora la respuesta atrasada de una búsqueda anterior", async () => {
    const pending: Record<string, (value: Awaited<ReturnType<typeof searchProducts>>) => void> = {};
    vi.mocked(searchProducts).mockImplementation(
      (term) => new Promise((resolve) => (pending[term] = resolve)),
    );

    const user = userEvent.setup();
    render(<ProductsTable />);
    const input = screen.getByPlaceholderText(/Buscar por código/);

    await user.type(input, "fil");
    await waitFor(() => expect(pending.fil).toBeDefined());
    await user.type(input, "tro");
    await waitFor(() => expect(pending.filtro).toBeDefined());

    await act(async () => pending.filtro(response("Filtro de aceite")));
    await act(async () => pending.fil(response("Resultado viejo")));

    expect(screen.queryByText("Filtro de aceite")).not.toBeNull();
    expect(screen.queryByText("Resultado viejo")).toBeNull();
  });
});
