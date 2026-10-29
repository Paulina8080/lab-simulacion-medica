import React from "react";
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import { AppProvider, useApp } from "./context/AppContext";
import Layout from "./components/Layout";

import Tablero from "./pages/Tablero";
import Calendario from "./pages/Calendario";
import Reservar from "./pages/Reservar";
import Practicas from "./pages/Practicas";
import Equipos from "./pages/Equipos";
import Login from "./pages/Login";
import AccesoDirecto from "./pages/AccesoDirecto";
import MiCuenta from "./pages/MiCuenta";
import Usuarios from "./pages/Usuarios";

function RutasPrivadas() {
  const { usuarioActual } = useApp();
  const location = useLocation();
  if (!usuarioActual) return <Navigate to="/login" replace state={{ desde: location.pathname }} />;
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}

function SoloCoordinacion({ children }) {
  const { rolActual } = useApp();
  return rolActual === "Coordinación" ? children : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/acceso/:perfil" element={<AccesoDirecto />} />
          <Route element={<RutasPrivadas />}>
            <Route path="/" element={<Tablero />} />
            <Route path="/calendario" element={<Calendario />} />
            <Route path="/reservar" element={<Reservar />} />
            <Route path="/practicas" element={<Practicas />} />
            <Route path="/equipos" element={<Equipos />} />
            <Route path="/mi-cuenta" element={<MiCuenta />} />
            <Route path="/usuarios" element={<SoloCoordinacion><Usuarios /></SoloCoordinacion>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
