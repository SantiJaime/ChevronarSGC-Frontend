export const config = import.meta.env.VITE_NODE_ENV === "production";

export const URL: string = config
  ? import.meta.env.VITE_API_URL_DEPLOY
  : import.meta.env.VITE_API_URL_LOCAL;

export const CREDIT_CARDS = [
  "Naranja",
  "Visa",
  "Visa Macro",
  "Mastercard",
  "American Express",
  "Cabal",
  "Sol",
  "Credimas",
  "Sucredito",
  "Titanio",
];

export const DEBIT_CARDS = ["Visa", "Mastercard | Maestro", "Cabal"];

export const SALE_CONDITIONS = [
  "Contado",
  "Crédito",
  "Débito",
  "Transferencia",
  "Cheque",
  "Múltiples métodos de pago",
  "Gastos",
];

export const ARG_PROVINCES = [
  "Buenos Aires",
  "Catamarca",
  "Chaco",
  "Chubut",
  "Córdoba",
  "Corrientes",
  "Entre Ríos",
  "Formosa",
  "Jujuy",
  "La Pampa",
  "La Rioja",
  "Mendoza",
  "Misiones",
  "Neuquén",
  "Río Negro",
  "Salta",
  "San Juan",
  "San Luis",
  "Santa Cruz",
  "Santa Fe",
  "Santiago del Estero",
  "Tierra del Fuego",
  "Tucumán",
];
export const SALE_POINTS_MOHADILE = [
  {
    name: "Av. San Martín 112 - 00011",
    value: "00011",
  },
  {
    name: "Av. Colón 315 - 00012",
    value: "00012",
  },
];

export const SALE_POINTS_CHEVRONAR = [
  {
    name: "Av. San Martín 112 - 00001",
    value: "00001",
  },
  {
    name: "Av. Colón 315 - 00002",
    value: "00002",
  },
];

// Las claves son los valores de CUIT_MAP
export const SALE_POINTS_BY_CUIT: Record<string, typeof SALE_POINTS_MOHADILE> = {
  "0": SALE_POINTS_MOHADILE,
  "1": SALE_POINTS_CHEVRONAR,
};

export const BUDGET_SALE_POINTS = [
  {
    name: "Av. San Martín 112 - 00002",
    value: "00002",
  },
  {
    name: "Av. Colón 315 - 00003",
    value: "00003",
  },
];
export const NAV_LINKS = [
  "Creación de facturas",
  "Historial de facturas",
  "Creación de presupuestos",
  "Historial de presupuestos",
  "Ciudades",
  "Clientes",
  "Creación de presupuesto de ventas",
  "Historial de presupuestos de ventas",
  "Tabla de productos",
  "Consultar ventas de productos",
] as const;

export const NAV_LINKS_MENU_CREACION = ["Clientes", "Ciudades"] as const;

export const NAV_LINKS_FACTURAS = [
  "Creación de facturas",
  "Historial de facturas",
] as const;

export const NAV_LINKS_PRODUCTOS = [
  "Tabla de productos",
  "Consultar ventas de productos",
] as const;

export const NAV_LINKS_PRESUPUESTOS = [
  "Creación de presupuestos",
  "Historial de presupuestos",
] as const;

export const NAV_LINKS_OBJECT = [
  {
    label: "Facturas",
    path: "/facturas",
  },
  {
    label: "Presupuestos",
    path: "/presupuestos",
  },
  {
    label: "Ventas",
    path: "/ventas",
  },
  {
    label: "Menú de creación",
    path: "/menu-de-creacion",
  },
  {
    label: "Productos",
    path: "/productos",
  },
];
export const NAV_LINKS_OBJECT_MARTIN = [
  {
    label: "Facturas",
    path: "/facturas",
  },
  {
    label: "Presupuestos",
    path: "/presupuestos",
  },
  {
    label: "Ventas",
    path: "/ventas",
  },
  {
    label: "Menú de creación",
    path: "/menu-de-creacion",
  },
  {
    label: "Productos",
    path: "/productos",
  },
];

export const NAV_LINKS_OBJECT_VENTAS = [
  {
    label: "Presupuestos",
    path: "/presupuestos",
  },
  {
    label: "Ventas",
    path: "/ventas",
  },
  {
    label: "Menú de creación",
    path: "/menu-de-creacion",
  },
  {
    label: "Productos",
    path: "/productos",
  },
];

export const CUIT_MAP = [
  {
    value: 0,
    label: "Mohadile, Natalia Alejandra",
  },
  {
    value: 1,
    label: "Chevronar SRL",
  },
];

export const SELLERS = [
  {
    value: 1,
    label: "Martín",
  },
  {
    value: 2,
    label: "Marcos",
  },
  {
    value: 4,
    label: "Josecito",
  },
  {
    value: 5,
    label: "Alejandro",
  },
  {
    value: 6,
    label: "Ezequiel",
  },
];

type SellerId = (typeof SELLERS)[number]["value"];

export const SELLERS_MAP: Record<SellerId, string> = SELLERS.reduce(
  (acc, { value, label }) => {
    acc[value as SellerId] = label;
    return acc;
  },
  {} as Record<SellerId, string>,
);

export enum Role {
  ADMIN = "admin",
  VENDEDOR = "vendedor",
  MARTIN = "martin",
}

export const normalizeText = (text: string) => {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
};

export const NUMBER_STRING_PAYMENTS: Record<number, string> = {
  1: "Contado",
  2: "Tarjeta",
  3: "Transferencia",
  4: "Cheque",
  5: "Múltiples métodos de pago",
  6: "Gastos",
};

export const IVA_CONDITIONS = [
  "IVA Sujeto exento",
  "IVA Responsable inscripto",
  "Iva No alcanzado",
  "Monotributista",
  "Consumidor Final",
];

export const DOCUMENT_TYPES = ["DNI", "CUIT", "CUIL"];
