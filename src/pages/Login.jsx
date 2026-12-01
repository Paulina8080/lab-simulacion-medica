import React, { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { LogIn, User, Lock, Eye, EyeOff } from "lucide-react";
import { useApp } from "../context/AppContext";
import Boton from "../components/Boton";
import Alerta from "../components/Alerta";
import logoUdeA from "../assets/logo-udea-medicina.png";
import "./Login.css";

export default function Login() {
  const { usuarioActual, iniciarSesion } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const [usuario, setUsuario] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [verContrasena, setVerContrasena] = useState(false);
  const [error, setError] = useState("");

  if (usuarioActual) return <Navigate to="/" replace />;

  const entrar = (e) => {
    e.preventDefault();
    if (!usuario.trim() || !contrasena) {
      setError("Ingresa tu usuario y contraseña.");
      return;
    }
    const res = iniciarSesion(usuario, contrasena);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    const destino = location.state?.desde || (res.usuario.rol === "Docente" ? "/reservar" : "/");
    navigate(destino, { replace: true });
  };

  return (
    <div className="login-pagina">
      <section className="login-marca">
        <div className="login-marca-decoracion" aria-hidden="true">
          <span className="circulo circulo-1" />
          <span className="circulo circulo-2" />
        </div>

        <div className="login-marca-contenido">
          <img src={logoUdeA} alt="Universidad de Antioquia - Facultad de Medicina" className="login-logo" />
          <span className="login-acento" />
          <h1>Laboratorio de Simulación</h1>
          <p className="login-subtitulo">Facultad de Medicina</p>
          <p className="login-lema">Reserva de espacios, equipos e instrumental en un solo lugar.</p>
        </div>

        <svg className="login-pulso" viewBox="0 0 600 80" preserveAspectRatio="none" aria-hidden="true">
          <polyline points="0,50 150,50 180,50 195,20 210,70 225,10 245,62 260,50 360,50 380,50 392,32 404,58 416,50 600,50" />
        </svg>

        <p className="login-pie">Universidad de Antioquia • Medellín, Colombia</p>
      </section>

      <section className="login-formulario-area">
        <form className="login-tarjeta" onSubmit={entrar} noValidate>
          <span className="login-saludo">Bienvenido</span>
          <h2>Iniciar sesión</h2>
          <p className="texto-suave">Ingresa con tu cuenta institucional del laboratorio.</p>

          {error && <Alerta tipo="error">{error}</Alerta>}

          <label className="login-campo">
            <span>Usuario</span>
            <div className="login-input">
              <User size={16} />
              <input
                value={usuario}
                onChange={(e) => { setUsuario(e.target.value); setError(""); }}
                placeholder="Tu usuario"
                autoComplete="username"
              />
            </div>
          </label>

          <label className="login-campo">
            <span>Contraseña</span>
            <div className="login-input">
              <Lock size={16} />
              <input
                type={verContrasena ? "text" : "password"}
                value={contrasena}
                onChange={(e) => { setContrasena(e.target.value); setError(""); }}
                placeholder="••••••••"
                autoComplete="current-password"
              />
              <button type="button" onClick={() => setVerContrasena((v) => !v)} aria-label={verContrasena ? "Ocultar contraseña" : "Mostrar contraseña"}>
                {verContrasena ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          <Boton tipo="submit" icono={LogIn} tamaño="lg" className="login-boton">Entrar</Boton>
        </form>
      </section>
    </div>
  );
}
