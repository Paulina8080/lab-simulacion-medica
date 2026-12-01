-- 006_notificaciones_sesion.sql: las alertas de reservas recurrentes se generan por sesión (fecha)
-- y guardan el rol del destinatario para poder armar la ruta de destino en el front.

ALTER TABLE notificaciones ADD COLUMN fechaSesion TEXT;
ALTER TABLE notificaciones ADD COLUMN destinatarioRol TEXT;
UPDATE notificaciones
  SET destinatarioRol = (SELECT rol FROM usuarios u WHERE u.id = notificaciones.destinatarioId);
