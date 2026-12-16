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
import { IUpdateSalePaymentMethod, updateSalePaymentMethodSchema } from "../../validators/sale.validators";
import { TAX_CONFIG } from "../../constants/card_tax";
import { toast } from "sonner";
import Swal from "sweetalert2";
import { formatPrice } from "../../utils/utils";
import useSales from "../../hooks/useSales";
import { validateAuthorizeSale } from "../../validators/sale.validators";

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

  const [paymentMethods, setPaymentMethods] = useState(() => {
    const paymentsArray = (sale?.payments || "")
      .split("-")
      .map((item) => item.trim());
    const [method = "", secondParam = "", thirdParam = ""] = paymentsArray;

    const result = {
      method,
      creditCard: method === "Crédito" ? secondParam : "",
      debitCard: method === "Débito" ? secondParam : "",
      paymentsQuantity:
        method === "Crédito" ? thirdParam.split(" ")[0] || "1" : "1",
    };

    return result;
  });

  const handleSubmit = (values: IUpdateSalePaymentMethod) => {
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
        }).then(() => {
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
              Nota: esto no modificará los métodos de pago en el PDF ya
              generado. Sin embargo, si cambiará los datos a la hora de exportar
              las ventas a Excel. Aún NO disponible para modificar ventas con múltiples métodos de pago.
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
              const interest = getInterest(values);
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
                          interest === undefined
                            ? "Elegí la tarjeta y una cantidad de cuotas válida"
                            : `$${formatPrice(values.total + values.total * interest)}`
                        }
                        className="pl-10"
                      />
                    </div>
                    <small className="text-muted-foreground">
                      Total de la venta: ${formatPrice(values.total)}
                      {interest ? ` + ${formatInterest(interest)} de interés` : ""}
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
                        onChange={handleChange}
                        value={values.method}
                        name="method"
                        error={touched.method && !!errors.method}
                        className="pl-10"
                      >
                        {SALE_CONDITIONS.filter((_, index) => index <= 4).map(
                          (option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ),
                        )}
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
                        {errors.paymentsQuantity &&
                          touched.paymentsQuantity && (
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
