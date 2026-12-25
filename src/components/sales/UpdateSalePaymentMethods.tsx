import React, { useState } from "react";
import { Button } from "../ui/Button";
import {
  CreditCard,
  DollarSign,
  Save,
  Tag,
  Wallet,
  X,
} from "lucide-react";
import { Modal } from "../ui/Modal";
import { Formik } from "formik";
import { Label } from "../ui/Label";
import { Input } from "../ui/Input";
import { Select } from "../ui/Select";
import { Spinner } from "../ui/Spinner";
import {
  CREDIT_CARDS,
  DEBIT_CARDS,
  SALE_CONDITIONS,
} from "../../constants/const";
import {
  type IUpdateSalePaymentMethod,
  updateSalePaymentMethodSchema,
  validateAuthorizeSale,
} from "../../validators/sale.validators";
import { TAX_CONFIG } from "../../constants/card_tax";
import { toast } from "sonner";
import Swal from "sweetalert2";
import { v4 as uuidv4 } from "uuid";
import { formatPrice } from "../../utils/utils";
import useSales from "../../hooks/useSales";
import AddPaymentMethod from "../payments/AddPaymentMethod";
import MultiplePaymentsTable from "../payments/MultiplePaymentsTable";

interface FormValues {
  total: number;
  method: string;
  creditCard: string;
  debitCard: string;
  paymentsQuantity: string;
}

interface Props {
  sale: FullSaleWithPayments;
  show: boolean;
  onHide: () => void;
}

const roundCurrency = (value: number): number => Math.round(value * 100) / 100;

const parsePaymentString = (paymentStr: string) => {
  const paymentsArray = (paymentStr || "")
    .split("-")
    .map((item) => item.trim());
  const [method = "", secondParam = "", thirdParam = ""] = paymentsArray;

  return {
    method,
    creditCard: method === "Crédito" ? secondParam : "",
    debitCard: method === "Débito" ? secondParam : "",
    paymentsQuantity:
      method === "Crédito" ? thirdParam.split(" ")[0] || "1" : "1",
  };
};

// Pre-carga el desglose guardado cuando la venta ya tiene múltiples métodos de pago
const parseSalePaymentMethods = (
  sale: FullSaleWithPayments,
): PaymentMethods[] => {
  if (!sale?.paymentMethods?.length) return [];

  return sale.paymentMethods.map((pm) => {
    const parsed = parsePaymentString(pm.payment);
    return {
      id: pm._id || uuidv4(),
      method: parsed.method,
      creditCard: parsed.creditCard,
      debitCard: parsed.debitCard,
      paymentsQuantity: parsed.paymentsQuantity,
      valueToPay: pm.total.toString(),
      valueWithInterest: pm.totalWithInterest,
    };
  });
};

// Interés según la tarjeta y las cuotas (TAX_CONFIG). Sin crédito no hay interés.
// undefined: la combinación no existe o todavía no se eligió la tarjeta
const getInterest = (values: {
  method: string;
  creditCard?: string;
  paymentsQuantity: string;
}): number | undefined => {
  if (values.method !== "Crédito") return 0;
  const payments = isNaN(Number(values.paymentsQuantity))
    ? values.paymentsQuantity.toUpperCase()
    : Number(values.paymentsQuantity);
  return TAX_CONFIG[values.creditCard ?? ""]?.[payments];
};

const formatInterest = (interest: number): string =>
  `${Number((interest * 100).toFixed(2))}%`;

const UpdateSalePaymentMethods: React.FC<Props> = ({ sale, show, onHide }) => {
  const { handleUpdatePaymentMethod, loadingAuthorize } = useSales();

  const [paymentMethods, setPaymentMethods] = useState(() =>
    parsePaymentString(sale?.payments || ""),
  );
  const [multiplePaymentMethods, setMultiplePaymentMethods] = useState<
    PaymentMethods[]
  >(() => parseSalePaymentMethods(sale));

  const paymentsLeftValue = roundCurrency(
    multiplePaymentMethods.reduce(
      (left, paymentMethod) => left - Number(paymentMethod.valueToPay),
      sale.total,
    ),
  );
  const multiplePaymentsTotal = roundCurrency(
    multiplePaymentMethods.reduce(
      (total, paymentMethod) => total + Number(paymentMethod.valueWithInterest),
      0,
    ),
  );

  const handleDeletePaymentMethod = (id: string) => {
    setMultiplePaymentMethods((prev) =>
      prev.filter((paymentMethod) => paymentMethod.id !== id),
    );
  };

  const handleSubmit = (values: IUpdateSalePaymentMethod) => {
    if (values.method === "Múltiples métodos de pago") {
      if (multiplePaymentMethods.length === 0 || paymentsLeftValue > 0.01) {
        toast.error(
          "Aún no se ha alcanzado el total del presupuesto, por favor agregue otro método de pago o modifique el valor a pagar",
        );
        return;
      }

      if (paymentsLeftValue < -0.01) {
        toast.error(
          "La suma de los métodos de pago supera el total del presupuesto",
        );
        return;
      }

      Swal.fire({
        title:
          "¿Estás seguro de modificar el método de pago de este presupuesto?",
        text: `Subtotal: $${formatPrice(values.total)} - Valor total con interés: $${formatPrice(multiplePaymentsTotal)}`,
        icon: "info",
        showCancelButton: true,
        confirmButtonColor: "#05b000",
        cancelButtonColor: "#d33",
        confirmButtonText: "Si, guardar cambios",
        cancelButtonText: "Cancelar",
      }).then((result) => {
        if (result.isConfirmed) {
          handleUpdatePaymentMethod(sale._id, {
            ...values,
            creditCard: "",
            debitCard: "",
            paymentsQuantity: "1",
            totalWithInterest: multiplePaymentsTotal,
            payments: multiplePaymentMethods.map((payment) => ({
              ...payment,
              paymentsQuantity: payment.paymentsQuantity.toUpperCase(),
            })),
          }).then((res) => {
            if (!res) return;
            onHide();
            setPaymentMethods({
              method: values.method,
              creditCard: "",
              debitCard: "",
              paymentsQuantity: "1",
            });
          });
        }
      });
      return;
    }

    const errors = validateAuthorizeSale(values, values.total);

    if (errors) {
      toast.error(errors);
      return;
    }

    const interest = getInterest(values);
    if (interest === undefined) {
      toast.error(
        `No existen ${values.paymentsQuantity} cuotas para la tarjeta ${values.creditCard}`,
      );
      return;
    }

    // El total de la venta no se edita: solo cambia lo que se cobra según el interés
    const totalWithInterest = values.total + values.total * interest;

    Swal.fire({
      title:
        "¿Estás seguro de modificar el método de pago de este presupuesto?",
      text: `Interés: ${formatInterest(interest)} - Valor total: $${formatPrice(totalWithInterest)}`,
      icon: "info",
      showCancelButton: true,
      confirmButtonColor: "#05b000",
      cancelButtonColor: "#d33",
      confirmButtonText: "Si, guardar cambios",
      cancelButtonText: "Cancelar",
    }).then((result) => {
      if (result.isConfirmed) {
        handleUpdatePaymentMethod(sale._id, {
          ...values,
          paymentsQuantity: values.paymentsQuantity.toUpperCase(),
          totalWithInterest,
        }).then((res) => {
          if (!res) return;
          onHide();
          setPaymentMethods({
            method: values.method,
            creditCard: values.creditCard || "",
            debitCard: values.debitCard || "",
            paymentsQuantity: values.paymentsQuantity || "1",
          });
        });
      }
    });
  };

  return (
    <Modal show={show} onHide={onHide} size="lg" backdrop="static">
      <Modal.Header closeButton>
        <div>
          <Modal.Title>Editar métodos de pago</Modal.Title>
          <small className="text-slate-400">
            Nota: esto no modificará los métodos de pago en el PDF ya generado.
            Sin embargo, sí cambiará los datos a la hora de exportar las ventas
            a Excel.
          </small>
        </div>
      </Modal.Header>
      <Modal.Body>
        <Formik<FormValues>
          validationSchema={updateSalePaymentMethodSchema}
          initialValues={{
            total: sale.total,
            method: paymentMethods.method,
            creditCard: paymentMethods.creditCard,
            debitCard: paymentMethods.debitCard,
            paymentsQuantity: paymentMethods.paymentsQuantity,
          }}
          onSubmit={(values) => handleSubmit(values)}
          enableReinitialize={true}
        >
          {({
            values,
            errors,
            touched,
            handleChange,
            handleSubmit,
            setFieldValue,
          }) => {
            const isMultiple = values.method === "Múltiples métodos de pago";
            const interest = getInterest(values);
            const multipleInterestAmount = roundCurrency(
              multiplePaymentsTotal - values.total,
            );
            return (
              <form onSubmit={handleSubmit}>
                <div className="mb-4">
                  <Label htmlFor="saleTotalWithInterestId">Total a cobrar</Label>
                  <div className="relative mt-1">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                      <DollarSign className="h-4 w-4" />
                    </div>
                    {/* Solo lectura: se calcula con el total de la venta y el interés de la tarjeta */}
                    <Input
                      id="saleTotalWithInterestId"
                      readOnly
                      value={
                        isMultiple
                          ? `$${formatPrice(multiplePaymentsTotal)}`
                          : interest === undefined
                            ? "Elegí la tarjeta y una cantidad de cuotas válida"
                            : `$${formatPrice(values.total + values.total * interest)}`
                      }
                      className="pl-10"
                    />
                  </div>
                  <small className="text-muted-foreground">
                    Total de la venta: ${formatPrice(values.total)}
                    {isMultiple
                      ? paymentsLeftValue > 0.01
                        ? ` · Restante por cubrir: $${formatPrice(paymentsLeftValue)}`
                        : multipleInterestAmount > 0
                          ? ` + $${formatPrice(multipleInterestAmount)} de interés`
                          : ""
                      : interest
                        ? ` + ${formatInterest(interest)} de interés`
                        : ""}
                  </small>
                </div>
                <div className="mb-4">
                  <Label htmlFor="salePaymentMethod">Método de pago</Label>
                  <div className="relative mt-1">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground z-10">
                      <Tag className="h-4 w-4" />
                    </div>
                    <Select
                      id="salePaymentMethod"
                      onChange={(ev) => {
                        handleChange(ev);
                        const nextMethod = ev.target.value;
                        if (nextMethod !== "Crédito") {
                          setFieldValue("creditCard", "");
                          setFieldValue("paymentsQuantity", "1");
                        }
                        if (nextMethod !== "Débito") {
                          setFieldValue("debitCard", "");
                        }
                      }}
                      value={values.method}
                      name="method"
                      error={touched.method && !!errors.method}
                      className="pl-10"
                    >
                      {SALE_CONDITIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </Select>
                  </div>
                  {errors.method && touched.method && (
                    <span className="text-sm text-destructive">
                      {errors.method}
                    </span>
                  )}
                </div>

                {values.method === "Crédito" && (
                  <>
                    <div className="mb-4">
                      <Label htmlFor="creditCardId">Tarjeta de crédito</Label>
                      <div className="relative mt-1">
                        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground z-10">
                          <CreditCard className="h-4 w-4" />
                        </div>
                        <Select
                          id="creditCardId"
                          name="creditCard"
                          value={values.creditCard}
                          onChange={(ev) => {
                            setFieldValue("creditCard", ev.target.value);
                          }}
                          className="pl-10"
                        >
                          <option value="">
                            Tarjeta de crédito no seleccionada
                          </option>
                          {CREDIT_CARDS.map((card) => (
                            <option key={card} value={card}>
                              {card}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>
                    <div className="mb-4">
                      <Label htmlFor="paymentsQuantityId">
                        Cantidad de cuotas
                      </Label>
                      <div className="relative mt-1">
                        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                          <Wallet className="h-4 w-4" />
                        </div>
                        <Input
                          id="paymentsQuantityId"
                          type="text"
                          name="paymentsQuantity"
                          value={values.paymentsQuantity}
                          onChange={handleChange}
                          error={
                            touched.paymentsQuantity &&
                            !!errors.paymentsQuantity
                          }
                          className="pl-10"
                        />
                      </div>
                      {errors.paymentsQuantity && touched.paymentsQuantity && (
                        <span className="text-sm text-destructive">
                          {errors.paymentsQuantity}
                        </span>
                      )}
                    </div>
                  </>
                )}
                {values.method === "Débito" && (
                  <div className="mb-4">
                    <Label htmlFor="debitCardId">Tarjeta de débito</Label>
                    <div className="relative mt-1">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground z-10">
                        <CreditCard className="h-4 w-4" />
                      </div>
                      <Select
                        id="debitCardId"
                        name="debitCard"
                        value={values.debitCard}
                        onChange={handleChange}
                        className="pl-10"
                      >
                        <option value="">
                          Tarjeta de débito no seleccionada
                        </option>
                        {DEBIT_CARDS.map((card) => (
                          <option key={card} value={card}>
                            {card}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>
                )}

                {isMultiple && (
                  <>
                    <div className="flex justify-end mb-4">
                      <AddPaymentMethod
                        setPaymentMethods={setMultiplePaymentMethods}
                        paymentsLeftValue={paymentsLeftValue}
                      />
                    </div>
                    <MultiplePaymentsTable
                      paymentMethods={multiplePaymentMethods}
                      handleDeletePaymentMethod={handleDeletePaymentMethod}
                    />
                  </>
                )}

                <hr className="border-border my-4" />
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" onClick={onHide}>
                    <X className="h-4 w-4" />
                    <span>Cancelar</span>
                  </Button>
                  <Button
                    variant="default"
                    type="submit"
                    disabled={loadingAuthorize}
                  >
                    {loadingAuthorize ? (
                      <>
                        <Spinner size="sm" variant="dark" />
                        <span>Guardando...</span>
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        <span>Guardar cambios</span>
                      </>
                    )}
                  </Button>
                </div>
              </form>
            );
          }}
        </Formik>
      </Modal.Body>
    </Modal>
  );
};

export default UpdateSalePaymentMethods;
