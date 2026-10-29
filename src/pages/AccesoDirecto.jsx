import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { ACCESOS_DIRECTOS } from "../data/usuarios";

// /acceso/admin y /acceso/profesor entran directo con el usuario de prueba
export default function AccesoDirecto() {
  const { perfil } = useParams();
  const { entrarComo } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    const id = ACCESOS_DIRECTOS[perfil];
    if (!id) {
      navigate("/login", { replace: true });
      return;
    }
    entrarComo(id);
    navigate(perfil === "profesor" ? "/reservar" : "/", { replace: true });
  }, [perfil]);

  return null;
}
