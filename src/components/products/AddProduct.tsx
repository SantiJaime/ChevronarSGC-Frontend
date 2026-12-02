import { useEffect, useRef, useState } from "react";
import { useFormik } from "formik";
import { addProductSchema, IAddProduct } from "../../validators/product.validators";
import { toast } from "sonner";
import { NumericFormat } from "react-number-format";
import useProducts from "../../hooks/useProducts";
import useBarcodeScanner from "../../hooks/useBarcodeScanner";
import { newLineId } from "../../utils/productLines";
import useInvoiceProducts from "../../hooks/useInvoiceProducts";
import { formatPrice } from "../../utils/utils";
import Swal from "sweetalert2";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Label } from "../ui/Label";
import { Spinner } from "../ui/Spinner";
import { Badge } from "../ui/Badge";
import { Dropdown } from "../ui/Dropdown";
import { Tag, DollarSign, ShoppingCart, Barcode, X } from "lucide-react";

interface Props {
  setEditProducts?: React.Dispatch<React.SetStateAction<Product[]>>;
}

const NAME_SEARCH_DEBOUNCE_MS = 500;

const AddProduct: React.FC<Props> = ({ setEditProducts }) => {
  const [show, setShow] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [product, setProduct] = useState<ProductInDb | null>(null);
  const [unlinkedBarcode, setUnlinkedBarcode] = useState<string | null>(null);
  const [filteredProducts, setFilteredProducts] = useState<ProductInDb[]>([]);
  const isSelectingProduct = useRef(false);
  // Identifica la última búsqueda: las respuestas de búsquedas anteriores se descartan
  const searchIdRef = useRef(0);
  const nameSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scanInFlightRef = useRef(false);

  const {
    handleSearchProducts,
    handleFindByBarcode,
    loadingProducts,
    handleAddBarcode,
  } = useProducts();
  const { setProducts } = useInvoiceProducts();

  const handleClose = () => {
    setShow(false);
    setSearchTerm("");
    setFilteredProducts([]);
    setProduct(null);
    resetForm();
  };
  const handleShow = () => setShow(true);

  const formik = useFormik({
    initialValues: {
      quantity: 1,
      price: product?.price ?? 0,
    },
    validationSchema: addProductSchema,
    onSubmit: (values) => {
      addProduct(values);
    },
  });

  const {
    values,
    handleChange,
    handleSubmit,
    setFieldValue,
    errors,
    touched,
    resetForm,
  } = formik;

  useEffect(() => {
    if (product) {
      setFieldValue("price", product.price);
    }
  }, [product, setFieldValue]);

  useEffect(() => {
    if (isSelectingProduct.current) {
      isSelectingProduct.current = false;
      return;
    }
    const term = searchTerm.trim();

    if (term.length < 3) return;

    const timer = setTimeout(async () => {
      const searchId = ++searchIdRef.current;
      const products = await handleSearchProducts(term);
      // Si mientras tanto hubo otra búsqueda (otro texto o un escaneo), se descarta
      if (searchId !== searchIdRef.current) return;

      setFilteredProducts(products);

      if (products.length === 0) {
        toast.info("No se encontraron productos para la busqueda ingresada");
      }
    }, NAME_SEARCH_DEBOUNCE_MS);
    nameSearchTimerRef.current = timer;

    return () => clearTimeout(timer);
  }, [searchTerm, handleSearchProducts]);

  // Cambia el texto del buscador sin disparar la búsqueda por nombre
  const setSearchTermSilently = (value: string) => {
    if (value === searchTerm) return;
    isSelectingProduct.current = true;
    setSearchTerm(value);
  };

  const addProduct = (values: IAddProduct) => {
    if (product === null) {
      toast.error("Debes seleccionar un producto en el buscador");
      return;
    }

    const finalProduct = {
      ...product,
      quantity: values.quantity,
      price: values.price,
      productSubtotal: values.quantity * values.price,
      lineId: newLineId(),
    };

    if (setEditProducts) {
      setEditProducts((prevProducts) => [...prevProducts, finalProduct]);
    } else {
      setProducts((prevProducts) => [...prevProducts, finalProduct]);
    }
    setProduct(null);
    setSearchTerm("");
    resetForm();
    handleClose();
  };

  const handleInputChange = (value: string) => {
    setSearchTerm(value);
    setProduct(null);
    if (value.trim().length < 3) setFilteredProducts([]);
  };

  // allowLinking = false cuando el producto se eligió escaneando su propio código:
  // no corresponde ofrecer vincularle un código pendiente anterior
  const handleSelect = async (selectedProduct: ProductInDb, allowLinking = true) => {
    if (unlinkedBarcode && allowLinking) {
      Swal.fire({
        title: `¿Deseas vincular el código de barras ${unlinkedBarcode} al producto "${selectedProduct.productName}"?`,
        text: "Esta acción no se puede deshacer",
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#05b000",
        cancelButtonColor: "#d33",
        confirmButtonText: "Si, vincular",
        cancelButtonText: "Cancelar",
      }).then(async (result) => {
        if (result.isConfirmed) {
          await handleAddBarcode(selectedProduct._id, unlinkedBarcode);
          setUnlinkedBarcode(null);
        }
      });
    }
    setProduct({ ...selectedProduct });
    setSearchTermSilently(
      `${selectedProduct.productName} - $${formatPrice(selectedProduct.price)}`,
    );
    setFilteredProducts([]);
  };

  const handleBarcodeScan = async (code: string) => {
    // Algunos lectores envían dos "Enter" seguidos: se ignora el segundo
    if (scanInFlightRef.current) return;

    // El escaneo reemplaza a cualquier búsqueda por nombre pendiente o en curso
    if (nameSearchTimerRef.current) clearTimeout(nameSearchTimerRef.current);
    const searchId = ++searchIdRef.current;

    scanInFlightRef.current = true;
    try {
      const matches = await handleFindByBarcode(code);
      if (matches === null || searchId !== searchIdRef.current) return;

      if (matches.length === 1) {
        setUnlinkedBarcode(null);
        handleSelect(matches[0], false);
        return;
      }

      if (matches.length > 1) {
        setProduct(null);
        setSearchTermSilently(code);
        setFilteredProducts(matches);
        toast.info(
          `Hay ${matches.length} productos con el código ${code}. Elegí el correcto de la lista`,
        );
        return;
      }

      // Código desconocido: nunca se elige un producto "parecido"
      setProduct(null);
      setFilteredProducts([]);
      setUnlinkedBarcode(code);
      setSearchTermSilently("");
      toast.info(
        `Código ${code} sin vincular. Busque el producto manualmente para vincularlo.`,
      );
    } finally {
      scanInFlightRef.current = false;
    }
  };

  const handleKeyDown = useBarcodeScanner({
    onScan: (code) => void handleBarcodeScan(code),
    // Enter escrito a mano: elige el primer resultado de la lista visible
    onManualEnter: () => {
      if (!product && !loadingProducts && filteredProducts.length > 0) {
        handleSelect(filteredProducts[0]);
      }
    },
  });

  return (
    <>
      <Button variant="success" onClick={handleShow}>
        Agregar producto
      </Button>

      <Modal show={show} onHide={handleClose} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Agregar un producto</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="flex flex-col">
            <div className="mb-4 relative">
              <Label htmlFor="productSearchId">
                Buscar producto o escanear código
              </Label>
              <div className="relative mt-1">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  <Tag className="h-4 w-4" />
                </div>
                <Input
                  id="productSearchId"
                  type="text"
                  placeholder="Escriba el nombre del producto (al menos 3 caracteres) o escanee el código de barras..."
                  value={searchTerm}
                  autoComplete="off"
                  autoFocus
                  onChange={(ev) => handleInputChange(ev.target.value)}
                  onKeyDown={handleKeyDown}
                  className="pl-10"
                />
              </div>
              {loadingProducts && (
                <div className="mt-2 flex items-center gap-2">
                  <Spinner size="sm" />
                  <span className="text-sm">Buscando productos...</span>
                </div>
              )}

              <Dropdown.Menu
                show={
                  filteredProducts.length > 0 && !loadingProducts && !product
                }
                className="mt-1"
              >
                {filteredProducts.map((prod) => (
                  <Dropdown.Item
                    key={prod.productId}
                    onClick={() => handleSelect(prod)}
                  >
                    {prod.productName} - ${formatPrice(prod.price)}
                  </Dropdown.Item>
                ))}
              </Dropdown.Menu>
            </div>

            {product && (
              <div className="mb-4">
                <Label htmlFor="priceId">Precio unitario</Label>
                <div className="relative mt-1">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                    <DollarSign className="h-4 w-4" />
                  </div>
                  <NumericFormat
                    id="priceId"
                    thousandSeparator="."
                    decimalSeparator=","
                    decimalScale={2}
                    prefix="$"
                    name="price"
                    placeholder="10.000"
                    value={values.price}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleSubmit();
                      }
                    }}
                    onValueChange={({ value }) => {
                      const numberValue = Number(value);
                      if (
                        (product.productId === 11903 ||
                          product.productId === 11904) &&
                        numberValue > 0
                      ) {
                        setFieldValue("price", numberValue * -1);
                        return;
                      }
                      setFieldValue("price", numberValue);
                    }}
                    className={`flex h-10 w-full rounded-lg border bg-background pl-10 pr-3 py-2 text-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      touched.price && errors.price
                        ? "border-destructive"
                        : "border-input"
                    }`}
                  />
                </div>
                {errors.price && touched.price && (
                  <span className="text-sm text-destructive">
                    {errors.price}
                  </span>
                )}
              </div>
            )}

            <div className="mb-4">
              <Label htmlFor="quantityId">Cantidad</Label>
              <div className="relative mt-1">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  <ShoppingCart className="h-4 w-4" />
                </div>
                <Input
                  id="quantityId"
                  placeholder="Ej: 1"
                  type="number"
                  name="quantity"
                  value={values.quantity}
                  onChange={handleChange}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleSubmit();
                    }
                  }}
                  error={touched.quantity && !!errors.quantity}
                  className="pl-10"
                />
              </div>
              {errors.quantity && touched.quantity && (
                <span className="text-sm text-destructive">
                  {errors.quantity}
                </span>
              )}
            </div>

            <div className="flex justify-end items-center gap-2">
              {unlinkedBarcode && (
                <Badge
                  variant="warning"
                  className="flex items-center gap-2 px-3 py-2"
                >
                  <Barcode className="h-4 w-4" />
                  <span>
                    Código a vincular: <strong>{unlinkedBarcode}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setUnlinkedBarcode(null)}
                    className="ml-1 hover:text-destructive transition-colors"
                    title="Cancelar vinculacion"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </Badge>
              )}
              <Button
                variant="default"
                type="button"
                onClick={() => handleSubmit()}
              >
                Agregar producto
              </Button>
            </div>
          </div>
        </Modal.Body>
      </Modal>
    </>
  );
};

export default AddProduct;
