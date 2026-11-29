import { render, screen, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { InvoiceProductsContext } from "../../context/InvoiceProductsContext";
import NewInvoice from "../invoices/NewInvoice";
import AuthorizeSale from "../sales/AuthorizeSale";
import AddPaymentMethod from "./AddPaymentMethod";

vi.mock("../../hooks/useClients", () => ({ default: () => ({ clients: [] }) }));

const openPaymentModal = async (user: UserEvent) => {
  await user.click(screen.getByRole("button", { name: "Agregar método de pago" }));
  return screen.getByRole("heading", { name: /valor restante/ });
};

const addCashPayment = async (user: UserEvent, value: string) => {
  const title = await openPaymentModal(user);
  const modal = within(title.parentElement!.parentElement!);
  await user.selectOptions(modal.getByRole("combobox"), "Contado");
  const input = modal.getByPlaceholderText("10.000");
  await user.clear(input);
  await user.type(input, value);
  await user.click(modal.getByRole("button", { name: "Agregar método de pago" }));
};

const closeModal = (user: UserEvent) =>
  user.click(screen.getByRole("button", { name: "Cancelar" }));

describe("saldo pendiente con múltiples métodos de pago", () => {
  it("AuthorizeSale descuenta cada pago y lo devuelve al borrarlo", async () => {
    const user = userEvent.setup();
    render(
      <AuthorizeSale
        sale={{ _id: "1", total: 1000 } as FullSale}
        handleAuthorizeSale={vi.fn()}
        show
        onHide={vi.fn()}
      />,
    );
    await user.selectOptions(screen.getByLabelText("Método de pago"), "Múltiples métodos de pago");

    await addCashPayment(user, "400");
    expect((await openPaymentModal(user)).textContent).toContain("$600,00");
    await closeModal(user);

    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    expect((await openPaymentModal(user)).textContent).toContain("$1.000,00");
  });

  it("pide la tarjeta al agregar un pago con débito", async () => {
    const user = userEvent.setup();
    render(<AddPaymentMethod setPaymentMethods={vi.fn()} paymentsLeftValue={1000} />);
    await openPaymentModal(user);

    await user.selectOptions(screen.getByLabelText("Método de pago"), "Débito");

    expect(screen.queryByLabelText("Tarjeta de débito")).not.toBeNull();
  });

  it("las etiquetas del modal de pago no apuntan a los campos de la ventana de atrás", async () => {
    const user = userEvent.setup();
    render(
      <AuthorizeSale
        sale={{ _id: "1", total: 1000 } as FullSale}
        handleAuthorizeSale={vi.fn()}
        show
        onHide={vi.fn()}
      />,
    );
    await user.selectOptions(screen.getByLabelText("Método de pago"), "Múltiples métodos de pago");
    await openPaymentModal(user);

    const [behind, front] = screen.getAllByLabelText("Método de pago");
    expect(front).toBeDefined();
    expect(front).not.toBe(behind);
  });

  it("NewInvoice conserva lo ya pagado cuando cambian los productos", async () => {
    const product = (price: number, lineId: string) =>
      ({ productId: 1, productName: "Filtro", price, quantity: 1, productSubtotal: price, lineId }) as Product;

    const Harness = () => {
      const [products, setProducts] = useState([product(1000, "a")]);
      return (
        <InvoiceProductsContext.Provider value={{ products, setProducts }}>
          <button onClick={() => setProducts((prev) => [...prev, product(500, "b")])}>
            sumar producto
          </button>
          <NewInvoice />
        </InvoiceProductsContext.Provider>
      );
    };

    const user = userEvent.setup();
    render(<Harness />);
    await user.selectOptions(screen.getByLabelText("Condición de venta"), "Múltiples métodos de pago");

    await addCashPayment(user, "400");
    await user.click(screen.getByRole("button", { name: "sumar producto" }));

    expect((await openPaymentModal(user)).textContent).toContain("$1.100,00");
  });
});
