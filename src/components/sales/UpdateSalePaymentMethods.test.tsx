import { render, screen, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Swal from "sweetalert2";
import { toast } from "sonner";
import UpdateSalePaymentMethods from "./UpdateSalePaymentMethods";

const mockHandleUpdatePaymentMethod = vi.fn();

vi.mock("../../hooks/useSales", () => ({
  default: () => ({
    handleUpdatePaymentMethod: mockHandleUpdatePaymentMethod,
    loadingAuthorize: false,
  }),
}));

vi.mock("sweetalert2", () => ({
  default: {
    fire: vi.fn(),
  },
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

const baseSale: FullSaleWithPayments = {
  _id: "sale-1",
  clientName: "Juan Pérez",
  sellerId: 1,
  saleNumber: 42,
  date: "2026-01-10",
  authorized: true,
  products: [],
  total: 1000,
  totalWithInterest: 1000,
  payments: "Contado",
  paymentMethodId: 1,
  paymentMethods: [],
};

const openAddPaymentModal = async (user: UserEvent) => {
  await user.click(
    screen.getByRole("button", { name: "Agregar método de pago" }),
  );
  const title = screen.getByRole("heading", { name: /valor restante/ });
  return { title, modal: within(title.parentElement!.parentElement!) };
};

describe("UpdateSalePaymentMethods con múltiples métodos de pago", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHandleUpdatePaymentMethod.mockResolvedValue({
      msg: "ok",
      sale: baseSale,
    });
    vi.mocked(Swal.fire).mockResolvedValue({
      isConfirmed: true,
      isDenied: false,
      isDismissed: false,
    });
  });

  it("permite cambiar a múltiples métodos de pago, calcula el total con interés y envía el desglose", async () => {
    const user = userEvent.setup();
    const onHide = vi.fn();

    render(
      <UpdateSalePaymentMethods sale={baseSale} show onHide={onHide} />,
    );

    await user.selectOptions(
      screen.getByLabelText("Método de pago"),
      "Múltiples métodos de pago",
    );

    // 1. Agrega $400 en efectivo
    const first = await openAddPaymentModal(user);
    expect(first.title.textContent).toContain("$1.000,00");
    await user.selectOptions(first.modal.getByLabelText("Método de pago"), "Contado");
    const firstValueInput = first.modal.getByPlaceholderText("10.000");
    await user.clear(firstValueInput);
    await user.type(firstValueInput, "400");
    await user.click(
      first.modal.getByRole("button", { name: "Agregar método de pago" }),
    );

    // 2. Agrega los $600 restantes con Crédito Visa 3 cuotas (+10% = $660)
    const second = await openAddPaymentModal(user);
    expect(second.title.textContent).toContain("$600,00");
    await user.selectOptions(second.modal.getByLabelText("Método de pago"), "Crédito");
    await user.selectOptions(second.modal.getByLabelText("Tarjeta de crédito"), "Visa");
    const qtyInput = second.modal.getByLabelText("Cantidad de cuotas");
    await user.clear(qtyInput);
    await user.type(qtyInput, "3");
    await user.click(
      second.modal.getByRole("button", { name: "Agregar método de pago" }),
    );

    const totalInput = screen.getByLabelText("Total a cobrar") as HTMLInputElement;
    expect(totalInput.value).toBe("$1.060,00");

    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(Swal.fire).toHaveBeenCalledTimes(1);
    expect(mockHandleUpdatePaymentMethod).toHaveBeenCalledWith(
      "sale-1",
      expect.objectContaining({
        method: "Múltiples métodos de pago",
        total: 1000,
        totalWithInterest: 1060,
        paymentsQuantity: "1",
        payments: [
          expect.objectContaining({
            method: "Contado",
            valueToPay: "400",
            valueWithInterest: 400,
          }),
          expect.objectContaining({
            method: "Crédito",
            creditCard: "Visa",
            paymentsQuantity: "3",
            valueToPay: "600",
            valueWithInterest: 660,
          }),
        ],
      }),
    );
    expect(onHide).toHaveBeenCalledTimes(1);
  });

  it("bloquea el guardado si el desglose no cubre el total de la venta", async () => {
    const user = userEvent.setup();

    render(
      <UpdateSalePaymentMethods sale={baseSale} show onHide={vi.fn()} />,
    );

    await user.selectOptions(
      screen.getByLabelText("Método de pago"),
      "Múltiples métodos de pago",
    );

    // Sin ningún pago cargado
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(toast.error).toHaveBeenCalled();
    expect(Swal.fire).not.toHaveBeenCalled();
    expect(mockHandleUpdatePaymentMethod).not.toHaveBeenCalled();

    // Con un pago parcial con interés cuyo total con interés supera el subtotal pero deja saldo pendiente
    const first = await openAddPaymentModal(user);
    await user.selectOptions(first.modal.getByLabelText("Método de pago"), "Crédito");
    await user.selectOptions(first.modal.getByLabelText("Tarjeta de crédito"), "Visa");
    const qtyInput = first.modal.getByLabelText("Cantidad de cuotas");
    await user.clear(qtyInput);
    await user.type(qtyInput, "6"); // +20%: 900 -> 1080
    const valueInput = first.modal.getByPlaceholderText("10.000");
    await user.clear(valueInput);
    await user.type(valueInput, "900");
    await user.click(
      first.modal.getByRole("button", { name: "Agregar método de pago" }),
    );

    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(toast.error).toHaveBeenCalledTimes(2);
    expect(Swal.fire).not.toHaveBeenCalled();
    expect(mockHandleUpdatePaymentMethod).not.toHaveBeenCalled();
  });

  it("pre-carga los pagos existentes cuando la venta ya tiene múltiples métodos y permite editarlos", async () => {
    const user = userEvent.setup();
    const multipleSale: FullSaleWithPayments = {
      ...baseSale,
      payments: "Múltiples métodos de pago",
      paymentMethodId: 5,
      totalWithInterest: 1060,
      paymentMethods: [
        {
          _id: "pm-1",
          paymentMethodId: 1,
          payment: "Contado",
          total: 400,
          totalWithInterest: 400,
        },
        {
          _id: "pm-2",
          paymentMethodId: 2,
          payment: "Crédito - Visa - 3 cuotas",
          total: 600,
          totalWithInterest: 660,
        },
      ],
    };

    render(
      <UpdateSalePaymentMethods sale={multipleSale} show onHide={vi.fn()} />,
    );

    const totalInput = screen.getByLabelText("Total a cobrar") as HTMLInputElement;
    expect(totalInput.value).toBe("$1.060,00");
    expect(screen.getByText("$400,00")).toBeDefined();
    expect(screen.getByText("$660,00")).toBeDefined();

    // Elimina el segundo pago (crédito $600) y verifica que el restante vuelva a $600
    const deleteButtons = screen.getAllByRole("button", { name: "Eliminar" });
    await user.click(deleteButtons[1]);

    const addModal = await openAddPaymentModal(user);
    expect(addModal.title.textContent).toContain("$600,00");
  });
});
