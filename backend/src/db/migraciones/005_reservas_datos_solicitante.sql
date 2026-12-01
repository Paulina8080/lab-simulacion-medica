-- 005_reservas_datos_solicitante.sql: datos del solicitante que Coordinación y las notificaciones necesitan

ALTER TABLE reservas ADD COLUMN aNombreDe TEXT;
ALTER TABLE reservas ADD COLUMN afiliacion TEXT;
ALTER TABLE reservas ADD COLUMN correo TEXT;
ALTER TABLE reservas ADD COLUMN semestre INTEGER CHECK (semestre > 0);
