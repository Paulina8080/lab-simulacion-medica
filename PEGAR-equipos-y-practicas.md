# Equipos para las 5 prácticas (pegar en equipos.js y practicas.js)

Acordado con la Persona D: se amplía `src/data/equipos.js` con los equipos que usan las 5 prácticas. Se **mantienen** los 6 equipos existentes y se agrega, por cada tipo de equipo, **un registro** con su serial, estado y `cantidadTotal` (cuántas unidades hay en el laboratorio según los formatos de solicitud). Es una simplificación de mockup: un registro representa el lote de ese tipo. Los kits de instrumental y los insumos no se incluyen (van en `paquetes.js` y en la segunda etapa).

## Paso 1. Dos ediciones en equipos.js

En `eq-001` agrega al final (después de `categoria`):

```js
    tipo: "monitor-signos-vitales",
    cantidadTotal: 3
```

En `eq-003` agrega al final (después de `categoria`):

```js
    tipo: "dea",
    cantidadTotal: 2
```

Recuerda poner una coma después de la propiedad `categoria` de cada uno.

## Paso 2. Pegar antes del `];` de `equiposIniciales`

Pon una coma después del último equipo existente (`eq-006`) y pega todo esto:

```js
  { id: "eq-simman-3g", nombre: "SimMan 3G con monitoreo", serial: "SN-0007", estado: "disponible", usos: 3, ubicacion: "esp-aph", categoria: "Simuladores de Alta Fidelidad", tipo: "simman-3g", cantidadTotal: 1 },
  { id: "eq-simman-clasico", nombre: "SimMan clásico con monitoreo", serial: "SN-0008", estado: "disponible", usos: 8, ubicacion: "esp-aph", categoria: "Simuladores de Alta Fidelidad", tipo: "simman-clasico", cantidadTotal: 1 },
  { id: "eq-megacode-adulto", nombre: "Megacode adulto con monitoreo", serial: "SN-0009", estado: "disponible", usos: 12, ubicacion: "esp-aph", categoria: "Simuladores de Alta Fidelidad", tipo: "megacode-adulto", cantidadTotal: 1 },
  { id: "eq-simmom", nombre: "SimMom con monitoreo", serial: "SN-0010", estado: "disponible", usos: 5, ubicacion: "esp-maternidad", categoria: "Simuladores de Alta Fidelidad", tipo: "simmom", cantidadTotal: 1 },
  { id: "eq-simulador-trauma-materna", nombre: "Simulador de trauma materna", serial: "SN-0011", estado: "disponible", usos: 17, ubicacion: "esp-maternidad", categoria: "Simuladores de Alta Fidelidad", tipo: "simulador-trauma-materna", cantidadTotal: 1 },
  { id: "eq-simulador-parto", nombre: "Simulador de parto Susana", serial: "SN-0012", estado: "disponible", usos: 9, ubicacion: "esp-maternidad", categoria: "Obstetricia y Neonatos", tipo: "simulador-parto", cantidadTotal: 1 },
  { id: "eq-pelvis-taponamiento-uterino", nombre: "Pelvis de taponamiento uterino", serial: "SN-0013", estado: "disponible", usos: 21, ubicacion: "esp-maternidad", categoria: "Obstetricia y Neonatos", tipo: "pelvis-taponamiento-uterino", cantidadTotal: 2 },
  { id: "eq-pelvis-extraccion-placenta", nombre: "Pelvis de extracción manual de placenta", serial: "SN-0014", estado: "disponible", usos: 6, ubicacion: "esp-maternidad", categoria: "Obstetricia y Neonatos", tipo: "pelvis-extraccion-placenta", cantidadTotal: 1 },
  { id: "eq-lampara-cuello-cisne", nombre: "Lámpara de cuello de cisne", serial: "SN-0015", estado: "disponible", usos: 14, ubicacion: "esp-maternidad", categoria: "Obstetricia y Neonatos", tipo: "lampara-cuello-cisne", cantidadTotal: 2 },
  { id: "eq-simulador-newborn", nombre: "Simulador New Born", serial: "SN-0016", estado: "disponible", usos: 11, ubicacion: "esp-aph", categoria: "Obstetricia y Neonatos", tipo: "simulador-newborn", cantidadTotal: 3 },
  { id: "eq-simulador-neosim", nombre: "Simulador NeoSim", serial: "SN-0017", estado: "disponible", usos: 3, ubicacion: "esp-aph", categoria: "Obstetricia y Neonatos", tipo: "simulador-neosim", cantidadTotal: 1 },
  { id: "eq-servocuna", nombre: "Servocuna", serial: "SN-0018", estado: "disponible", usos: 8, ubicacion: "esp-aph", categoria: "Obstetricia y Neonatos", tipo: "servocuna", cantidadTotal: 1 },
  { id: "eq-modelo-bebe", nombre: "Modelo de bebé", serial: "SN-0019", estado: "disponible", usos: 12, ubicacion: "esp-aph", categoria: "Obstetricia y Neonatos", tipo: "modelo-bebe", cantidadTotal: 1 },
  { id: "eq-cabeza-intubacion-neonatal", nombre: "Cabeza de intubación neonatal", serial: "SN-0020", estado: "disponible", usos: 5, ubicacion: "esp-aph", categoria: "Obstetricia y Neonatos", tipo: "cabeza-intubacion-neonatal", cantidadTotal: 2 },
  { id: "eq-pelvis-parto", nombre: "Pelvis de parto", serial: "SN-0021", estado: "disponible", usos: 17, ubicacion: "esp-aph", categoria: "Obstetricia y Neonatos", tipo: "pelvis-parto", cantidadTotal: 3 },
  { id: "eq-aspirador-secreciones", nombre: "Aspirador de secreciones", serial: "SN-0022", estado: "disponible", usos: 9, ubicacion: "esp-aph", categoria: "Obstetricia y Neonatos", tipo: "aspirador-secreciones", cantidadTotal: 3 },
  { id: "eq-baby-anne-rcp", nombre: "Baby Anne RCP (lactante)", serial: "SN-0023", estado: "disponible", usos: 21, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "baby-anne-rcp", cantidadTotal: 7 },
  { id: "eq-torso-rcp-adulto", nombre: "Torso RCP adulto", serial: "SN-0024", estado: "disponible", usos: 6, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "torso-rcp-adulto", cantidadTotal: 7 },
  { id: "eq-torso-rcp-pediatrico", nombre: "Torso RCP pediátrico", serial: "SN-0025", estado: "disponible", usos: 14, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "torso-rcp-pediatrico", cantidadTotal: 7 },
  { id: "eq-bvm-adulto", nombre: "BVM adulto con máscara y reservorio", serial: "SN-0026", estado: "disponible", usos: 11, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "bvm-adulto", cantidadTotal: 7 },
  { id: "eq-bvm-pediatrico", nombre: "BVM pediátrico", serial: "SN-0027", estado: "disponible", usos: 3, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "bvm-pediatrico", cantidadTotal: 7 },
  { id: "eq-bvm-lactante", nombre: "BVM lactante", serial: "SN-0028", estado: "disponible", usos: 8, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "bvm-lactante", cantidadTotal: 7 },
  { id: "eq-simulador-ovace-adulto", nombre: "Simulador OVACE adulto", serial: "SN-0029", estado: "disponible", usos: 12, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "simulador-ovace-adulto", cantidadTotal: 2 },
  { id: "eq-simulador-ovace-pediatrico", nombre: "Simulador OVACE pediátrico", serial: "SN-0030", estado: "disponible", usos: 5, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "simulador-ovace-pediatrico", cantidadTotal: 2 },
  { id: "eq-cabeza-via-aerea-adulto", nombre: "Cabeza de vía aérea adulto", serial: "SN-0031", estado: "disponible", usos: 17, ubicacion: "esp-aph", categoria: "Vía Aérea", tipo: "cabeza-via-aerea-adulto", cantidadTotal: 4 },
  { id: "eq-simulador-cricotiroidotomia", nombre: "Simulador de cricotiroidotomía", serial: "SN-0032", estado: "disponible", usos: 9, ubicacion: "esp-aph", categoria: "Vía Aérea", tipo: "simulador-cricotiroidotomia", cantidadTotal: 3 },
  { id: "eq-desfibrilador-marcapasos", nombre: "Desfibrilador con marcapasos", serial: "SN-0033", estado: "disponible", usos: 21, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "desfibrilador-marcapasos", cantidadTotal: 1 },
  { id: "eq-carro-paros-adulto-pediatrico", nombre: "Carro de paros adulto/pediátrico", serial: "SN-0034", estado: "disponible", usos: 6, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "carro-paros-adulto-pediatrico", cantidadTotal: 2 },
  { id: "eq-carro-paros-adulto", nombre: "Carro de paros adulto", serial: "SN-0035", estado: "disponible", usos: 14, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "carro-paros-adulto", cantidadTotal: 3 },
  { id: "eq-fuente-oxigeno", nombre: "Fuente de oxígeno", serial: "SN-0036", estado: "disponible", usos: 11, ubicacion: "esp-aph", categoria: "Soporte Respiratorio", tipo: "fuente-oxigeno", cantidadTotal: 2 },
  { id: "eq-torre-oxigeno", nombre: "Torre de oxígeno", serial: "SN-0037", estado: "disponible", usos: 3, ubicacion: "esp-aph", categoria: "Soporte Respiratorio", tipo: "torre-oxigeno", cantidadTotal: 3 },
  { id: "eq-bala-oxigeno", nombre: "Bala de oxígeno portátil", serial: "SN-0038", estado: "disponible", usos: 8, ubicacion: "esp-aph", categoria: "Soporte Respiratorio", tipo: "bala-oxigeno", cantidadTotal: 1 },
  { id: "eq-simulador-trauma", nombre: "Simulador de trauma", serial: "SN-0039", estado: "disponible", usos: 12, ubicacion: "esp-aph", categoria: "Trauma e Inmovilización", tipo: "simulador-trauma", cantidadTotal: 2 },
  { id: "eq-simulador-descompresion-toracica", nombre: "Simulador de descompresión torácica", serial: "SN-0040", estado: "disponible", usos: 5, ubicacion: "esp-aph", categoria: "Trauma e Inmovilización", tipo: "simulador-descompresion-toracica", cantidadTotal: 2 },
  { id: "eq-tabla-baxtrap", nombre: "Tabla Baxtrap con araña e inmovilizadores", serial: "SN-0041", estado: "disponible", usos: 17, ubicacion: "esp-aph", categoria: "Trauma e Inmovilización", tipo: "tabla-baxtrap", cantidadTotal: 2 },
  { id: "eq-kit-ferulas", nombre: "Kit de férulas", serial: "SN-0042", estado: "disponible", usos: 9, ubicacion: "esp-aph", categoria: "Trauma e Inmovilización", tipo: "kit-ferulas", cantidadTotal: 2 },
  { id: "eq-collar-cervical", nombre: "Collar cervical graduable", serial: "SN-0043", estado: "disponible", usos: 21, ubicacion: "esp-aph", categoria: "Trauma e Inmovilización", tipo: "collar-cervical", cantidadTotal: 6 },
  { id: "eq-cincha-pelvica", nombre: "Cincha pélvica", serial: "SN-0044", estado: "disponible", usos: 6, ubicacion: "esp-aph", categoria: "Trauma e Inmovilización", tipo: "cincha-pelvica", cantidadTotal: 1 },
  { id: "eq-camilla", nombre: "Camilla", serial: "SN-0045", estado: "disponible", usos: 14, ubicacion: "esp-aph", categoria: "Trauma e Inmovilización", tipo: "camilla", cantidadTotal: 4 },
  { id: "eq-botiquin-primeros-auxilios", nombre: "Botiquín de primeros auxilios", serial: "SN-0046", estado: "disponible", usos: 11, ubicacion: "esp-aph", categoria: "Trauma e Inmovilización", tipo: "botiquin-primeros-auxilios", cantidadTotal: 2 },
```

## Paso 3. Reemplazar `equipos: []` en cada práctica de practicas.js

```js
// pr-001 RCP básica y triage
equipos: ["eq-baby-anne-rcp", "eq-torso-rcp-adulto", "eq-torso-rcp-pediatrico", "eq-bvm-adulto", "eq-bvm-pediatrico", "eq-bvm-lactante", "eq-003", "eq-simulador-ovace-adulto", "eq-simulador-ovace-pediatrico", "eq-bala-oxigeno", "eq-simulador-trauma", "eq-tabla-baxtrap", "eq-kit-ferulas", "eq-collar-cervical", "eq-botiquin-primeros-auxilios"],

// pr-002 Vía aérea y ritmos de paro adulto
equipos: ["eq-simman-3g", "eq-megacode-adulto", "eq-bvm-adulto", "eq-cabeza-via-aerea-adulto", "eq-simulador-cricotiroidotomia", "eq-desfibrilador-marcapasos", "eq-carro-paros-adulto-pediatrico", "eq-fuente-oxigeno"],

// pr-003 Código rojo y emergencia obstétrica
equipos: ["eq-simmom", "eq-simulador-trauma-materna", "eq-simulador-parto", "eq-pelvis-taponamiento-uterino", "eq-pelvis-extraccion-placenta", "eq-lampara-cuello-cisne", "eq-carro-paros-adulto", "eq-torre-oxigeno"],

// pr-004 Reanimación neonatal
equipos: ["eq-simulador-newborn", "eq-simulador-neosim", "eq-servocuna", "eq-modelo-bebe", "eq-cabeza-intubacion-neonatal", "eq-pelvis-parto", "eq-aspirador-secreciones", "eq-001", "eq-baby-anne-rcp", "eq-camilla"],

// pr-005 Trauma
equipos: ["eq-simman-3g", "eq-simman-clasico", "eq-megacode-adulto", "eq-carro-paros-adulto-pediatrico", "eq-carro-paros-adulto", "eq-torre-oxigeno", "eq-simulador-trauma", "eq-simulador-descompresion-toracica", "eq-cincha-pelvica"],
```

## Para la demo

Todos los equipos nuevos quedan en estado `disponible`. Si quieres mostrar la validación de equipo no disponible, cambia a mano el `estado` de uno solo (por ejemplo `eq-simman-clasico`, usado por Trauma) a `"fuera_de_servicio"` o `"reservado"`. Hazlo solo para esa prueba, porque desde ese momento esa práctica mostrará el conflicto.
