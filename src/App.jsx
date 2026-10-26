import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AppProvider } from "./context/AppContext";
import Layout from "./components/Layout";

// Páginas de cada frente de trabajo
import Tablero from "./pages/Tablero";
import Calendario from "./pages/Calendario";
import Reservar from "./pages/Reservar";
import Practicas from "./pages/Practicas";
import Equipos from "./pages/Equipos";

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Tablero />} />
            <Route path="/calendario" element={<Calendario />} />
            <Route path="/reservar" element={<Reservar />} />
            <Route path="/practicas" element={<Practicas />} />
            <Route path="/equipos" element={<Equipos />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AppProvider>
  );
}

