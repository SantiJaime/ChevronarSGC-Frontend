import { type ReactNode, useEffect, useState, useMemo } from "react";
import { getClients } from "../../helpers/clientsQueries";
import { ClientContext } from "../ClientContext";
import useSession from "../../hooks/useSession";
import { toast } from "sonner";

interface Props {
  children: ReactNode;
}
const ClientProvider: React.FC<Props> = ({ children }) => {
  const [clients, setClients] = useState<Client[]>([]);
  const { session } = useSession();

  // Al cerrar sesión se descartan los datos del usuario anterior
  if (!session && clients.length > 0) setClients([]);

  useEffect(() => {
    if (!session) return;
    getClients()
      .then((res) => setClients(res.clients))
      .catch((err: ErrorMessage) => {
        setClients([]);
        toast.error(`No se pudieron cargar los clientes: ${err.error}`);
      });
  }, [session]);

  const value = useMemo(() => ({ clients, setClients }), [clients]);

  return (
    <ClientContext.Provider value={value}>
      {children}
    </ClientContext.Provider>
  );
};

export default ClientProvider;
