import { describe, expect, it } from "vitest";
import { validateInvoice } from "./invoice.validators";
import { addPaymentMethodSchema } from "./payment.validators";
import { validateAuthorizeSale, validateSearchSale } from "./sale.validators";

const client = {} as Client;
const products = [{}] as Product[];

const invoice = (overrides: Partial<InvoiceData> = {}) =>
  ({
    saleCond: "Contado",
    creditCard: "",
    debitCard: "",
    paymentsQuantity: "1",
    ...overrides,
  }) as InvoiceData;

describe("validateInvoice", () => {
  it("exige cliente y al menos un producto", () => {
    expect(validateInvoice(invoice(), null, products, 0)).toMatch(/cliente/);
    expect(validateInvoice(invoice(), client, [], 0)).toMatch(/producto/);
  });

  it("exige tarjeta y cuotas al pagar con tarjeta", () => {
    const credit = invoice({ saleCond: "Crédito" });
    expect(validateInvoice(credit, client, products, 0)).toMatch(/tarjeta/);

    const noQuantity = invoice({ saleCond: "Débito", debitCard: "Visa", paymentsQuantity: "" });
    expect(validateInvoice(noQuantity, client, products, 0)).toMatch(/cuotas/);
  });

  it("rechaza cuotas que la tarjeta de crédito no ofrece", () => {
    const valid = (creditCard: string, paymentsQuantity: string) =>
      validateInvoice(invoice({ saleCond: "Crédito", creditCard, paymentsQuantity }), client, products, 0);
    expect(valid("Visa", "6")).toBeNull();
    expect(valid("Naranja", "z")).toBeNull();
    expect(valid("Visa", "4")).toMatch(/No existen 4 cuotas/);
    expect(valid("Sol", "1")).toMatch(/No existen/);
  });

  it("con múltiples métodos exige que el saldo quede en cero", () => {
    const multiple = invoice({ saleCond: "Múltiples métodos de pago" });
    expect(validateInvoice(multiple, client, products, 100)).not.toBeNull();
    expect(validateInvoice(multiple, client, products, -100)).not.toBeNull();
    expect(validateInvoice(multiple, client, products, 0)).toBeNull();
  });

  it("limpia los datos de tarjeta al pagar de contado", () => {
    const values = invoice({ creditCard: "Visa", paymentsQuantity: "6" });
    expect(validateInvoice(values, client, products, 0)).toBeNull();
    expect(values).toMatchObject({ creditCard: "", paymentsQuantity: "1" });
  });
});

describe("validadores de ventas y pagos", () => {
  const sale = { method: "Múltiples métodos de pago", paymentsQuantity: "1" };

  it("no autoriza si los pagos no llegan al total", () => {
    expect(validateAuthorizeSale(sale, 1000, 0)).toMatch(/total/);
    expect(validateAuthorizeSale(sale, 1000, 999)).toMatch(/total/);
    expect(validateAuthorizeSale(sale, 1000, 1000)).toBeNull();
  });

  it("exige las dos fechas y en orden", () => {
    const search = { authorized: "true" };
    expect(validateSearchSale({ ...search, fromDate: "2026-01-01" })).not.toBeNull();
    expect(
      validateSearchSale({ ...search, fromDate: "2026-02-01", toDate: "2026-01-01" }),
    ).not.toBeNull();
    expect(
      validateSearchSale({ ...search, fromDate: "2026-01-01", toDate: "2026-02-01" }),
    ).toBeNull();
  });

  it("solo acepta de 1 a 6 cuotas o Z", () => {
    const isValid = (paymentsQuantity: string) =>
      addPaymentMethodSchema.isValidSync({ method: "Crédito", valueToPay: "10", paymentsQuantity });

    expect(["1", "6", "z", "Z"].every(isValid)).toBe(true);
    expect(["0", "7", "12", ""].some(isValid)).toBe(false);
  });
});
