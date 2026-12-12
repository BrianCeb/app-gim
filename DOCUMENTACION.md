# GimnasioApp — Documentación del proyecto

Proyecto final de la carrera de programación.
Autor: Brian Cebrero
Fecha de la documentación: noviembre de 2026 · última actualización: 12 de diciembre de 2026 (HU 22 y HU 23)

---

## 1. Introducción

GimnasioApp es una aplicación web para administrar un gimnasio pequeño (el gimnasio de la tía del autor).
Permite llevar el registro de los alumnos, controlar el vencimiento de las cuotas mensuales, registrar
los ingresos de cada alumno al gimnasio con su DNI y ver estadísticas de asistencia y de pagos.

La aplicación está pensada para que la use el personal del gimnasio desde una computadora en la
recepción o desde un celular, sin conocimientos técnicos, entrando a **un solo enlace web**.

## 2. Problema que resuelve

Antes de la aplicación, el control de alumnos y cuotas se hacía de forma manual, lo que dificultaba:

- Saber rápidamente qué alumnos tienen la cuota vencida o por vencer.
- Controlar quién ingresa al gimnasio cada día.
- Mantener los datos de contacto ordenados y sin duplicados.
- Tener una visión general de la asistencia.

### Problema técnico de la primera versión

Una primera versión del proyecto publicaba el frontend (en Vercel) y el backend en enlaces distintos.
A veces había que entrar primero a la URL del backend para que el frontend mostrara los datos.
Las causas probables eran:

- El hosting gratuito del backend "se dormía" tras un tiempo sin uso y tardaba en arrancar.
- Problemas de CORS (dos orígenes distintos).
- La URL de la API configurada en el frontend podía estar mal.

**Solución adoptada en la versión actual:** frontend y API se publican juntos en el mismo servidor
Express, bajo una única URL. El frontend usa rutas relativas (`/api/...`), por lo que no hace falta CORS
ni configurar la dirección del backend.

## 3. Objetivos

### Objetivo general
Entregar una aplicación web estable, accesible desde un único enlace, que permita administrar alumnos,
cuotas e ingresos de un gimnasio, con los datos guardados de forma persistente en la nube.

### Objetivos específicos
- Alta, listado, búsqueda, edición y eliminación de alumnos (CRUD).
- Cálculo automático del vencimiento de la cuota y del estado de pago.
- Registro rápido de ingresos por DNI, mostrando en el momento si el alumno está al día.
- Foto del alumno para identificarlo en la recepción.
- Estadísticas de ingresos y estado de las cuotas.
- Actualización automática de las pantallas abiertas cuando cambian los datos.
- Interfaz adaptable a computadora y celular, en español de Argentina.

## 4. Funcionalidades

La aplicación tiene dos lados, con dos tipos de sesión distintos:

- **El lado del personal**: una pantalla pública de **Inicio** y siete secciones que requieren
  iniciar sesión (Ajustes agrupa tres pestañas, Planes, Rutinas y Personal, para no sumar ítems a
  la barra del celular, donde administración ya ve siete y recepción cinco).
- **El lado del alumno** (`/mi`, GA-18): tres pantallas pensadas para el celular, con su propio
  menú abajo y sin nada de la administración del gimnasio.

### Secciones del personal

| Sección | Qué permite hacer |
|---|---|
| **Inicio** (`/ingresar`) | Propuesta de valor de la aplicación y formulario de ingreso (email y contraseña). Es la única pantalla que se ve sin sesión. |
| **Panel** | Registrar una asistencia por DNI o por nombre; ver asistencias del día, cantidad de alumnos al día, por vencer y vencidos, y cuántas fichas de salud hay que revisar; lista de "cuotas a revisar" con botón "Pagó". |
| **Asistencia** (`/ingresos`) | Registrar la entrada de tres formas: buscando por DNI o por nombre, marcando con un clic al alumno en la lista de la clase que está pasando, o escaneando con la cámara el código QR que el alumno muestra en su celular (GA-20). Además, el listado de asistencias de cualquier día (hora, alumno, estado de su cuota). En los datos sigue llamándose *ingreso*: cambió el lenguaje de la interfaz, no el modelo. |
| **Clases** (`/clases`) | Turnos del gimnasio: días, horario y cuántos alumnos tiene cada uno. La ven los dos roles; crear, editar y activar o desactivar es solo de administración. |
| **Alumnos** | Historial de entrenamientos de cada alumno desde su ficha (HU 23). Listado completo con el plan de cada alumno; búsqueda por nombre, apellido o DNI (sin importar tildes ni puntos); filtro por estado; alta (con plan, rutina y medio del primer pago), edición, eliminación con confirmación, registro de pago, foto y ficha de salud; aviso y filtro de a quién le falta el apto físico o lo tiene vencido; y el botón **Dar acceso a la app**, que le crea al alumno la contraseña con la que entra a su sección (solo administración, GA-18). |
| **Pagos** | Alumnos ordenados por vencimiento (los más urgentes primero), con su plan y precio vigente; filtro por estado; botón para registrar el pago con su medio (se puede cambiar de plan al pagar) y botón **Historial** con todos los pagos del alumno (HU 12). |
| **Estadísticas** | **Recaudación por mes** (HU 13): total, cantidad de pagos, monto por medio de pago y por plan, diferencia con el mes anterior y gráfico de los últimos 12 meses. Debajo, asistencias por día (últimos 30 días), promedio diario, total de alumnos y gráfico de torta con el estado de las cuotas. La recaudación es solo para administración. |
| **Ajustes → Planes** (`/planes`) | Planes de cuota: alta (nombre, duración, precio, días de aviso y clases por semana), edición, activar o desactivar. Muestra cuántos alumnos tiene cada plan. Solo administración. |

| **Ajustes → Rutinas** (`/rutinas`) | Catálogo de rutinas de entrenamiento: alta y edición (nombre, objetivo, días y ejercicios con series, repeticiones y notas), activar o desactivar. Muestra cuántos alumnos tiene asignada cada una. Al crear una, el botón **Proponer con IA** completa el formulario con una propuesta que hay que revisar antes de guardar (HU 22, sección 14.b). Solo administración (GA-19). |
| **Ajustes → Personal** (`/personal`) | Cuentas para ingresar a la app: alta (nombre, email, rol y contraseña), edición, activar o desactivar con confirmación y cambio de contraseña. Solo administración. |

### Secciones del alumno (GA-18)

| Sección | Qué muestra |
|---|---|
| **Mi carnet** (`/mi`) | Su código QR para entrar al gimnasio, su nombre y DNI, el estado de su cuota con la fecha de vencimiento, su plan, su turno y el estado de su apto físico. |
| **Mi rutina** (`/mi/rutina`) | La rutina que le asignó administración, con una tarjeta por día y los ejercicios con series y repeticiones. Si todavía no tiene una, lo dice. Cada día se abre como una **lista para ir tildando**, con barra de progreso, el peso y las repeticiones que le salieron, y lo que hizo la última vez (HU 23, sección 14.c). |
| **Asistencias** (`/mi/asistencias`) | Cuántas veces entró esta semana y en los últimos 30 días, un aviso si se pasó de las clases por semana que cubre su plan, y la lista de sus últimas 40 asistencias. |

El alumno **solo lee**: no puede cambiar nada de su ficha ni ver datos de otros alumnos.

### Roles del personal

Cada cuenta tiene uno de dos roles. El menú muestra solo las secciones permitidas.

| Puede… | Recepción | Administración |
|---|---|---|
| Panel, Ingresos y Pagos | ✔ | ✔ |
| Ver, crear y editar alumnos; registrar pagos y fotos | ✔ | ✔ |
| Elegir el plan de un alumno y ver los precios | ✔ | ✔ |
| Ver el historial de pagos de un alumno | ✔ | ✔ |
| Anular el último pago de un alumno | — | ✔ |
| Ajustes → Planes (crear, editar, activar o desactivar planes) | — | ✔ |
| Eliminar alumnos | — | ✔ |
| Estadísticas | — | ✔ |
| Ajustes → Rutinas (crear, editar, activar o desactivar rutinas) | — | ✔ |
| Dar o quitarle a un alumno el acceso a la app, y renovarle el QR | — | ✔ |
| Asignarle una rutina a un alumno desde su ficha, y ver su historial de entrenamientos | ✔ | ✔ |
| Pedir una propuesta de rutina con inteligencia artificial (HU 22) | — | ✔ |
| Ajustes → Personal (gestionar las cuentas) | — | ✔ |

> Los permisos son un supuesto del equipo, pendiente de confirmar con la dueña del gimnasio.

Además:
- Cerrar sesión desde el menú (al pie del menú lateral o arriba a la derecha en el celular).
- Si la sesión vence o desactivan la cuenta, la aplicación vuelve sola al Inicio con un aviso.
- Mensajes emergentes ("toasts") de éxito y error.
- Aviso de falta de conexión con botón "Reintentar".
- Estados de carga y estados vacíos ("Todavía no hay alumnos", "Sin ingresos", etc.).
- Página "no encontrada" para direcciones inexistentes.
- Validación de formularios en el navegador y en el servidor.

## 5. Reglas de negocio

- El vencimiento depende del **plan de cuota** del alumno (ver "Planes de cuota (HU 11)").
- Estados de la cuota:
  - **Vencido:** la fecha de vencimiento ya pasó.
  - **Por vencer:** faltan tantos días o menos como los "días de aviso" del plan (3 en el Mensual).
  - **Al día:** faltan más días que los de aviso.
- **Registrar pago** toma la fecha de hoy (hora de Argentina) y el plan del alumno por defecto, aunque
  se pueden elegir otros, pide el medio de pago y recalcula el vencimiento. Cada pago queda en el
  historial (ver "Historial de pagos (HU 12)").
- El **DNI** es único por alumno. Se aceptan puntos o espacios ("12.345.678") y se guarda solo con
  números ("12345678"). Debe tener entre 6 y 9 dígitos.
- Son obligatorios: nombre, apellido, DNI, email válido, fecha de pago y plan.
- Una asistencia solo se registra si existe el alumno. Se busca por DNI (único: con el DNI completo
  alcanza con Enter) o por nombre, eligiendo de la lista de coincidencias. Se registra aunque la cuota
  esté vencida, pero la pantalla lo avisa claramente en rojo.
- Las fechas se muestran en formato argentino (dd/mm/aaaa).

### Clases (turnos) y clases por semana
Confirmadas por Brian (25/11/2026):
- Una **clase** es un turno fijo: nombre, días de la semana y horario (por ejemplo "Turno mañana",
  lunes, miércoles y viernes de 08:00 a 10:00). Sirve para los alumnos que vienen siempre al mismo horario.
- **Un alumno, una clase.** Es opcional: quien no tiene turno fijo se registra por DNI o por nombre.
- Las clases **no se borran**: se desactivan. Los alumnos anotados la conservan hasta que se los pase
  a otra, así no se pierde a qué turno iban.
- En Asistencia se muestra la clase que está pasando (según el día y la hora de Argentina; si ninguna
  está en curso, la próxima del día, y si ya terminaron todas, la última) y se marca a cada alumno con
  **un clic**. Quien ya tiene su asistencia de hoy aparece tildado y no se puede marcar dos veces.
- Cada **plan** puede cubrir una cantidad de **clases por semana** (1, 2, 3…) o ser libre. Si el alumno
  ya vino esa cantidad de veces desde el lunes, al registrarlo aparece un aviso en ámbar. **No bloquea
  la entrada**: en el mostrador la decisión es de la persona que atiende, no del sistema.
- La semana se cuenta de **lunes a domingo**, en hora de Argentina.

### Ficha de salud — apto físico
Confirmada por Brian (25/11/2026):
- La ficha es el **apto físico**: un PDF escaneado o una foto del certificado (JPG, PNG o WEBP),
  de hasta 4 MB. Las fotos se achican en el navegador a 1400 px de lado (legible y liviano); el PDF
  se sube tal cual, porque es el documento que firmó el profesional.
- Es **opcional para dar de alta**: en el mostrador muchos se anotan y traen el apto después. En vez
  de bloquear el alta, el alumno queda marcado y el reclamo queda a la vista.
- Al subirla se pide la **fecha del apto** (la del certificado, no la de la carga). No puede ser futura.
- El apto **vale un año** desde esa fecha. Estados: *sin ficha*, *vencida*, *por vencer* (faltan 30 días
  o menos) y *al día*. Un apto del 29/2 vence el 1/3 del año siguiente.
- **"Ficha a revisar"** = sin ficha + vencida: es el número del Panel y el filtro de Alumnos.
- Hay **una ficha por alumno**: cargar una nueva reemplaza la anterior (así se renueva). No se guarda
  el historial de aptos. Al eliminar un alumno también se borra su ficha.
- Cualquier rol con sesión puede verla y cargarla; eliminar al alumno sigue siendo solo de administración.

### Planes de cuota (HU 11)
Confirmadas por Brian (15/11/2026):
- Cada plan tiene **nombre** (único, sin distinguir mayúsculas), **duración** (en meses o en días),
  **precio** vigente (pesos enteros) y **días de aviso** para "por vencer" (por defecto 3 en planes de
  meses y 1 en planes de días; en un plan de días tiene que ser menor que la duración).
- **Meses = mes calendario:** 5/11 + 1 mes = 5/12. Si el día no existe en el mes de destino, queda el
  último día: 31/1 + 1 mes = 28/2 (29/2 en año bisiesto). **Días = días fijos:** semanal = 7 días.
- **Pago tarde** (el día del vencimiento o después): el período nuevo cuenta desde el día del pago.
- **Pago adelantado** (antes del vencimiento): el período se suma al vencimiento actual, así no pierde
  días. Efecto conocido: alguien que arrancó un 31 "baja" de día con los pagos adelantados
  (31/1 → 28/2 → 28/3), como en cualquier mes calendario.
- El plan es **obligatorio al dar de alta**. **Cambiar el plan** al editar no toca el vencimiento
  actual: se aplica desde el próximo pago. También se puede elegir otro plan al registrar el pago, y
  ese pago ya usa el plan nuevo. Si al editar se corrige la fecha de pago, el vencimiento se recalcula
  desde esa fecha con el plan del alumno.
- Los planes los crea y edita **solo administración**; recepción los elige y ve los precios.
- Los planes **no se borran: se desactivan**. Un plan desactivado no se puede elegir para altas ni
  para cobrar; los alumnos que lo tenían lo conservan (y su vencimiento) hasta su próximo pago, en el
  que hay que elegirles otro.
- Cambiar el precio o la duración de un plan se aplica desde el próximo pago de cada alumno.
- El precio vigente vive en el plan. Lo que se cobró en cada pago se guarda aparte, en el historial
  (HU 12).
- Los alumnos cargados antes de la HU 11 quedaron en el plan **Mensual** (1 mes, aviso 3 días, precio
  $0 hasta que administración cargue el real), sin tocar su vencimiento.
- Fuera de alcance por ahora: pase diario, control de días por semana y descuentos.

### Historial de pagos (HU 12)
Confirmadas por Brian (16/11/2026):
- **Cada pago queda registrado** en la colección `pagos`: alumno, fecha, plan, monto cobrado, medio de
  pago, quién lo registró y el vencimiento que dejó. El alumno sigue guardando su último pago y su
  vencimiento, para que las pantallas los lean rápido.
- **Medios de pago:** lista fija: efectivo, transferencia, débito y crédito. Es obligatorio al cobrar
  y en el alta. No viene elegido de antemano, para que quede cómo pagó de verdad.
- **Monto = precio del plan** en ese momento, y no se edita (sin descuentos ni pagos parciales). Se
  guarda una copia: si después cambia el precio, lo cobrado no cambia.
- **El alta es el primer pago:** también pide el medio y queda en el historial.
- **Anular:** solo administración, y solo el **último pago vigente** de un alumno. El alumno vuelve
  a la fecha de pago, al vencimiento y al plan que tenía antes de ese pago. El pago **no se borra**:
  queda marcado como anulado (con fecha y quién lo anuló) y se ve tachado. Se pueden anular varios,
  siempre del último hacia atrás.
- **El pago del alta no se anula** (no hay un estado anterior al que volver): si el alta estuvo mal,
  se corrige desde "Editar alumno" o se elimina el alumno. *Regla propuesta por el equipo de
  desarrollo, pendiente de confirmar.*
- **Si se elimina un alumno, sus pagos se conservan**, con una copia de su nombre y DNI: cuentan para
  la recaudación (HU 13).
- Los alumnos cargados antes de la HU 12 **arrancan con el historial vacío**: de esos pagos no se sabe
  el monto ni el medio, y no se inventan registros.
- El historial lo ven los dos roles, desde el botón "Historial" de Pagos.

### Recaudación por mes (HU 13)
Confirmadas por Brian (16/11/2026):
- Cada pago cuenta en el mes de su **fecha de pago**, no en el que se cargó (si pagó el 30/11 y se
  cargó el 1/12, cuenta en noviembre).
- Los pagos **anulados no suman**.
- La recaudación **empieza en noviembre de 2026**: los pagos anteriores a la HU 12 no guardaban el
  monto. Los meses anteriores no se muestran (mostrarlos en $ 0 confundiría).
- Para el mes elegido se ve: total, cantidad de pagos, monto por medio de pago (para controlar la
  caja), monto por plan y diferencia con el mes anterior. Debajo, un gráfico de los últimos 12 meses.
- Solo administración, dentro de Estadísticas. Inicio, Panel y Pagos no cambian.

### Cuentas del personal (HU 10)
Decididas por el equipo (Sprint 1):
- Las cuentas **no se borran: se desactivan**, y se pueden volver a activar. Una cuenta desactivada no
  puede ingresar, y si tenía la sesión abierta se le corta en el pedido siguiente.
- Las contraseñas las pone y las cambia administración (no hay recuperación por email). Mínimo 8
  caracteres. Al crear una cuenta, administración le pasa la contraseña a la persona.
- El email es único (no distingue mayúsculas) y es el dato para iniciar sesión.
- **Nadie puede cambiar su propio rol ni desactivar su propia cuenta**: en la cuenta propia solo se
  cambian nombre, email y contraseña. Evita quedarse afuera sin querer.
- **Siempre tiene que quedar al menos un administrador activo.** Con la regla anterior esto ya no
  puede pasar desde la app (quien edita es un administrador activo), pero el servidor lo controla igual
  como segunda protección.

### Acceso de los alumnos a la app (GA-18)

Decididas con Brian el 4/12/2026:
- El alumno entra con su **DNI y una contraseña que le pone administración**, igual que el personal
  con su email. No hay registro propio ni recuperación por email: el gimnasio es chico y el alumno
  tiene el mostrador a mano. Mínimo 8 caracteres.
- El acceso **se da y se quita**, no se borra el alumno. Quitarlo solo borra la contraseña: la ficha,
  los pagos y las asistencias quedan intactos.
- El alumno **solo lee** lo suyo. No puede cambiar su ficha, ni ver a otros alumnos, ni entrar a
  ninguna pantalla del personal.
- La sesión del alumno **dura 30 días** (la del personal, 12 horas). Un alumno entra al gimnasio
  varias veces por semana y escribir DNI y contraseña cada vez haría que no use la app; la sesión
  del personal es corta porque la computadora del mostrador queda sola.

### Código QR de ingreso (GA-20)

- Cada alumno tiene un **código aleatorio de 32 caracteres** que lo identifica, guardado en su ficha.
  El QR lleva ese código y **no el DNI ni el número interno**: si alguien le saca una foto a la
  pantalla, no aprende ningún dato del alumno, y el código se puede renovar sin tocar nada más.
- La dirección es: **el alumno muestra, recepción escanea**. La cámara la pone el gimnasio, así que
  nadie puede marcarse presente desde su casa.
- Escanear registra exactamente la misma asistencia que escribir el DNI: mismas validaciones, mismo
  aviso de cuota vencida y el mismo límite de una asistencia por día. Cambia la forma de identificar
  al alumno, no la regla.
- Un QR que no sea de la app se rechaza con un mensaje claro en vez de buscarlo en la base.

### Rutinas (GA-19)

- Administración arma un **catálogo de rutinas** y le asigna una a cada alumno. No se escribe una
  rutina distinta por persona: en un gimnasio chico las rutinas se repiten, y así se cambia una vez
  y les cambia a todos los que la tienen.
- Una rutina tiene nombre (único), objetivo, y hasta 7 días con hasta 20 ejercicios cada uno. De cada
  ejercicio se guardan nombre, series, repeticiones y una nota opcional.
- Tener rutina es **opcional**: un alumno sin rutina usa la app igual.
- Las rutinas **no se borran: se desactivan**, como los planes y las clases. Una rutina desactivada
  no se puede elegir para un alumno nuevo, pero el alumno que ya la tenía la sigue viendo.

### Propuesta de rutina con IA (HU 22)

- La propuesta **nunca se guarda sola**: vuelve como borrador al mismo formulario de alta y la crea
  una persona. Una rutina mal armada es un problema de salud, no un error de tipeo.
- Lo que propone el servicio pasa por **las mismas validaciones que una rutina escrita a mano**. Si no
  pasa, no se muestra a medias: se avisa y se puede volver a pedir.
- Solo **administración** puede pedir una propuesta. Recepción sigue viendo las rutinas, como antes.
- Si el servicio no está disponible o se llegó al límite del día, las rutinas **se siguen armando a
  mano**: la aplicación no depende de él.

### Registro del entrenamiento (HU 23)

- El alumno marca los ejercicios de **su** rutina y anota con cuánto peso y cuántas repeticiones le
  salieron. Un alumno solo puede ver y cargar lo suyo.
- **Una sesión por alumno, por día de la rutina, por día del almanaque.** Si cierra la aplicación en
  medio del entrenamiento y vuelve, encuentra lo que ya había marcado; la semana siguiente, el mismo
  día arranca en blanco y lo anterior queda en el historial.
- **Se guarda solo, sin botón de guardar.** Se usa con el celular en la mano entre serie y serie.
- Los **nombres de los ejercicios los pone el servidor** leyendo la rutina del alumno: la pantalla solo
  manda qué tildó y qué anotó. Así nadie puede guardarse un entrenamiento de ejercicios que no están
  en su rutina.
- Si el profesor le cambia la rutina mientras el alumno la tiene abierta, el guardado responde **409**
  y la pantalla le pide actualizar: no se mezcla lo viejo con lo nuevo.
- **Administración y recepción ven el historial** desde la ficha del alumno, con los ejercicios que
  **no** hizo marcados en gris: ver que siempre se saltea el mismo es lo que le sirve al profesor.

## 6. Arquitectura

```
                 Navegador (computadora o celular)
                              │
                     https://<una sola URL>
                              │
          ┌───────────────────┴────────────────────┐
          │         Servidor Node.js + Express      │
          │                                         │
          │  /api/auth      ─┐  (pública)           │
          │  /api/alumnos   ─┤                      │
          │  /api/ingresos  ─┼─ API REST (JSON)     │
          │  /healthz       ─┘  (pública)           │
          │  /socket.io      → avisos en tiempo real│
          │                    (solo con sesión)    │
          │  /* (resto)      → frontend React       │
          │                    compilado (dist/)    │
          └───────────────────┬────────────────────┘
                              │ Mongoose
                     MongoDB Atlas (nube)
```

Es una arquitectura cliente-servidor con una **SPA** (Single Page Application):

1. El navegador pide la página; Express devuelve el `index.html` y los archivos del frontend compilado.
2. React se ejecuta en el navegador y pide los datos a la API con `fetch` usando rutas relativas.
3. Express valida, consulta o modifica la base de datos con Mongoose y responde en JSON.
4. Cuando un dato cambia, el servidor emite un aviso por **Socket.io** (`alumnos:cambio` o
   `ingresos:cambio`). Las pantallas abiertas en otros dispositivos reciben el aviso y vuelven a pedir
   los datos por la API. Socket.io solo avisa; los datos siempre viajan por la API REST.

### Flujo de inicio de sesión

```
 Navegador                                   Servidor                       MongoDB
    │  POST /api/auth/login {email, password}   │                               │
    │ ─────────────────────────────────────────▶│  busca el usuario por email   │
    │                                           │ ─────────────────────────────▶│
    │                                           │  compara la contraseña con    │
    │                                           │  el hash (bcrypt)             │
    │  200 + Set-Cookie: sesion=<JWT>           │                               │
    │     (httpOnly, SameSite=Strict, 12 h)     │                               │
    │ ◀─────────────────────────────────────────│                               │
    │                                           │                               │
    │  GET /api/alumnos  (la cookie va sola)    │                               │
    │ ─────────────────────────────────────────▶│ requireAuth: verifica el JWT  │
    │                                           │ y que el usuario siga activo  │
    │                                           │ ─────────────────────────────▶│
    │  200 datos  ·  401 sin sesión  ·  403 sin permiso                         │
    │ ◀─────────────────────────────────────────│                               │
```

1. El servidor nunca guarda ni compara contraseñas en texto: solo su **hash** de bcrypt.
2. El token de sesión (**JWT**) viaja en una **cookie httpOnly**: el JavaScript de la página no puede
   leerla. Por eso, al abrir la aplicación, el frontend pregunta `GET /api/auth/yo` para saber si ya hay
   sesión.
3. En cada pedido, `requireAuth` verifica la firma del token y busca al usuario en la base: si lo
   desactivaron o le cambiaron el rol, el cambio rige en el pedido siguiente.
4. `requireRol(...)` controla el rol: **401** = no se sabe quién es; **403** = se sabe, pero no tiene
   permiso.
5. Socket.io acepta la conexión solo con la misma cookie válida.

### Dos tipos de sesión en una sola cookie (GA-18)

Desde GA-18 hay dos clases de usuario: el **personal** (colección `usuarios`) y los **alumnos**
(colección `alumnos`). Se resolvió sin agregar un tercer rol al personal y sin una segunda cookie:

- El token lleva un campo **`tipo`**, que vale `usuario` o `alumno`. Lo pone el servidor al firmarlo,
  así que el navegador no puede cambiarlo.
- Hay **dos middlewares**: `requireAuth` deja pasar solo tokens de tipo `usuario` y `requireAlumno`
  solo los de tipo `alumno`. Cada uno busca a quien corresponda en su colección. Un alumno que pide
  `/api/alumnos` recibe **403**, y un empleado que pide `/api/mi/perfil` también.
- La cookie es **una sola** (`sesion`), con el mismo nombre para los dos: entrar de un lado cierra la
  sesión del otro en ese navegador. Es lo esperable y evita dos sesiones mezcladas en la computadora
  del mostrador.
- `GET /api/auth/yo` mira el `tipo` del token y responde los datos del empleado o los del alumno. El
  frontend usa ese dato para saber a qué lado mandarlo.

¿Por qué el alumno no es un tercer rol del personal? Porque los permisos del personal se calculan por
rol en un solo lugar (`lib/permisos.js`) y agregar ahí un rol que no puede hacer casi nada obligaba a
revisar cada pantalla. Además los alumnos ya existen como colección propia, con su DNI como dato de
ingreso, y no tendría sentido que aparecieran en la pantalla de cuentas del personal.

Cualquier ruta que no sea de la API (por ejemplo `/alumnos`) devuelve el `index.html`, así se puede
refrescar la página en cualquier sección. Las rutas `/api` inexistentes responden un error 404 en JSON,
nunca HTML.

## 7. Tecnologías utilizadas

### Backend
| Tecnología | Uso |
|---|---|
| Node.js (≥ 22.12) | Entorno de ejecución de JavaScript en el servidor. |
| Express 5 | Servidor web, rutas de la API y archivos del frontend. |
| MongoDB Atlas | Base de datos NoSQL en la nube. |
| Mongoose 8 | Modelos, validaciones y consultas a MongoDB. |
| Socket.io 4 | Avisos en tiempo real a las pantallas abiertas. |
| dotenv | Lectura de variables de entorno desde `.env`. |
| bcryptjs | Hash de las contraseñas del personal (versión en JavaScript puro: no requiere compilar nada). |
| jsonwebtoken | Firma y verificación del token de sesión (JWT). |
| cookie-parser | Lectura de la cookie de sesión en Express y en Socket.io. |
| mongoose-paginate-v2 | Instalada en el modelo de alumnos para una futura paginación (todavía no se usa). |
| ES Modules | Sintaxis `import/export` (`"type": "module"`). |

### Frontend
| Tecnología | Uso |
|---|---|
| React 19 | Construcción de la interfaz con componentes. |
| Vite 8 | Servidor de desarrollo y compilación (build) del frontend. |
| React Router 7 | Navegación entre secciones sin recargar la página. |
| Tailwind CSS 4 | Estilos con clases utilitarias; diseño adaptable (responsive). |
| Recharts | Gráficos de la sección Estadísticas (se carga solo al abrir esa sección). |
| lucide-react | Íconos. |
| socket.io-client | Recepción de avisos en tiempo real. |
| qrcode | Dibuja el código QR del alumno en un `canvas` (GA-20). Se carga solo al abrir el carnet. |
| jsqr | Lee el código QR de los cuadros que entrega la cámara (GA-20). Se carga solo al abrir el escáner. |

La cámara no usa ninguna librería de interfaz: se pide con `navigator.mediaDevices.getUserMedia`, los
cuadros se copian a un `canvas` con `requestAnimationFrame` y se le pasan a `jsqr`. Son unas 40 líneas
y evita una dependencia más.

### Herramientas
- Git y GitHub para control de versiones.
- Postman para probar la API.
- Render (previsto) para el hosting.

## 8. Estructura del proyecto

```
gimnasio-app/
├── package.json            # scripts globales: build y start (los usa el hosting)
├── README.md               # guía rápida de uso, API y deploy
├── DOCUMENTACION.md        # este documento
├── CLAUDE.md               # contexto y reglas de trabajo para Claude Code
├── .gitignore              # excluye node_modules, dist y .env
├── backend/
│   ├── package.json
│   ├── server.js           # arranque de Express, Socket.io, rutas, frontend y errores
│   ├── .env                # variables secretas (NO se sube a Git)
│   ├── .env.example        # plantilla sin secretos
│   ├── scripts/
│   │   ├── crearAdmin.js           # seed del primer administrador (npm run seed:admin)
│   │   ├── vincularIngresos.js     # migración: vincula ingresos viejos con su alumno (npm run migrar:ingresos)
│   │   ├── migrarPlanes.js         # migración: plan Mensual para los alumnos sin plan (npm run migrar:planes)
│   │   ├── seedDemo.js             # alumnos de ejemplo para mostrar la app (npm run seed:demo)
│   │   └── seedRutinas.js          # rutinas de ejemplo y reparto entre los alumnos (npm run seed:rutinas)
│   └── src/
│       ├── config/
│       │   ├── db.js               # conexión a MongoDB
│       │   └── auth.js             # JWT y opciones de la cookie de sesión
│       ├── middlewares/
│       │   └── auth.js             # requireAuth, requireRol y requireAlumno
│       ├── dao/models/
│       │   ├── Alumno.js
│       │   ├── Ingreso.js
│       │   ├── Foto.js
│       │   ├── Plan.js
│       │   ├── Pago.js             # historial de pagos (HU 12)
│       │   ├── Clase.js            # turnos del gimnasio
│       │   ├── FichaSalud.js       # archivo del apto físico
│       │   ├── Rutina.js           # catálogo de rutinas (GA-19)
│       │   └── Usuario.js
│       ├── utils/
│       │   └── vencimiento.js      # cálculo del vencimiento según el plan (lógica pura)
│       └── routes/
│           ├── auth.router.js      # login, logout, yo
│           ├── alumnos.router.js
│           ├── ingresos.router.js
│           ├── planes.router.js    # planes de cuota (ver: sesión; crear/editar: administración)
│           ├── pagos.router.js     # anular un pago (solo administración)
│           ├── clases.router.js    # turnos (ver: sesión; crear/editar: administración)
│           ├── rutinas.router.js   # rutinas (ver: sesión; crear/editar: administración, GA-19)
│           ├── mi.router.js        # lo que ve el alumno de sí mismo (solo sesión de alumno, GA-18)
│           └── usuarios.router.js  # cuentas del personal (solo administración)
└── frontend/
    ├── package.json
    ├── vite.config.js      # plugins y proxy de desarrollo hacia el backend
    ├── index.html
    └── src/
        ├── main.jsx                # rutas de la aplicación
        ├── index.css
        ├── pages/                  # Inicio, Panel, Ingresos, Clases, Alumnos, Pagos, Estadísticas, Planes, Rutinas, Personal
        │   └── alumno/             # las tres pantallas del alumno: MiCarnet, MiRutina, MisAsistencias (GA-18)
        ├── components/             # Layout, LayoutAlumno, RutaProtegida, AlumnoForm, UsuarioForm, PlanForm, RutinaForm, AjustesTabs, IngresoRapido, EscanerQr, CodigoQr, AccesoAlumno, RegistrarPago, SelectorMedio, HistorialPagos, Recaudacion, AvisoIngreso, Modal, ui
        ├── context/                # AuthContext (sesión), DatosContext (datos + Socket.io), AvisosContext (toasts)
        ├── hooks/                  # custom hooks: useAuth, useHistorialPagos, useFiltroEstado, useBuscarAlumno, useRecaudacion, useMiPerfil, useMisAsistencias, useMiRutina
        └── lib/                    # api.js, permisos.js, fechas.js, alumnos.js, planes.js, pagos.js, rutinas.js, imagen.js
```

## 9. Modelo de datos (MongoDB)

### Colección `alumnos` (modelo `Alumno`)
| Campo | Tipo | Detalle |
|---|---|---|
| `_id` | ObjectId | Generado por MongoDB. |
| `nombre` | String | Obligatorio. |
| `apellido` | String | Obligatorio. |
| `dni` | String | Obligatorio y **único** (índice único). |
| `email` | String | Obligatorio, se guarda en minúsculas. |
| `fechaPago` | Date | Obligatoria, guardada a medianoche UTC. |
| `fechaVencimiento` | Date | Calculada según el plan (ver reglas de la HU 11). |
| `plan` | ObjectId | Referencia al plan de cuota (con índice). Obligatorio al dar de alta (lo controla la ruta; en el esquema no es `required` para no romper datos sin migrar). |
| `fotoUrl` | String | Ruta a la foto (`/api/alumnos/:id/foto?v=...`) o vacío. |
| `clase` | ObjectId | Clase (turno) a la que viene, o `null` si no tiene turno fijo. Con índice. |
| `fichaSalud.url` | String | Ruta a la ficha de salud (`/api/alumnos/:id/ficha?v=...`) o vacío si no la entregó. |
| `fichaSalud.fecha` | Date | Fecha del apto físico que figura en el certificado, o `null`. |
| `fichaSalud.vence` | Date | Un año después de `fecha`, o `null`. Copia en el alumno para que el listado avise sin bajar archivos. |
| `rutina` | ObjectId | Rutina asignada, o `null` si todavía no tiene (GA-19). Con índice. |
| `acceso.passwordHash` | String | Hash bcrypt de la contraseña con la que entra a la app, o vacío. **`select: false`**: no se trae en ninguna consulta salvo que se pida (GA-18). |
| `acceso.activo` | Boolean | Si hoy puede entrar a la app. |
| `acceso.creadoEn` | Date | Cuándo administración le dio el acceso, o `null`. |
| `codigoQr` | String | 32 caracteres al azar que van dentro del QR. Índice único y disperso (`sparse`): los alumnos que todavía no tienen código no chocan entre sí (GA-20). |

### Colección `ingresos` (modelo `Ingreso`)
| Campo | Tipo | Detalle |
|---|---|---|
| `alumno` | ObjectId | Referencia al alumno que ingresó (con índice). Puede faltar solo en ingresos de alumnos que ya no existían al migrar. |
| `dni` | String | DNI que tenía el alumno el día que ingresó (dato histórico). |
| `fecha` | Date | Fecha y hora exacta del ingreso. |

### Colección `fotos` (modelo `Foto`)
| Campo | Tipo | Detalle |
|---|---|---|
| `alumno` | ObjectId | Referencia al alumno (único: una foto por alumno). |
| `data` | Buffer | Imagen en binario. |
| `contentType` | String | `image/jpeg`, `image/png` o `image/webp`. |

**Decisión de diseño:** las fotos se guardan en una colección aparte para que el listado de alumnos
sea liviano (no viaja la imagen con cada alumno). El navegador pide la foto solo cuando la muestra, y
como la URL cambia con cada foto nueva (`?v=...`), se puede guardar en caché por mucho tiempo.

**Relación alumno–ingreso:** se vincula por el `_id` del alumno (`ingreso.alumno`), que no cambia
nunca. Antes se vinculaba por DNI, y si se corregía el DNI de un alumno sus ingresos anteriores
quedaban "huérfanos" y aparecían como "Alumno eliminado". El ingreso se sigue registrando escribiendo
el DNI en recepción; el servidor busca al alumno y guarda su `_id` y también el DNI de ese momento.
Si se elimina un alumno, sus ingresos se conservan y se muestran como "Alumno eliminado (DNI ...)",
con el DNI guardado.

Los ingresos anteriores a este cambio se vinculan una vez con `npm run migrar:ingresos` (ver
sección 13).

### Colección `clases` (modelo `Clase`)
| Campo | Tipo | Detalle |
|---|---|---|
| `nombre` | String | Obligatorio y **único** (no distingue mayúsculas al validar). |
| `dias` | [Number] | Días de la semana con los números de JavaScript (0 = domingo … 6 = sábado). Al menos uno, sin repetir, y se guardan ordenados de lunes a domingo. |
| `horaInicio` / `horaFin` | String | "HH:MM" en 24 horas; el fin tiene que ser posterior al inicio. |
| `activa` | Boolean | Las clases no se borran: se desactivan. |

### Colección `fichasaluds` (modelo `FichaSalud`)
| Campo | Tipo | Detalle |
|---|---|---|
| `alumno` | ObjectId | Referencia al alumno (único: una ficha por alumno; cargar otra reemplaza la anterior). |
| `data` | Buffer | PDF o imagen en binario. |
| `contentType` | String | `application/pdf`, `image/jpeg`, `image/png` o `image/webp`. |
| `nombreArchivo` | String | Nombre del archivo elegido, sin carpetas ni comillas (viaja en `Content-Disposition`). |
| `fecha` | Date | Fecha del apto físico. |
| `vence` | Date | `fecha` + 1 año. |

Se guarda aparte del alumno por la misma razón que la foto: el listado de alumnos se pide entero
en cada carga y no tiene que arrastrar archivos de varios MB.

### Colección `plans` (modelo `Plan`)
Planes de cuota (Mongoose nombra la colección `plans`).

| Campo | Tipo | Detalle |
|---|---|---|
| `nombre` | String | Obligatorio, **único** (índice único; la ruta además lo controla sin distinguir mayúsculas). |
| `duracion.cantidad` | Number | Entero, 1 o más. |
| `duracion.unidad` | String | `meses` (mes calendario) o `dias` (días fijos). |
| `precio` | Number | Precio vigente en pesos enteros, 0 o más. |
| `diasAviso` | Number | Días antes del vencimiento en que el alumno aparece "por vencer". Por defecto 3. |
| `activo` | Boolean | `true` por defecto. Los planes no se borran: se desactivan. |
| `createdAt`, `updatedAt` | Date | Las agrega Mongoose. |

**Relación alumno–plan:** cada alumno guarda el `_id` de su plan. La API devuelve los alumnos con el
plan completo (`populate`: nombre, duración, precio, aviso y estado), porque las pantallas lo
necesitan para mostrar el precio y calcular el estado de pago.

**Cálculo del vencimiento:** está en `backend/src/utils/vencimiento.js` (`sumarDuracion` y
`calcularVencimiento`), sin base de datos ni Express, para poder probarlo solo. El frontend tiene el
mismo cálculo en `lib/fechas.js`, solo para mostrar el vencimiento antes de guardar; el que vale es el
del servidor.

### Colección `pagos` (modelo `Pago`, HU 12)
Un documento por cada pago registrado: es el historial y la base de la recaudación (HU 13).

| Campo | Tipo | Detalle |
|---|---|---|
| `alumno` | ObjectId | Referencia al alumno (con índice, para traer rápido su historial). |
| `alumnoNombre`, `alumnoDni` | String | Copia de cómo era el alumno ese día: el pago se sigue entendiendo aunque se elimine el alumno. |
| `fecha` | Date | Fecha del pago, a medianoche UTC. |
| `plan`, `planNombre` | ObjectId, String | Plan con el que pagó y una copia de su nombre. |
| `monto` | Number | Lo cobrado: el precio del plan ese día, en pesos enteros. |
| `medio` | String | `efectivo`, `transferencia`, `debito` o `credito`. |
| `usuario`, `usuarioNombre` | ObjectId, String | Cuenta del personal que lo registró. |
| `fechaPagoAnterior`, `vencimientoAnterior`, `planAnterior` | Date, Date, ObjectId | Cómo estaba el alumno antes de este pago. Sirven para anularlo. En el pago del alta quedan en `null`. |
| `vencimientoNuevo` | Date | Vencimiento que dejó el pago. |
| `anulado` | Objeto | `fecha`, `usuario` y `usuarioNombre` de la anulación. Vacío si el pago está vigente. |
| `vigente` | (virtual) | `true` si no fue anulado. No se guarda: Mongoose lo calcula y lo incluye en el JSON. |
| `createdAt`, `updatedAt` | Date | Las agrega Mongoose. El historial se ordena por `createdAt`. |

**Decisión de diseño: copias además de referencias.** En una base relacional se guardaría solo el
`_id` del alumno y del plan. Acá el pago es un **registro histórico**: tiene que mostrar lo que pasó
ese día aunque después se elimine el alumno, se renombre el plan o cambie el precio. Por eso guarda el
`_id` (para vincular) y también una copia de los datos que se muestran.

**Transacciones:** registrar un pago cambia dos documentos (el alumno y el pago nuevo), y anularlo
también (el pago y el alumno). Se guardan dentro de una **transacción de MongoDB**
(`mongoose.connection.transaction`): se guardan los dos o ninguno. Así nunca queda un alumno renovado
sin su pago en el historial, ni un pago anulado con el alumno sin restaurar. MongoDB Atlas lo permite
porque siempre funciona como *replica set*.

**Recaudación con `aggregate` (HU 13):** en vez de traer todos los pagos y sumarlos en JavaScript,
la base hace el trabajo con un *pipeline* de agregación:
1. `$match`: solo los pagos vigentes (`anulado.fecha` vacío) entre el primer día del mes inicial y el
   primer día del mes siguiente al actual.
2. `$facet`: tres agrupaciones sobre los mismos pagos en un solo viaje a la base. Cada una usa
   `$group` con `$dateToString` (`"%Y-%m"`) para el mes y `$sum` para sumar: totales por mes, por mes
   y medio, y por mes y plan (con el nombre guardado en el pago).

Al servidor solo llegan los totales. Después la ruta completa con $ 0 los meses sin pagos, para que el
gráfico no tenga huecos. Como las fechas de pago están a medianoche UTC, agrupar por mes en UTC da el
mes correcto.

**¿Por qué solo se anula el último?** Cada pago guarda cómo estaba el alumno justo antes. Si se anulan
en orden (del último hacia atrás), volver al estado anterior siempre es correcto. Anular uno del medio
obligaría a recalcular todos los que vinieron después.

### Colección `usuarios` (modelo `Usuario`)
Cuentas del personal del gimnasio (no de los alumnos).

| Campo | Tipo | Detalle |
|---|---|---|
| `nombre` | String | Obligatorio. |
| `email` | String | Obligatorio, **único**, se guarda en minúsculas. Es el dato para iniciar sesión. |
| `passwordHash` | String | Hash bcrypt de la contraseña (nunca la contraseña). `select: false`: no viaja en las consultas ni en las respuestas de la API. |
| `rol` | String | `administracion` o `recepcion`. |
| `activo` | Boolean | `true` por defecto. Las cuentas no se borran: se desactivan, y una cuenta inactiva no puede ingresar. |
| `createdAt`, `updatedAt` | Date | Fechas de alta y última modificación (las agrega Mongoose). |

El primer administrador se crea con `npm run seed:admin`, a partir de las variables `ADMIN_NOMBRE`,
`ADMIN_EMAIL` y `ADMIN_PASSWORD` (mínimo 8 caracteres). Si el email ya existe, el script no lo modifica.

### Colección `rutinas` (modelo `Rutina`, GA-19)
Catálogo de rutinas de entrenamiento. Cada alumno puede tener una asignada.

| Campo | Tipo | Detalle |
|---|---|---|
| `nombre` | String | Obligatorio y **único** (no distingue mayúsculas). |
| `objetivo` | String | Uno de: `general`, `fuerza`, `hipertrofia`, `tonificacion`, `resistencia`, `rehabilitacion`. |
| `dias` | Array | Hasta 7 días. Cada día tiene `nombre` (por ejemplo "Día 1 · Empuje") y sus ejercicios. |
| `dias[].ejercicios` | Array | Hasta 20 por día. Cada ejercicio: `nombre`, `series` (1 a 20), `repeticiones` (texto, porque puede ser "12" o "10 a 12" o "30 segundos") y `nota` opcional. |
| `activa` | Boolean | `true` por defecto. Las rutinas no se borran: se desactivan. |
| `createdAt`, `updatedAt` | Date | Las agrega Mongoose. |

Los días y los ejercicios son **subdocumentos con `_id: false`**: son parte de la rutina, no cosas que
se busquen o se referencien por separado, así que no necesitan identificador propio y el documento
queda más corto.

`repeticiones` se guarda como **texto y no como número** a propósito: en una rutina real se escribe
"10 a 12", "al fallo" o "30 segundos", y un número obligaría a inventar una regla para cada caso.

### Colección `sesionentrenamientos` (modelo `SesionEntrenamiento`, HU 23)
La hoja del cuaderno de entrenamiento del alumno: qué día entrenó, qué ejercicios de su rutina marcó
como hechos y qué anotó en cada uno.

| Campo | Tipo | Detalle |
|---|---|---|
| `alumno` | ObjectId | Referencia a `Alumno`. Obligatorio. |
| `rutina` | ObjectId | Referencia a `Rutina`: qué rutina estaba haciendo ese día. |
| `diaIndice` | Number | Qué día de la rutina (0 en adelante). |
| `diaTitulo` | String | Copia del título del día ("Día 1 · Empuje"). |
| `fecha` | Date | Medianoche UTC del día del almanaque argentino (`utils/dias.js`). |
| `ejercicios[]` | Array | Hasta `MAX_EJERCICIOS`. Cada uno: `nombre`, `hecho` (booleano), `peso`, `repeticiones` y `nota`. |
| `createdAt`, `updatedAt` | Date | Las agrega Mongoose. |

Índices: `{ alumno, fecha, diaIndice }` **único** —es la regla "una sesión por alumno, por día de la
rutina, por día del almanaque", la misma forma que ya tiene la asistencia— y `{ alumno, fecha: -1 }`
para leer el historial del más nuevo al más viejo.

Tres decisiones que conviene explicar:

- **El nombre del ejercicio y el título del día se copian** en lugar de apuntar a la rutina. La rutina
  cambia: si el profesor le cambia los ejercicios en marzo, lo que el alumno hizo en enero tiene que
  seguir leyéndose como lo que hizo en enero.
- **`peso` y `repeticiones` son texto, no números.** En el gimnasio se anota "20", "20 kg", "barra
  sola", "con banda", "12, 10, 8" o "llegué a 6". Un número obligaría a inventar una regla para cada
  caso, igual que pasa con `repeticiones` en la rutina.
- **La fecha es el día del almanaque argentino, no el del servidor.** Render corre en el exterior, así
  que "hoy" se calcula con `hoyEnArgentina()`, que devuelve medianoche UTC del día local. Es lo que
  hace que la clave única funcione.

## 10. API REST

Todas las respuestas son JSON. Los errores tienen siempre el formato `{ "error": "mensaje" }`.

Columna **Acceso**: *pública* = sin sesión; *sesión* = cualquier rol del personal con sesión iniciada;
*admin* = solo administración; *alumno* = solo una sesión de alumno. Sin sesión, las rutas protegidas
responden **401**; con un rol sin permiso, **403**. Una sesión de alumno en una ruta del personal (o al
revés) también da **403**.

| Método | Ruta | Acceso | Descripción | Respuestas principales |
|---|---|---|---|---|
| POST | `/api/auth/login` | pública | Iniciar sesión (`email`, `password`); deja la cookie `sesion` | 200, 400, 401 (datos incorrectos), 403 (cuenta desactivada) |
| POST | `/api/auth/logout` | pública | Cerrar sesión (borra la cookie) | 200 |
| POST | `/api/auth/alumno/login` | pública | Iniciar sesión un alumno (`dni`, `password`); deja la cookie `sesion` por 30 días | 200, 400, 401 (datos incorrectos o sin acceso dado) |
| GET | `/api/auth/yo` | sesión o alumno | Quién tiene la sesión actual: devuelve el empleado o el alumno según el tipo de token | 200, 401 |
| GET | `/api/alumnos` | sesión | Lista de alumnos ordenada por apellido y nombre, con su plan | 200 |
| POST | `/api/alumnos` | sesión | Crear alumno (`plan` obligatorio y activo; `medio` obligatorio). Registra el primer pago en el historial | 201, 400 (datos inválidos, plan inexistente/inactivo o sin medio), 409 (DNI repetido) |
| GET | `/api/alumnos/dni/:dni` | sesión | Buscar alumno por DNI | 200, 404 |
| PUT | `/api/alumnos/:id` | sesión | Editar alumno (`plan` opcional; recalcula el vencimiento solo si cambia la fecha de pago) | 200, 400, 404, 409 |
| DELETE | `/api/alumnos/:id` | **admin** | Eliminar alumno, su foto y su ficha de salud (sus pagos se conservan) | 200, 400 (ID inválido), 403, 404 |
| POST | `/api/alumnos/:id/pago` | sesión | Registrar pago (`medio` obligatorio; `fechaPago` opcional, por defecto hoy; `plan` opcional, por defecto el suyo, tiene que estar activo). Devuelve el alumno y, en `pago`, el registro del historial | 200, 400, 404 |
| GET | `/api/alumnos/:id/pagos` | sesión | Historial de pagos del alumno, del más reciente al más viejo (incluye los anulados) | 200, 400, 404 |
| GET | `/api/pagos/recaudacion?meses=12` | **admin** | Recaudación por mes desde noviembre de 2026 hasta el mes actual (`meses` entre 1 y 24, por defecto 12): `[{ mes, total, cantidad, porMedio, porPlan }]` | 200, 400 (`meses` inválido), 403 |
| POST | `/api/pagos/:id/anular` | **admin** | Anular el último pago vigente del alumno (el alumno vuelve al estado anterior) | 200, 400 (ID inválido), 403, 404, 409 (no es el último, ya anulado o es el del alta) |
| GET | `/api/alumnos/:id/ficha` | sesión | Obtener la ficha de salud (PDF o imagen, `inline`) | 200 (archivo), 404 |
| PUT | `/api/alumnos/:id/ficha` | sesión | Subir la ficha (`archivo` como data URL base64, `fecha` del apto obligatoria y no futura, `nombreArchivo` opcional). Calcula el vencimiento al año | 200, 400, 404, 413 (más de 4 MB) |
| DELETE | `/api/alumnos/:id/ficha` | sesión | Quitar la ficha de salud | 200, 404 |
| GET | `/api/alumnos/:id/foto` | sesión | Obtener la foto | 200 (imagen), 404 |
| PUT | `/api/alumnos/:id/foto` | sesión | Subir foto (`imagen` como data URL base64) | 200, 400, 404, 413 |
| DELETE | `/api/alumnos/:id/foto` | sesión | Quitar la foto | 200, 404 |
| PUT | `/api/alumnos/:id/acceso` | **admin** | Darle acceso a la app o cambiarle la contraseña (`password`, mínimo 8). Le crea el código QR si no tenía | 200, 400, 403, 404 |
| DELETE | `/api/alumnos/:id/acceso` | **admin** | Quitarle el acceso (borra la contraseña; el alumno y sus datos quedan) | 200, 400, 403, 404 |
| POST | `/api/alumnos/:id/qr` | **admin** | Renovarle el código QR (el anterior deja de servir) | 200, 400, 403, 404 |
| GET | `/api/ingresos` | sesión | Lista de ingresos, más recientes primero | 200 |
| POST | `/api/ingresos` | sesión | Registrar la asistencia por `dni`; devuelve también el alumno. Buscar por nombre es del lado del cliente: se elige un alumno y se envía su DNI | 201, 400, 404 |
| POST | `/api/ingresos/qr` | sesión | Registrar la asistencia con el `codigo` que venía en el QR. Mismas reglas y misma respuesta que por DNI | 201, 400 (código con formato que no es de la app), 404 (no hay alumno con ese código) |
| GET | `/api/clases` | sesión | Clases (activas primero, por hora y nombre), incluidas las desactivadas | 200 |
| POST | `/api/clases` | **admin** | Crear clase (`nombre`, `dias`, `horaInicio`, `horaFin`) | 201, 400, 403, 409 (nombre repetido) |
| PUT | `/api/clases/:id` | **admin** | Editar clase (mismos campos + `activa`, booleano obligatorio). No hay DELETE: se desactiva | 200, 400, 403, 404, 409 |
| GET | `/api/clases/:id/alumnos` | sesión | Alumnos anotados en esa clase, por apellido y nombre | 200, 400, 404 |
| GET | `/api/planes` | sesión | Planes (activos primero, por nombre), incluidos los desactivados | 200 |
| POST | `/api/planes` | **admin** | Crear plan (`nombre`, `duracion: { cantidad, unidad }`, `precio`, `diasAviso` y `clasesPorSemana` opcionales) | 201, 400, 403, 409 (nombre repetido) |
| PUT | `/api/planes/:id` | **admin** | Editar plan (mismos campos + `activo`, booleano obligatorio). No hay DELETE: se desactiva | 200, 400, 403, 404, 409 |
| GET | `/api/rutinas` | sesión | Rutinas (activas primero, por nombre), incluidas las desactivadas | 200 |
| POST | `/api/rutinas` | **admin** | Crear rutina (`nombre`, `objetivo`, `dias`) | 201, 400, 403, 409 (nombre repetido) |
| PUT | `/api/rutinas/:id` | **admin** | Editar rutina (mismos campos + `activa`, booleano obligatorio). No hay DELETE: se desactiva | 200, 400, 403, 404, 409 |
| GET | `/api/rutinas/conteos` | sesión | Cuántos alumnos tiene asignada cada rutina, en un solo pedido | 200 |
| GET | `/api/mi/perfil` | **alumno** | Sus datos: nombre, DNI, plan, turno, estado de la cuota, apto físico y su código QR | 200, 401 |
| GET | `/api/mi/asistencias` | **alumno** | Sus últimas 40 asistencias y los totales de la semana y de los últimos 30 días | 200, 401 |
| GET | `/api/mi/rutina` | **alumno** | La rutina que tiene asignada, o `null` | 200, 401 |
| GET | `/api/mi/entrenamientos` | **alumno** | Lo que marcó hoy y sus sesiones anteriores, para "la última vez" y el historial (HU 23) | 200, 401 |
| PUT | `/api/mi/entrenamientos` | **alumno** | Guardar lo que marcó de un día (`diaIndice` y la lista entera de `ejercicios`). Crea la sesión del día o la actualiza (HU 23) | 200, 400 (ese día no es de su rutina), 401, 409 (sin rutina asignada, o la rutina cambió) |
| GET | `/api/alumnos/:id/entrenamientos` | sesión | Las últimas 30 sesiones del alumno, para el historial de su ficha (HU 23) | 200, 400, 404 |
| POST | `/api/rutinas/sugerir` | **admin** | Pedir una propuesta de rutina (objetivo, días, nivel y aclaración libre). **No guarda nada**: devuelve el borrador (HU 22) | 200, 400, 403, 502 (la propuesta no pasó la validación), 503 (el servicio no contesta) |
| GET | `/api/rutinas/ia/estado` | **admin** | Si hay clave cargada; sin ella el panel de la propuesta no se dibuja (HU 22) | 200 |
| GET | `/api/usuarios` | **admin** | Cuentas del personal (activas primero, por nombre), sin el hash | 200, 403 |
| POST | `/api/usuarios` | **admin** | Crear cuenta (`nombre`, `email`, `rol`, `password`) | 201, 400, 403, 409 (email repetido) |
| PUT | `/api/usuarios/:id` | **admin** | Editar `nombre`, `email`, `rol` y `activo` (booleano, obligatorio) | 200, 400 (datos inválidos o cambio sobre la propia cuenta), 403, 404, 409 (email repetido o último admin) |
| PUT | `/api/usuarios/:id/password` | **admin** | Poner una contraseña nueva (`password`) | 200, 400, 403, 404 |
| GET | `/healthz` (o `/health`) | pública | Estado del servidor y de la base de datos | 200, 503 |

> **Estadísticas** no tiene una ruta propia: se calcula en el navegador con `/api/alumnos` e
> `/api/ingresos`, que recepción necesita para trabajar. Por eso la restricción de Estadísticas a
> administración es de la interfaz (no aparece en el menú y la ruta muestra "No tenés acceso").

Ejemplo de creación de alumno:

```http
POST /api/alumnos
Content-Type: application/json

{
  "nombre": "Juan",
  "apellido": "Pérez",
  "dni": "12.345.678",
  "email": "juan@ejemplo.com",
  "fechaPago": "2026-11-01",
  "plan": "<_id del plan Mensual>",
  "medio": "efectivo"
}
```

Respuesta `201 Created`: el alumno guardado con `_id`, `dni: "12345678"`,
`fechaVencimiento` = 01/12/2026 y el plan completo. Además queda su primer pago en `pagos`.

### Manejo de errores en el servidor
- Validación propia de los datos antes de guardar (mensajes claros en español).
- DNI duplicado: se consulta antes de guardar y, además, se captura el error `11000` del índice único
  de MongoDB, por si dos pedidos llegan al mismo tiempo.
- ID con formato inválido (`CastError`) → 400.
- JSON mal formado → 400. Cuerpo demasiado grande (más de 1 MB) → 413.
- Cualquier otro error → 500 con un mensaje genérico (el detalle queda solo en los logs del servidor).

## 11. Frontend: decisiones de diseño

- **Capa de API única (`lib/api.js`):** todas las llamadas pasan por una función que usa rutas
  relativas, traduce los errores del servidor a mensajes legibles y detecta la falta de conexión.
- **Estado global con Context (`DatosContext`):** alumnos e ingresos se cargan una vez y se comparten
  entre todas las secciones. Se recargan tras crear, editar, eliminar o pagar, y también cuando llega
  un aviso por Socket.io o se recupera la conexión. Así nunca hace falta recargar la página.
- **Avisos (`AvisosContext`):** mensajes temporales de éxito, alerta o error.
- **Fechas (`lib/fechas.js`):** las fechas de pago se guardan a medianoche UTC y se muestran en UTC,
  para que no "salten" un día por la zona horaria. Los ingresos (momento exacto) se muestran en hora
  de Argentina (`America/Argentina/Buenos_Aires`). Formato `es-AR`.
- **Fotos (`lib/imagen.js`):** antes de subirla, la foto se achica en el navegador a 400 px como máximo
  y se convierte a JPEG (≈30–60 KB). El servidor además valida el tipo y el tamaño (máx. 600 KB).
- **Validación doble:** el formulario aplica las mismas reglas que el backend para avisar antes de
  enviar; el backend vuelve a validar porque nunca hay que confiar solo en el cliente.
- **Diseño responsive:** menú lateral en computadora y barra inferior en celular.
- **Carga diferida:** la sección Estadísticas (que incluye la librería de gráficos) se descarga solo
  cuando se abre, para que el resto cargue más rápido.
- **Accesibilidad:** etiquetas para lectores de pantalla, roles `alert`/`status` en los mensajes y
  navegación con teclado.
- **Sesión (`AuthContext` + custom hook `useAuth`):** guarda quién inició sesión y ofrece `ingresar` y
  `salir`. Cualquier componente la obtiene con `const { usuario, salir } = useAuth()`. El hook avisa con
  un error claro si se usa fuera del Provider.
- **Rutas protegidas (`RutaProtegida`):** mientras se verifica la sesión muestra "Verificando sesión…";
  sin sesión lleva al Inicio recordando a qué pantalla quería ir (salvo que haya tocado "Salir"); sin
  permiso muestra "No tenés acceso a esta sección".
- **Permisos en un solo lugar (`lib/permisos.js`):** la función `puede(usuario, permiso)` la usan el
  menú, las rutas y los botones. Es solo para la interfaz: la seguridad real está en el backend.
- **Sesión vencida:** si cualquier pedido responde 401 (o el servidor rechaza el socket), `api.js`
  avisa a `AuthContext`, que cierra la sesión en pantalla y muestra un aviso. Un solo camino para todos
  los casos.
- **`DatosContext` dentro de la parte protegida:** sin sesión no se piden datos ni se abre el socket;
  al cerrar sesión se desmonta y la conexión se corta.
- **Planes en `DatosContext`:** a diferencia del personal, los planes los usan varias pantallas
  (formulario de alumno, registrar pago, Ajustes), así que se cargan junto con alumnos e ingresos. El
  servidor avisa `planes:cambio` por Socket.io y se recargan planes y alumnos (los alumnos traen el
  precio y los días de aviso de su plan).
- **Selector de plan:** muestra "Nombre · $ precio". En el alta, si hay un solo plan activo ya viene
  elegido. Debajo de la fecha de pago se ve el vencimiento que va a quedar, calculado con las mismas
  reglas que el servidor; al editar, si se cambia el plan, avisa "El plan nuevo se aplica desde el
  próximo pago".
- **Registrar pago:** muestra plan, precio y nuevo vencimiento antes de confirmar; el botón dice el
  monto ("Registrar $ 25.000") cuando el precio es mayor que 0. Si el plan del alumno se desactivó,
  pide elegir otro.
- **Custom hooks propios (`hooks/`):** además de `useAuth`, hay dos que juntan lógica que se repetía
  o que ensuciaba los componentes:
  - `useHistorialPagos(alumnoId)` trae el historial y devuelve `{ pagos, cargando, error, recargar,
    anulable }`. Descarta la respuesta si cambió el alumno antes de que llegue (así no se ve un instante
    el historial de otro). `anulable` aplica las mismas reglas que el servidor: el último vigente, y no
    el del alta.
  - `useFiltroEstado(alumnos, { enUrl })` calcula el estado de cada alumno, las cantidades por estado y
    el filtro elegido. Antes ese código estaba copiado en Pagos y en Alumnos. En Pagos el filtro vive en
    la dirección (`?estado=vencido`, para llegar desde el Panel); en Alumnos, solo en memoria.
  - `useBuscarAlumno(texto)` busca sobre los alumnos que ya están en `DatosContext` (sin pedirle nada al
    servidor en cada tecla) y devuelve `{ sugerencias, exacto, total }`: `exacto` es el alumno cuyo DNI
    coincide entero, y `sugerencias` las coincidencias por nombre, apellido o parte del DNI, sin tildes.
- **Registrar asistencia (`IngresoRapido`):** el campo acepta DNI o nombre. Con el DNI completo (o una
  sola coincidencia) Enter registra directo, que es el camino rápido del mostrador; con un nombre
  ambiguo aparece la lista con foto, DNI y estado, y se elige. Al registrar, además del estado de la
  cuota avisa si al alumno le falta el apto físico: es el momento en que lo tenés enfrente para pedírselo.
  En los datos la colección sigue llamándose `ingresos`; "asistencia" es el lenguaje de la interfaz.
- **Ficha de salud en el formulario del alumno:** bloque aparte con el estado actual ("Sin ficha",
  "Ficha vencida", "Ficha al día"), enlace para abrir el archivo, botón para adjuntar o reemplazar y la
  fecha del apto, que solo se pide cuando hay archivo nuevo. El alumno se guarda primero y los archivos
  después: si falla la foto o la ficha, se avisa cuál falló pero el alumno no se pierde.
- **Lista de la clase (`ListaClase`):** debajo del buscador, en Asistencia, aparece la clase que está
  pasando con sus alumnos: se registra la asistencia tocando el nombre. Quien ya vino hoy queda tildado,
  en verde y sin poder tocarse de nuevo, y el encabezado dice cuántos van ("4 de 5 marcados"). Si hoy
  hay más de un turno, se cambia con un selector. Los alumnos se filtran en el navegador con la lista
  que ya tiene `DatosContext`: no hace falta pedir nada más al servidor.
- **Por qué va en Asistencia y no en el Panel:** el Panel es una de las tres pantallas del prototipo de
  la materia y ya tiene sus tres grupos justificados. La lista por clic es una segunda vía para la misma
  tarea, así que vive en la pantalla de Asistencia, al lado del buscador.
- **Clases es una sección del menú, no una pestaña de Ajustes** (pedido de Brian, 25/11/2026): los turnos
  se consultan todos los días y recepción también los necesita, así que no corresponde esconderlos en
  Ajustes, que es configuración de administración. En la barra del celular entran los siete ítems:
  "Asistencia" y "Estadísticas" se acortan a "Asist." y "Estadíst." (el texto más ancho, "Alumnos", ocupa
  44 px de los 56 que le tocan a cada ítem en una pantalla de 390 px).
- **"Presente", no "registrada":** en la lista de la clase el alumno marcado dice **Presente** en verde,
  porque "registrado" se confunde con dar de alta a un alumno nuevo; el que falta dice "Tocá para marcar
  presente" y el encabezado cuenta "4 de 5 presentes".
- **Ficha en el listado y en el Panel:** la pastilla de ficha solo aparece cuando hay algo para resolver,
  para no competir con el estado de la cuota. El Panel suma un quinto indicador, "Ficha a revisar", que
  lleva a `/alumnos?ficha=pendiente`; en celular ocupa las dos columnas y pone el número al lado del
  texto, para no empujar de más lo que sigue.
- **Días de la clase con botones (`ClaseForm`):** los siete días son botones que se encienden y se
  apagan (`aria-pressed`), en vez de un desplegable múltiple: se ven todos a la vez y se eligen con un toque.
- **Aviso de clases por semana:** al registrar la asistencia se cuentan las del alumno desde el lunes;
  si pasa lo que cubre su plan, aparece "Va 4 clases esta semana y el plan cubre 1" en ámbar, junto al
  estado de la cuota. Es un aviso, no un bloqueo.
- **Medio de pago con botones (`SelectorMedio`):** 4 botones grandes en vez de una lista desplegable:
  se ven todas las opciones y se eligen con un toque (más rápido en el mostrador y en el celular).
  Funcionan como un grupo de radio (`role="radiogroup"`, `aria-checked`) para lectores de pantalla.
- **Registrar pago (HU 12):** debajo del medio aparece **"A cobrar $ X"** en grande. El aviso final dice
  el monto y el medio ("Pago de $ 25.000 en efectivo registrado…").
- **Historial (`HistorialPagos`):** fecha y monto arriba y en negrita (lo primero que se busca); abajo
  plan, medio, hasta cuándo cubre y quién lo registró. Los anulados se ven tachados, con quién y cuándo
  los anuló. La confirmación de anular aparece dentro del mismo modal (no una ventana sobre otra) y dice
  a qué fecha vuelve el vencimiento.
- **Recaudación (`Recaudacion` + custom hook `useRecaudacion`):** el hook trae los datos y guarda el
  mes elegido por su nombre (`"2026-11"`), no por su posición, para que no salte a otro mes cuando llegan
  datos nuevos. Calcula también el mes anterior y la diferencia. Se actualiza solo: cuando se registra o
  anula un pago, el servidor avisa `alumnos:cambio`, `DatosContext` recarga los alumnos y el hook toma
  ese cambio como señal para volver a pedir la recaudación. El componente va de lo general a lo
  particular (total, desglose, evolución), muestra los 4 medios aunque alguno esté en $ 0, y no usa
  verde, amarillo ni rojo porque en la app esos colores significan el estado de la cuota. Tocar una
  barra del gráfico elige ese mes; el selector hace lo mismo con teclado.
- **Ajustes con pestañas:** Planes y Personal son dos rutas (`/planes`, `/personal`) con pestañas
  arriba (`AjustesTabs`). El ítem "Ajustes" del menú queda marcado en las dos.
- **Pantalla Personal:** la lista de cuentas no va en `DatosContext` porque solo la usa esta pantalla:
  se pide al entrar, y recepción nunca la descarga. El formulario de edición no toca la contraseña ni
  el estado activo; cada uno tiene su botón (la contraseña se escribe dos veces, y desactivar pide
  confirmación). En la cuenta propia el rol aparece bloqueado y no está el botón de desactivar.
- **`actualizarUsuario` en `AuthContext`:** si administración edita su propia cuenta, el menú muestra
  el nombre nuevo sin recargar. Solo cambia los datos en pantalla; la cookie de sesión sigue igual.

### Pantalla Pagos con planes (prototipo de Arquitectura y diseño de interfaces)
Con la HU 11 cada fila de Pagos muestra, además del vencimiento, el **plan y su precio vigente**
("Mensual · $ 25.000"): es lo que recepción tiene que cobrar al renovar. El diálogo "Registrar pago"
muestra el plan (se puede cambiar), el precio, y el **nuevo vencimiento antes de confirmar**
(visibilidad del estado del sistema y prevención de errores).

### Pantalla Pagos con historial (HU 12)
Cada fila de Pagos suma el botón **Historial**. Al cobrar se elige el medio y se ve el monto a cobrar.
Para la materia: *visibilidad del estado del sistema* (monto y nuevo vencimiento antes de confirmar),
*control y libertad* (anular un error), *prevención de errores* (solo se ofrece anular el pago que se
puede anular, con confirmación) y *reconocer antes que recordar* (todos los medios visibles a la vez).

### Pantalla de Inicio (prototipo de Arquitectura y diseño de interfaces)

| Criterio | Cómo se resolvió |
|---|---|
| Propuesta de valor clara | Título "Cuotas e ingresos del gimnasio, bajo control." y una frase que dice para quién es y qué resuelve; tres beneficios concretos con íconos. |
| Botón "Ingresar" evidente | Botón de ancho completo, el elemento más contrastado del formulario; también se envía con Enter. |
| Texto e imagen equilibrados | En computadora, pantalla dividida en dos mitades: a la izquierda la propuesta de valor con una ilustración de la app (datos de ejemplo); a la derecha, el formulario. En celular, la propuesta va arriba (sin la ilustración, para no alejar el formulario) y el formulario abajo. |
| Errores comprensibles | Validación antes de enviar, con el mensaje debajo de cada campo ("Escribí tu email.", "Revisá el email: falta la @ o el dominio"). Los errores del servidor aparecen en un recuadro rojo con ícono: "Email o contraseña incorrectos.", "Tu cuenta está desactivada. Hablá con administración." o "No se pudo conectar con el servidor". |
| Prevención y recuperación | Botón para mostrar u ocultar la contraseña; al fallar, se borra solo la contraseña (el email queda escrito); texto de ayuda: "¿No tenés cuenta u olvidaste la contraseña? Pedísela a administración." |
| Consistencia | Mismos colores, tipografía, marca y componentes (`Boton`, `Campo`) que el resto de la aplicación. |
| Accesibilidad | Etiquetas en todos los campos, `autocomplete` para que el navegador ofrezca guardar la contraseña, `aria-invalid` en campos con error y `role="alert"` en el error del servidor. |

La ilustración es un SVG propio con datos ficticios; se puede reemplazar por una foto real del
gimnasio sin cambiar el resto de la pantalla.

Desde GA-18 el formulario empieza con la pregunta **"¿Quién sos?"**, con dos opciones: *Trabajo acá*
y *Soy alumno*. Según la elegida cambia el primer campo (email o DNI) y a qué ruta se envía.

Se usaron **dos `radio` nativos** con aspecto de botones, y no el patrón de pestañas con `role="tab"`.
La guía de patrones web dice que las pestañas son para mostrar una parte u otra de la misma pantalla,
no para elegir entre dos caminos: con radios, el teclado se mueve con las flechas, el lector de
pantalla dice "opción 1 de 2" y el valor viaja en el formulario, sin escribir nada de JavaScript.

### Pantallas del alumno (GA-18)

- **Diseñadas para el celular primero.** El alumno entra desde su teléfono, en la puerta del gimnasio:
  una sola columna, un menú fijo abajo con tres destinos y nada más.
- **Layout propio** (`LayoutAlumno`), separado del `Layout` del personal. No comparte el menú lateral,
  ni los avisos de conexión, ni el `DatosProvider`: el alumno no necesita la lista de alumnos ni los
  pagos, así que no se descargan.
- **El QR es lo primero que se ve.** Es a lo que el alumno entra el 90 % de las veces, así que está
  arriba de todo, grande, con el nombre y el DNI debajo para que en el mostrador puedan confirmar que
  es él, y con el aviso "Si no lo lee, subí el brillo de la pantalla".
- El perfil se pide **una sola vez** en el layout y se reparte a las tres pantallas con
  `useOutletContext`, en lugar de que cada una lo vuelva a pedir.
- Las dos librerías del QR (`qrcode` para dibujarlo y `jsqr` para leerlo) se cargan con `React.lazy`,
  o sea **solo cuando hacen falta**: pesan 24 KB y 133 KB, y quien entra a ver su rutina no las baja.

### Accesibilidad

No es una sección que se agregó al final: está repartida por toda la interfaz desde el principio.
Lo que hay hoy, contado sobre el código del frontend:

| Qué | Cuántos | Para qué |
|---|---|---|
| `aria-label` | 25 | Botones que de otro modo el lector de pantalla anunciaría solo como "botón". |
| `aria-hidden` | 86 | Los íconos decorativos no se leen dos veces. |
| Textos solo para lectores (`sr-only`) | 13 | Encabezados y leyendas que la vista no necesita pero el oído sí. |
| Regiones que se anuncian solas (`aria-live`, `role="alert"`/`status`) | 7 | Un pago registrado o un error se escuchan sin tener que buscarlos. |
| `aria-invalid` | 4 | El campo con error se anuncia como inválido, no solo se pinta de rojo. |
| Estilos de foco visible (`focus-visible`) | 22 | Se puede recorrer la aplicación con el teclado y ver siempre dónde se está parado. |

Tres decisiones que vale la pena nombrar:

- **Ningún control va solo con ícono**, tampoco en el celular. Salió de la prueba de uso: el único
  botón que era solo un ícono ("Historial") fue el único que una persona no pudo encontrar.
- **El estado no se indica solo con color.** El selector "Trabajo acá / Soy alumno" cambia además el
  fondo y el grosor de la letra, y son dos `radio` nativos, así que el teclado y el lector de pantalla
  los entienden sin ayuda.
- **Se respeta el ajuste de "menos movimiento" del sistema operativo** (`prefers-reduced-motion`, en
  `index.css`): quien lo tiene activado no ve animaciones ni transiciones. Es el criterio 2.3.3 de las
  pautas, y no obliga a configurar nada adentro de la aplicación.

Lo que falta, anotado con honestidad: el aviso de entrada del alumno lleva al alumno a su rutina a
los 4 segundos. Ese límite de tiempo es cómodo para casi todo el mundo, pero las pautas piden poder
desactivarlo (criterio 2.2.1); hoy se puede frenar tocando "Quedarme acá", y la opción de apagarlo
del todo queda anotada para la versión siguiente.

## 12. Seguridad

- La URI de MongoDB (con usuario y contraseña) se guarda en la variable de entorno `MONGO_URI`, en el
  archivo `backend/.env`, que está excluido de Git por `.gitignore`. Se versiona solo `.env.example`
  sin datos reales.
- En el hosting, `MONGO_URI` se configura como variable secreta.
- El frontend no contiene ninguna credencial: solo habla con su propio servidor.
- La URI nunca se imprime en consola.
- Como en una etapa del desarrollo la credencial se compartió fuera del proyecto, se recomienda
  cambiar la contraseña del usuario de la base en Atlas antes de la entrega.
- Recomendaciones para Atlas: usuario con permisos mínimos (lectura/escritura solo en la base del
  gimnasio) y Network Access limitado a las IP del hosting cuando sea posible.
- Límite de tamaño de las peticiones (1 MB) y validación de imágenes.

### Inicio de sesión y permisos
- **Contraseñas:** se guarda solo el hash de bcrypt (costo 10), nunca la contraseña. Mínimo 8 caracteres.
- **Token de sesión (JWT):** firmado con `JWT_SECRET` (variable secreta de al menos 32 caracteres; sin
  ella el servidor no arranca), algoritmo fijo HS256 y vencimiento de 12 horas. Guarda solo el id y el
  rol del usuario: va firmado, no cifrado, así que no lleva datos sensibles.
- **Cookie `sesion`:** `httpOnly` (el JavaScript de la página no puede leerla, lo que protege ante XSS),
  `SameSite=Strict` (el navegador no la manda desde otros sitios, lo que protege ante CSRF) y `Secure`
  en producción (solo viaja por HTTPS; se activa con `NODE_ENV=production`).
- **Login sin pistas:** el mismo mensaje si el email no existe o si la contraseña está mal, y la
  respuesta tarda lo mismo en los dos casos (si el email no existe se compara igual contra un hash de
  relleno). "Cuenta desactivada" solo se informa a quien escribió la contraseña correcta.
- **Inyección NoSQL:** email y contraseña se convierten a texto antes de consultar, así un objeto como
  `{ "$ne": null }` no funciona como operador.
- **Permisos en el servidor:** `requireAuth` y `requireRol` protegen la API aunque alguien fuerce la
  interfaz. El rol se lee de la base en cada pedido, no del token.
- **Cuentas del personal:** el permiso de administración se pone una sola vez, al montar
  `/api/usuarios` en `server.js` (`requireAuth` + `requireRol('administracion')`), así una ruta nueva
  del router no puede quedar desprotegida por olvido. La contraseña se cambia por una ruta aparte, y
  `activo` se exige como booleano (el texto `"false"` no cuenta como verdadero).

### Acceso de los alumnos (GA-18 y GA-20)
- **La contraseña del alumno se guarda igual que la del personal**: hash de bcrypt, mínimo 8
  caracteres, campo `select: false` y borrado de la respuesta en el `toJSON` del modelo, para que no
  pueda salir por descuido en ninguna ruta.
- **Login sin pistas, también acá**: mismo mensaje y mismo tiempo de respuesta si el DNI no existe, si
  la contraseña está mal o si todavía no le dieron acceso.
- **El token de alumno no sirve para la API del personal.** `requireAuth` mira el campo `tipo` y
  rechaza con 403 los tokens de alumno, aunque la firma sea válida.
- **El QR no lleva datos del alumno**: es un código al azar de 32 caracteres (16 bytes de
  `crypto.randomBytes`). Una foto del QR no revela el DNI ni el nombre, y si un alumno pierde el
  celular, administración le renueva el código y el anterior deja de servir.
- **La cámara solo se enciende cuando se abre el escáner** y se apaga al cerrarlo (se detienen las
  pistas del stream). La imagen **no sale del navegador**: se analiza en la misma computadora y nunca
  se envía al servidor; al servidor solo viaja el texto del código leído.
- **Fotos:** se sirven con `Cache-Control: private`, para que ningún caché compartido las guarde.
- **Limitación conocida:** cerrar sesión borra la cookie, pero el token sigue siendo válido hasta que
  vence (12 h). Lo atenúan la cookie `httpOnly` y que desactivar la cuenta corta el acceso en el
  pedido siguiente. Por lo mismo, **cambiar la contraseña no cierra las sesiones ya abiertas** de esa
  cuenta: para echar a alguien en el momento hay que desactivarla. No hay límite de intentos de login
  (no está en el backlog).

## 13. Instalación y ejecución local

Requisito: Node.js 22.12 o superior.

1. Copiar `backend/.env.example` a `backend/.env` y completar `MONGO_URI`, `JWT_SECRET` y los datos
   del primer administrador (`ADMIN_NOMBRE`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`). Para generar
   `JWT_SECRET`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
2. Instalar dependencias:
   ```bash
   npm install --prefix backend
   npm install --prefix frontend
   ```
   Crear el primer administrador (una sola vez; si ya existe no hace nada):
   ```bash
   npm run seed:admin --prefix backend
   ```
   Si la base tiene ingresos de antes de que se vincularan por `_id`, completarlos (una sola vez;
   sin `--aplicar` solo muestra qué cambiaría, y repetirlo no modifica nada):
   ```bash
   npm run migrar:ingresos --prefix backend -- --aplicar
   ```
   Crear el plan "Mensual" y asignarlo a los alumnos sin plan (una sola vez; no toca vencimientos):
   ```bash
   npm run migrar:planes --prefix backend -- --aplicar
   ```
   Cargar datos de demostración para que el Panel y las Estadísticas no se vean vacíos
   (20 alumnos ficticios con DNI `99xxxxxx`, sus asistencias de 90 días, 3 pagos cada uno y fichas
   de salud de ejemplo). Sin `--aplicar` solo informa; `--borrar --aplicar` los saca y deja la base
   como estaba:
   ```bash
   npm run seed:demo --prefix backend -- --aplicar
   npm run seed:demo --prefix backend -- --borrar --aplicar
   ```
3. Modo desarrollo (dos terminales):
   ```bash
   npm run dev:backend    # API en http://localhost:3000 (se reinicia al guardar)
   npm run dev:frontend   # App en http://localhost:5173 (se recarga al guardar)
   ```
   Vite reenvía `/api` y `/socket.io` al backend (proxy), por eso el frontend nunca usa URLs absolutas.
4. Modo producción local:
   ```bash
   npm run build   # instala dependencias y compila el frontend en frontend/dist
   npm start       # todo en http://localhost:3000
   ```

## 14. Despliegue (producción)

Plataforma prevista: **Render**, con un único *Web Service*:

| Configuración | Valor |
|---|---|
| Build Command | `npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/healthz` |
| Variables | `MONGO_URI` (secreta), `JWT_SECRET` (secreta, distinta de la de desarrollo), `NODE_ENV=production`, `NODE_VERSION=22` |
| Plan | Pago (Starter) para que el servicio no se apague por inactividad |

El primer administrador de producción se crea una vez con `npm run seed:admin --prefix backend`
(desde la consola *Shell* de Render, con `ADMIN_NOMBRE`, `ADMIN_EMAIL` y `ADMIN_PASSWORD` cargadas como
variables temporales, que después se pueden borrar).

Si la base de producción es distinta de la de desarrollo y tiene ingresos viejos, correr una vez
`npm run migrar:ingresos --prefix backend -- --aplicar` desde el mismo *Shell*. En la base actual ya
se corrió (15/11/2026). Lo mismo con `npm run migrar:planes --prefix backend -- --aplicar` (en la
base actual ya se corrió el 15/11/2026: creó "Mensual" y se lo asignó a 3 alumnos).

El servidor primero verifica `JWT_SECRET`, se conecta a MongoDB y recién después empieza a aceptar
pedidos; si algo falla, se detiene con un error claro (así el hosting lo detecta y no queda "a medias").
La ruta `/healthz` devuelve 503 si la base no responde.

**Actualizaciones:** se hace `git push` a la rama principal y Render compila y publica la nueva versión.
Si el build falla, sigue funcionando la versión anterior.

> Estado: al momento de esta documentación el despliegue final y la URL de producción están
> pendientes de confirmar. Completar aquí la URL definitiva y el costo mensual del plan.

## 14.b Propuesta de rutinas con IA (HU 22)

Es la única parte del sistema que consulta un servicio de inteligencia artificial, y está acotada a propósito.

**Qué hace.** En *Rutinas → Nueva rutina*, administración indica objetivo, días por semana, nivel y una aclaración libre sobre el alumno. `POST /api/rutinas/sugerir` consulta al modelo y devuelve una rutina completa.

**Qué no hace, y por qué.** No escribe en la base. La propuesta vuelve como borrador y se carga en el mismo formulario de siempre: administración la revisa, la corrige y la guarda con el botón de siempre. Una rutina mal armada es un problema de salud, no un error de tipeo, así que siempre la aprueba una persona.

**Cómo se trata la respuesta.** Como datos de afuera, sin confianza:

1. `acomodarPropuesta()` normaliza lo que vino (series a número, recortes a `MAX_DIAS` y `MAX_EJERCICIOS`, objetivo dentro de la lista).
2. La misma `validarDatos()` que valida una rutina escrita a mano decide si pasa. Si no pasa, se responde 502 y no se muestra nada a medias.
3. Si el nombre propuesto ya existe, se le agrega un número: el índice único de `Rutina.nombre` no lo rechazaría recién al guardar.

**Proveedor.** `backend/src/services/ia.js` habla por `fetch` (sin librerías nuevas) con cualquier servicio compatible con la API de OpenAI, configurado en `IA_URL`, `IA_MODELO` e `IA_API_KEY`. Groq, Gemini y OpenAI usan la misma forma, así que cambiar de proveedor no toca código. Sin clave, `GET /api/rutinas/ia/estado` devuelve `{ activa: false }` y el panel no se dibuja.

**Errores.** Cada falla del proveedor se traduce a un mensaje en castellano para el mostrador: clave rechazada, límite diario alcanzado, modelo inexistente, demora de más de 25 s, respuesta que no es JSON. En todos los casos la rutina se puede seguir armando a mano.

**Pruebas.** `npm run probar:ia --prefix backend` levanta un proveedor falso en `localhost` y corre **41 comprobaciones** sin necesitar clave ni internet: la propuesta buena, la descuidada que se acomoda, la incompleta que se rechaza, los errores del proveedor, la validación de lo que manda la pantalla, el nombre repetido, el caso sin clave, el caso sin sesión y que no quede nada guardado en la base.

**Estado.** Publicada el **10/12/2026**, cuando se cargó `IA_API_KEY` en el hosting. Sin esa variable la
función no existe para el usuario: `GET /api/rutinas/ia/estado` devuelve `{ activa: false }` y el panel
no se dibuja, así que la aplicación funciona igual que antes.

---

## 14.c Registro del entrenamiento (HU 23)

El cuaderno de entrenamiento del alumno, adentro de la aplicación. Toca dos pantallas: **Mi rutina**,
del lado del alumno, y el historial de entrenamientos en la **ficha del alumno**, del lado del personal.

**Qué hace.** El alumno abre un día de su rutina y la ve como una lista para ir tildando, con una barra
que dice cuántos ejercicios completó. Al tildar uno puede anotar el peso, las repeticiones que le
salieron y una nota libre. Debajo de cada ejercicio aparece **lo que hizo la última vez**
("la última vez: 17 kg · 8 a 10"), que es lo que convierte la anotación en algo útil.

**Se guarda solo.** No hay botón de guardar: se usa de parado, con una mano, entre serie y serie, y un
botón en ese contexto es un paso que se olvida. La pantalla espera `ESPERA_GUARDADO = 900 ms` desde la
última tecla o el último toque y recién ahí manda el pedido, así tildar cinco ejercicios seguidos no
dispara cinco llamadas. Un texto con `aria-live="polite"` dice si está guardando, si guardó o si falló.

**Se manda el día entero, no ejercicio por ejercicio.** Son pocos datos y evita que cinco pedidos
seguidos lleguen desordenados y se pisen. El servidor hace `findOneAndUpdate` con `upsert`: la primera
marca del día crea la sesión y las siguientes la actualizan, sin que la pantalla tenga que saber cuál
de las dos cosas está haciendo.

**Qué valida el servidor.** Nada de lo que manda el navegador se toma como válido:

1. Si el alumno no tiene rutina asignada → **409** (el pedido está bien armado; lo que no da es su
   situación).
2. Si `diaIndice` no es un día de **su** rutina → **400**.
3. Si la cantidad de ejercicios no coincide con la del día → **409** con "Tu rutina cambió": pasa
   cuando el profesor la editó mientras el alumno la tenía abierta.
4. Los **nombres** salen de la rutina, no del cuerpo del pedido. Del navegador solo se toman `hecho`,
   `peso`, `repeticiones` y `nota`, recortados a 20, 40 y 200 caracteres.
5. Si dos pedidos del mismo alumno crean la misma sesión a la vez, el índice único tira `11000` y se
   responde **409**: el segundo pierde la carrera, pero el dato ya quedó guardado por el primero.

**Lo que ve el personal.** `GET /api/alumnos/:id/entrenamientos` devuelve las últimas
`SESIONES_A_MOSTRAR = 30` sesiones, de la más nueva a la más vieja. El componente
`HistorialEntrenamientos.jsx` las muestra en la ficha con la fecha, el día de la rutina, cuántos
ejercicios completó y las anotaciones; los que **no** hizo quedan en gris, porque ver que siempre se
saltea el mismo es lo que le sirve al profesor.

**Archivos.** `backend/src/dao/models/SesionEntrenamiento.js`, las rutas de
`backend/src/routes/mi.router.js` y `alumnos.router.js`, `backend/src/utils/dias.js`,
`frontend/src/hooks/useMisEntrenamientos.js`, `frontend/src/pages/alumno/MiRutinaPage.jsx` y
`frontend/src/components/HistorialEntrenamientos.jsx`.

**Pruebas.** `npm run probar:entrenamientos --prefix backend` corre **33 comprobaciones** contra la
base: guardar y volver a leer, destildar, la validación de lo que manda la pantalla, el ejercicio
inventado que no entra, los textos largos que se recortan, lo que ve administración y que cada alumno
vea solo lo suyo. Deja la base como estaba. Para la demostración,
`npm run seed:entrenamientos --prefix backend` carga tres semanas de entrenamientos de ejemplo
(reversible con `-- --borrar --aplicar`).

**Estado.** Integrada y publicada el **10/12/2026**. En el tablero figura **En revisión** y no
Finalizado, porque faltan dos puntos de la definición de terminado del equipo: que la pruebe el otro
integrante y que quede actualizado el documento de diseño de interfaces.

---

## 15. Pruebas realizadas

- Conexión local del backend con MongoDB Atlas (`✅ Conectado a MongoDB`).
- Prueba manual con Postman de `POST /api/alumnos` → `201 Created` con el documento y su `_id`.
- Build del frontend generado en `frontend/dist`.

### Inicio de sesión y roles (HU 9)
Probado en local contra la base real y en Chrome:

| Prueba | Resultado |
|---|---|
| Pedidos a `/api/alumnos` e `/api/ingresos` sin sesión o con una cookie inventada | 401 |
| Login con email inexistente / contraseña incorrecta | 401 con el mismo mensaje y tiempo de respuesta similar |
| Login con `{ "$ne": null }` como email | 401 (no funciona como operador) |
| Login correcto | 200 y cookie `HttpOnly; SameSite=Strict; Max-Age=43200` |
| Cuenta desactivada / token de un rol que ya no coincide con la base | 401 / 403 (manda la base) |
| Recepción intenta eliminar un alumno | 403 (y no se borra nada) |
| Socket.io sin sesión | Conexión rechazada ("No autorizado") |
| Seed del administrador ejecutado dos veces | Lo crea la primera vez; la segunda no modifica nada |
| Entrar a `/alumnos` sin sesión | Redirige a `/ingresar` y, al ingresar, vuelve a `/alumnos` |
| Formulario vacío / contraseña incorrecta | Mensajes debajo de cada campo / recuadro rojo con el error del servidor |
| "Salir" | Borra la cookie, muestra "Cerraste sesión." y vuelve al Inicio sin recordar la pantalla anterior |
| Sesión vencida con la pantalla abierta | Vuelve sola al Inicio con un aviso |
| Inicio en celular (390 px) y en computadora | Se adapta sin desbordes |

### Gestión de cuentas del personal (HU 10)
Probado en local contra la base real con un script de 28 pedidos (la cuenta de prueba se borró al
terminar) y en el navegador por el equipo:

| Prueba | Resultado |
|---|---|
| `/api/usuarios` sin sesión / con una cuenta de recepción | 401 / 403 |
| La lista no incluye `passwordHash` | ✔ |
| Alta con contraseña de 7 caracteres, email inválido, rol inexistente, nombre vacío o `{ "$ne": null }` como contraseña | 400 con el mensaje correspondiente |
| Alta correcta (`Recepcion@Prueba.test`) | 201, email guardado en minúsculas, `activo: true` |
| Alta o edición con un email que ya existe | 409 |
| Administración se baja su propio rol / se desactiva | 400 "No podés cambiar tu propio rol ni desactivar tu cuenta." |
| `activo: "false"` (texto), ID inválido, cuenta inexistente | 400 / 400 / 404 |
| Desactivar una cuenta con la sesión abierta | Su siguiente pedido responde 401 y no puede volver a entrar (403) |
| Cambiar la contraseña | La vieja da 401, la nueva entra |
| En pantalla: crear una cuenta de recepción y entrar con ella | Menú sin Estadísticas ni Personal; sin botón "Eliminar" en Alumnos |
| En pantalla: editar la cuenta propia | Rol bloqueado, sin botón de desactivar; el nombre nuevo aparece en el menú al instante |
| Barra inferior del celular con los 6 ítems de administración | Se ve bien |

### Ingresos vinculados por `_id` (tarea técnica)
Probado en local contra la base real:

| Prueba | Resultado |
|---|---|
| Ingreso viejo sin `alumno` frente al nuevo esquema | Sigue siendo válido |
| Registrar un ingreso por DNI | 201; guarda el `_id` del alumno y su DNI (el ingreso de prueba se borró después) |
| `npm run migrar:ingresos` sin `--aplicar` | Informa 2 ingresos para vincular y no guarda nada |
| Con `--aplicar` | Vincula los 2 ingresos |
| Repetirlo | "No hay ingresos sin vincular. No se modificó nada." |
| Verificación | Los 2 ingresos apuntan a un alumno cuyo DNI coincide con el guardado |
| Build del frontend | Sin errores; no quedan usos del cruce por DNI |

### Planes de cuota (HU 11)
Probado en local contra la base real (script de 40 pedidos; los planes, el alumno, el ingreso y la
cuenta de prueba se borraron al terminar), 12 casos del cálculo de fechas en el backend y otros 12 en
el frontend, y en Chrome:

| Prueba | Resultado |
|---|---|
| `/api/planes` sin sesión / recepción crea o edita un plan | 401 / 403 |
| Recepción lista los planes | 200 |
| Plan sin nombre, unidad inválida, duración 0 o decimal, precio negativo o vacío, aviso ≥ duración en un plan de días | 400 con el mensaje correspondiente |
| Nombre repetido ("mensual" contra "Mensual") | 409 |
| Plan sin `diasAviso` | Semanal queda con 1, Trimestral con 3 |
| `activo` como texto / ID inválido / inexistente / DELETE | 400 / 400 / 404 / 404 (no existe la ruta) |
| Alta de alumno sin plan, con plan inexistente o inactivo | 400 |
| Alta con Mensual y pago 31/1/2026 | Vence 28/2/2026; la respuesta trae el plan completo |
| Editar: cambiar a Semanal | El vencimiento no cambia |
| Editar: corregir la fecha de pago a 1/2 (Semanal) | Vence 8/2 |
| Pago tarde (vencía 8/2, paga 10/2, Semanal) | Vence 17/2 |
| Pago adelantado (vence 17/2, paga 15/2) pasándose a Mensual | Vence 17/3 |
| Pagar o pasarse a un plan desactivado | 400 "El plan … ya no está activo. Elegí otro." |
| Editar otros datos de un alumno con plan desactivado | 200, conserva su plan y su vencimiento |
| Trimestral, pago tarde 30/11/2026 | Vence 28/2/2027 |
| Registrar un ingreso | El alumno de la respuesta trae su plan |
| `npm run migrar:planes` sin `--aplicar` / con `--aplicar` / repetido | Informa / crea Mensual y lo asigna a 3 alumnos / no modifica nada; las fechas de los alumnos quedaron idénticas |
| En pantalla: crear un plan vacío | Mensajes debajo de nombre y precio |
| En pantalla: elegir "Días" | El aviso sugerido pasa de 3 a 1 |
| En pantalla: alta de alumno con Semanal y pago 15/11 | "Cada pago cubre 7 días." · "La cuota vence el 22/11/2026." |
| En pantalla: registrar pago a un alumno vencido / al día (sin confirmar) | Nuevo vencimiento desde hoy (15/12) / sumado al actual (23/11 → 23/12) |
| En pantalla: Pagos, Alumnos y Ajustes | Plan y precio en cada fila; columna Plan; pestañas Planes/Personal con "Ajustes" marcado en ambas; sin errores en la consola |

### Historial de pagos (HU 12)
Probado en local contra la base real con scripts y en Chrome, con un alumno de prueba (el alumno y
sus pagos se borraron al terminar):

| Prueba | Resultado |
|---|---|
| Alta / pago sin `medio` | 400 "Elegí el medio de pago (efectivo, transferencia, débito o crédito)." |
| Alta con efectivo (pago 1/11, Mensual) | 201, vence 1/12; queda 1 pago con anteriores en `null` |
| Pago adelantado con transferencia (16/11) | 200, vence 1/1/2027; la respuesta trae `pago` con monto y medio |
| `GET /api/alumnos/:id/pagos` | 2 pagos del más reciente al más viejo, con vencimiento anterior y nuevo correctos |
| Historial con ID inválido | 400 |
| Anular un pago que no es el último | 409 "Solo se puede anular el último pago del alumno." |
| Anular el último | 200; el alumno vuelve a la fecha de pago y al vencimiento anteriores |
| Anularlo otra vez | 409 "Este pago ya estaba anulado." |
| Anular el siguiente (ahora es el último) | 200; el alumno vuelve al estado del alta |
| Anular el pago del alta | 409 |
| Anular con ID inválido / inexistente / sin sesión | 400 / 404 / 401 |
| Anular con rol recepción | 403 (probado sobre el middleware `requireRol`) |
| Historial al final | 2 anulados y el alta vigente: los pagos anulados no se borran |
| Eliminar el alumno | 200; sus pagos siguen en la colección |
| `lib/pagos.js` contra `Pago.js` | Las dos listas de medios coinciden |
| En pantalla: alta sin elegir medio | "Elegí el medio de pago." debajo de los botones, en rojo |
| En pantalla: alta con Efectivo | Se ve "Primer pago: $ X. Queda en el historial de pagos." y el alumno aparece en Pagos |
| En pantalla: cobrar sin medio / con Transferencia | Error debajo de los botones / aviso "Pago de $ 0 en transferencia registrado. … al día hasta el 16/01/2027." |
| En pantalla: Historial | 2 pagos, el más nuevo con "Anular este pago"; el del alta sin el botón |
| En pantalla: anular | Confirmación dentro del modal con el vencimiento al que vuelve; el pago queda tachado con "Anulado el … por …"; la fila de Pagos vuelve a 16/12/2026 |
| En pantalla: `/pagos?estado=vencido` | Llega ya filtrado (Vencidos 1); filtros y conteos de Alumnos siguen funcionando |
| En pantalla, 375 px de ancho | Historial queda solo con ícono para que "Registrar pago" entre en una línea; sin errores en la consola |

Pendiente de probar: volver al **plan anterior** al anular (hace falta un segundo plan activo) y
anular con una cuenta real de recepción.

### Recaudación por mes (HU 13)
Probado en local contra la base real con pagos de prueba cargados directo en la colección (se borraron
al terminar):

| Prueba | Resultado |
|---|---|
| Sin sesión | 401 |
| 3 pagos vigentes de noviembre (efectivo, transferencia, débito), 1 anulado de noviembre, 1 de octubre y 1 de diciembre | Noviembre: $ 118.000 en 3 pagos; por medio 25.000 / 25.000 / 68.000; por plan Trimestral 68.000 (1) y Mensual 50.000 (2). El anulado, el de octubre (antes del inicio) y el de diciembre (mes que todavía no llegó) no suman |
| `meses=1` y `meses=24` | 200, solo noviembre (la recaudación empieza ese mes) |
| `meses=0`, `25`, `abc`, `2.5` | 400 |
| Lista de meses simulando estar en febrero y en diciembre de 2027 | 2026-11 a 2027-02 / 2027-01 a 2027-12 (cambio de año correcto) |

Pruebas de aceptación a completar en producción (lista de verificación):

- [ ] La aplicación carga por HTTPS desde un único enlace, en ventana privada y en celular.
- [ ] Crear un alumno y verlo en el listado; persiste al recargar.
- [ ] Búsqueda por DNI y por nombre.
- [ ] Edición de datos y recálculo del vencimiento.
- [ ] Eliminación con confirmación.
- [ ] Registrar pago y ver el cambio de estado.
- [ ] Registrar la asistencia por DNI y por nombre (existente y no existente).
- [ ] Adjuntar una ficha de salud en PDF y otra como foto; abrirlas desde el formulario.
- [ ] Un alumno sin ficha y uno con el apto vencido aparecen en "Ficha a revisar" (Panel y Alumnos).
- [ ] Borrar los alumnos ficticios antes de la entrega final si no se quieren mostrar.
- [ ] Corregir el DNI de un alumno con ingresos: en Ingresos sigue apareciendo con su nombre.
- [ ] Subir y quitar foto.
- [ ] Refrescar la página en cualquier sección.
- [ ] Los errores se muestran de forma comprensible (por ejemplo, DNI repetido).
- [ ] Funciona sin visitar antes ninguna URL de backend.
- [ ] No hay secretos en Git ni en el bundle del frontend.
- [ ] Sin sesión, cualquier sección lleva al Inicio; con sesión, se puede refrescar sin perderla.
- [ ] La cookie de sesión sale con `Secure` (HTTPS) en producción.
- [ ] Recepción no ve Estadísticas, Personal ni el botón "Eliminar"; administración sí.
- [ ] Crear una cuenta de recepción, entrar con ella, desactivarla y comprobar que se le cierra la sesión.
- [ ] Cargar el precio real del plan Mensual y crear los demás planes que use el gimnasio.
- [ ] Con recepción: elegir el plan al dar de alta y al cobrar; no ve Ajustes.
- [ ] Con dos pantallas abiertas: cambiar el precio de un plan y verlo actualizado en la otra.
- [ ] Cobrar con cada medio de pago y verlo en el historial con el monto correcto.
- [ ] Con administración: anular el último pago y ver que el vencimiento vuelve al anterior.
- [ ] Con recepción: ver el historial, sin el botón "Anular".
- [ ] Recaudación: cobrar una cuota y ver que el total del mes sube solo en Estadísticas.

### Asistencia por nombre y ficha de salud (25/11/2026)

Probado contra la base real con un script que inicia sesión como administración (`fetch` sobre
`http://localhost:3000`), el 25/11/2026:

| Qué se probó | Resultado |
|---|---|
| `GET /api/alumnos` devuelve `fichaSalud` (url, fecha y vencimiento) | ✅ 23 alumnos, 17 con ficha |
| `GET /api/alumnos/:id/ficha` | ✅ 200, `application/pdf`, empieza con `%PDF-`, `Content-Disposition: inline` |
| `PUT` de una ficha nueva con la fecha del apto | ✅ 200, vencimiento calculado un año después |
| Nombre de archivo con carpetas y comillas (`C:\carpetapto "raro".pdf`) | ✅ se guarda como `apto raro.pdf` |
| `PUT` con fecha futura | ✅ 400 "La fecha del apto físico no puede ser futura." |
| `PUT` sin fecha | ✅ 400 "Indicá la fecha del apto físico." |
| `PUT` con un archivo `text/plain` | ✅ 400 "La ficha de salud debe ser un PDF o una imagen JPG, PNG o WEBP." |
| `PUT` con un archivo de 5 MB | ✅ 413 (el tope del archivo son 4 MB) |
| `DELETE` de la ficha y `GET` posterior | ✅ 200 con `fichaSalud.url` vacía y después 404 |
| `POST /api/ingresos` por DNI | ✅ 201 con el alumno y la hora |
| `npm run seed:demo -- --aplicar` | ✅ 20 alumnos, 60 pagos, 17 fichas y 829 asistencias; estados 12 al día / 4 por vencer / 4 vencidos y fichas 13 al día / 2 por vencer / 2 vencidas / 3 sin ficha |

Probado en pantalla el 25/11/2026 con una cuenta de administración: buscar por nombre y registrar desde
la lista de coincidencias, el filtro "Ficha a revisar" del Panel y las marcas "Sin ficha" y "Ficha vencida"
en el listado de alumnos. Queda pendiente adjuntar una ficha desde el formulario en pantalla (la API sí
se probó).

### Clases y planes por clases por semana (25/11/2026)

| Qué se probó | Resultado |
|---|---|
| Crear "Mensual 3 clases" desde Ajustes → Planes | ✅ queda "1 mes · 3 clases por semana · $ 38.000" |
| `POST /api/planes` con los otros dos planes | ✅ 201 |
| `POST /api/clases` (Turno mañana y Turno tarde) | ✅ 201 |
| Clase sin días, con un día inválido, con hora mal escrita o con el fin antes del inicio | ✅ 400 con el mensaje de cada caso |
| Clase con un nombre repetido ("turno MAÑANA") | ✅ 409 |
| `PUT /api/alumnos/:id` con `clase` | ✅ 200 en 11 alumnos; el vencimiento no cambió |
| `PUT` con una clase inexistente | ✅ 400 "La clase elegida no existe." |
| `GET /api/clases/:id/alumnos` | ✅ los 6 alumnos del turno mañana |
| Marcar la asistencia con un clic en la lista de la clase | ✅ el alumno queda tildado, el contador pasa a "4 de 5" y aparece en las asistencias del día |
| Alumno con plan de 1 clase que ya vino 4 veces | ✅ aviso en ámbar "Va 4 clases esta semana y el plan cubre 1" (no bloquea) |

### Acceso de los alumnos (GA-18, 4/12/2026)

29 comprobaciones automáticas contra la API (script `probar-ga18.mjs`), todas en verde:

| Qué se probó | Resultado |
|---|---|
| `PUT /api/alumnos/:id/acceso` con una contraseña de 8 caracteres o más | ✅ 200, y el alumno queda con `acceso.activo` |
| La respuesta nunca trae `acceso.passwordHash` | ✅ en el listado, en la ficha y al dar el acceso |
| Contraseña de menos de 8 caracteres, o vacía | ✅ 400 con el mensaje |
| `POST /api/auth/alumno/login` con DNI y contraseña correctos | ✅ 200 y cookie `sesion` |
| DNI escrito con puntos ("99.000.011") | ✅ 200: se normaliza igual que en el alta |
| Contraseña incorrecta · DNI inexistente · alumno sin acceso dado | ✅ 401 con el mismo mensaje en los tres casos |
| Con la cookie de alumno: `GET /api/alumnos`, `/api/pagos`, `/api/usuarios`, `/api/planes` | ✅ 403 en todas |
| Con la cookie del personal: `GET /api/mi/perfil` | ✅ 403 |
| `GET /api/mi/perfil`, `/api/mi/asistencias`, `/api/mi/rutina` con sesión de alumno | ✅ 200 con sus datos y solo los suyos |
| `DELETE /api/alumnos/:id/acceso` y volver a entrar | ✅ 200 y después 401: la contraseña dejó de servir |
| En pantalla: entrar como alumna, recorrer las tres secciones y cerrar sesión | ✅ |
| En pantalla: dar acceso desde el listado, con contraseña corta y con una válida | ✅ el error aparece debajo del campo; al darlo, aviso y el ícono queda en verde |

### Rutinas (GA-19, 4/12/2026)

20 comprobaciones automáticas (`probar-ga19.mjs`), todas en verde:

| Qué se probó | Resultado |
|---|---|
| `POST /api/rutinas` con días y ejercicios | ✅ 201 |
| Rutina sin nombre, sin días, con un objetivo inventado, con series fuera de 1 a 20 | ✅ 400 con el mensaje de cada caso |
| Nombre repetido (con otras mayúsculas) | ✅ 409 |
| `PUT /api/rutinas/:id` con `activa: false` | ✅ 200 |
| `POST` y `PUT` con la cookie de recepción | ✅ 403 |
| `GET /api/rutinas/conteos` | ✅ devuelve cuántos alumnos tiene cada rutina en un solo pedido |
| Asignarle una rutina a un alumno desde su ficha y verla en `/api/mi/rutina` | ✅ la misma rutina |
| En pantalla: Ajustes → Rutinas, desplegar los ejercicios, y la rutina en el celular de la alumna | ✅ |

### Ingreso con QR (GA-20, 4/12/2026)

11 comprobaciones automáticas (`probar-ga20.mjs`), todas en verde:

| Qué se probó | Resultado |
|---|---|
| `POST /api/ingresos/qr` con el código de un alumno | ✅ 201, y la asistencia queda igual que por DNI |
| El mismo código dos veces el mismo día | ✅ 200 avisando que ya estaba registrada (igual que por DNI) |
| Código con formato que no es de la app (un texto cualquiera, un DNI) | ✅ 400 "Ese código QR no es de la app del gimnasio." |
| Código con el formato correcto pero de nadie | ✅ 404 |
| `POST /api/alumnos/:id/qr`: el código anterior deja de servir | ✅ 404 con el viejo, 201 con el nuevo |
| El QR que dibuja la app, leído por el lector | ✅ el lector devuelve exactamente el mismo código (se probó pasándole los píxeles del QR generado, sin cámara) |

> La cámara de verdad, con un celular enfrente, la tiene que probar el equipo en el gimnasio: no se
> puede automatizar. El camino de los datos (dibujar el QR → leerlo → registrar la asistencia) sí
> quedó probado entero.

### Propuesta de rutinas con IA (HU 22, 10/12/2026)

**41 comprobaciones** con `npm run probar:ia --prefix backend`, todas en verde. El script levanta un
proveedor falso en `localhost`, así que **no necesita clave ni internet** y puede provocar los errores
que con el servicio real no se pueden provocar a voluntad.

| Qué se probó | Resultado |
|---|---|
| Una propuesta bien formada | ✅ vuelve completa, con sus días y ejercicios |
| Una propuesta descuidada (series como texto, de más) | ✅ `acomodarPropuesta()` la normaliza y recorta |
| Una propuesta incompleta | ✅ 502 y no se muestra nada a medias |
| Clave rechazada, límite diario, modelo inexistente, demora de más de 25 s, respuesta que no es JSON | ✅ cada una con su mensaje en castellano |
| Nombre de rutina repetido | ✅ se le agrega un número antes de ofrecerla |
| `POST /api/rutinas/sugerir` sin sesión y con sesión de recepción | ✅ 401 y 403 |
| Sin `IA_API_KEY` | ✅ `{ activa: false }` y el panel no se dibuja |
| Después de pedir una propuesta | ✅ **no queda nada guardado en la base** |

### Registro del entrenamiento (HU 23, 10/12/2026)

**33 comprobaciones** con `npm run probar:entrenamientos --prefix backend`, todas en verde. Corre
contra la base y la deja como estaba.

| Qué se probó | Resultado |
|---|---|
| `PUT /api/mi/entrenamientos` y volver a leer con `GET` | ✅ vuelve lo mismo que se guardó |
| Guardar dos veces el mismo día | ✅ una sola sesión, actualizada (no se duplica) |
| Destildar un ejercicio | ✅ también se guarda |
| `diaIndice` que no es de su rutina | ✅ 400 |
| Alumno sin rutina asignada | ✅ 409 con el mensaje de su situación |
| Mandar más o menos ejercicios que los del día | ✅ 409 "Tu rutina cambió" |
| Mandar un ejercicio inventado | ✅ no entra: el nombre lo pone el servidor desde la rutina |
| Peso, repeticiones y nota muy largos | ✅ se recortan a 20, 40 y 200, sin romper nada |
| `GET /api/alumnos/:id/entrenamientos` con sesión del personal | ✅ ve las anotaciones del alumno |
| Un alumno pidiendo lo de otro | ✅ cada uno ve lo suyo y nada más |

> Lo que falta de la HU 23 **no es una prueba automatizada**: es que la pruebe en pantalla el otro
> integrante del equipo, que es uno de los cinco puntos de la definición de terminado. Por eso la
> tarjeta sigue En revisión.

## 16. Evolución del proyecto y problemas resueltos

### Versión inicial (repositorio aparte `backend1-gim` en GitHub)
Ya no forma parte de este repositorio: se conserva solo como antecedente en su propio repositorio.
- Backend Express con vistas **Handlebars** y un `client.js` con Socket.io.
- Datos de prueba en un archivo `alumnos.json`.
- Un frontend React separado (componentes `AlumnoList`, `AlumnosForm`, `AvisoPago`,
  `RegistroIngreso`, `SlidebarAdmin`), publicado aparte en Vercel.
- Ruta `POST /editar/:id` pensada para formularios Handlebars con redirección.

### Versión actual (carpeta `gimnasio-app/`)
Problemas encontrados (o riesgos previstos) durante el desarrollo y cómo se resolvieron:

| Problema o riesgo | Solución |
|---|---|
| Faltaba el script `dev` en `package.json`. | Se agregó (`node --watch server.js`). |
| Import incorrecto del modelo `Alumno.js`. | Se reorganizó en `src/dao/models/` con la ruta correcta. |
| Faltaba la dependencia `mongoose-paginate-v2`. | Se instaló. |
| Variable de entorno de la base mal configurada. | Se unificó en `MONGO_URI` con `.env.example`. |
| Frontend y backend en URLs distintas; había que "despertar" el backend. | Express sirve el frontend compilado: una sola URL, rutas relativas, sin CORS. |
| Fechas que podían quedar `Invalid Date` o correrse un día. | Validación de fechas y guardado a medianoche UTC; visualización en `es-AR`. |
| DNI duplicados. | Índice único + verificación previa + manejo del error `11000` → 409. |
| Al refrescar en `/alumnos` el servidor no encontraba la ruta. | Fallback de la SPA a `index.html` después de las rutas de la API, compatible con Express 5. |
| Rutas de API inexistentes devolvían HTML. | Manejador 404 en JSON para `/api`. |
| Había que recargar la página para ver cambios. | Recarga automática tras cada acción y avisos por Socket.io. |
| Fotos pesadas. | Se achican en el navegador y se guardan aparte en la colección `fotos`. |
| Cualquiera con el enlace podía usar la aplicación. | Inicio de sesión con roles (HU 9): JWT en cookie httpOnly y permisos en el servidor. |
| Las cuentas del personal solo se podían crear con el seed, desde la terminal. | Pantalla Personal (HU 10): administración crea, edita, activa o desactiva cuentas y cambia contraseñas. |
| Al editar la cuenta propia, el menú seguía mostrando el nombre viejo. | `actualizarUsuario` en `AuthContext` reemplaza los datos en pantalla. |
| Los ingresos se vinculaban al alumno por DNI: al corregir un DNI, los ingresos anteriores aparecían como "Alumno eliminado". | El ingreso guarda el `_id` del alumno (y el DNI como dato histórico); script de migración para los ingresos viejos. |
| La cuota vencía siempre a los 30 días: no servía para planes semanales o trimestrales, y "mes" no era mes calendario. | Planes de cuota (HU 11): el vencimiento se calcula según la duración del plan, en meses calendario o días fijos, con reglas para pago adelantado y tarde. |
| Vulnerabilidades en dependencias (`npm audit`: Mongoose, Engine.IO, body-parser). | `npm audit fix` dentro de las mismas versiones mayores; 0 vulnerabilidades. |
| Administración no sabía cuánto se recaudaba por mes ni cuánto había en efectivo. | Recaudación por mes (HU 13) calculada en la base con `aggregate`, con desglose por medio de pago y por plan. |
| Solo se guardaba el último pago: no se sabía cuánto se cobró ni cómo, y un pago cargado por error no se podía deshacer. | Historial de pagos (HU 12): colección `pagos` con monto, medio y quién lo registró; anulación del último pago, con transacción. |
| Después de "Salir", el login recordaba la última pantalla (la próxima persona caía ahí). | `AuthContext` registra si la sesión se cerró a propósito y `RutaProtegida` no la recuerda en ese caso. |

## 17. Limitaciones y trabajo futuro

- **Cerrar las sesiones abiertas al cambiar una contraseña** (hoy hay que desactivar la cuenta para
  cortar el acceso en el momento).
- **Paginación** del listado de alumnos (la librería ya está instalada; se pospuso a propósito).
- **Editar la fecha de pago** desde "Editar alumno" cambia el vencimiento, pero no el historial: es
  una corrección de datos, no un pago. Si se usa mucho, convendría corregir desde el historial.
- Reglas de prórroga, pagos parciales, pase diario, control de días por semana y descuentos.
- Pruebas automatizadas (por ejemplo, con Vitest y Supertest).
- Bloquear o advertir el ingreso con cuota vencida según lo que decida el gimnasio.
- Exportar datos a Excel o PDF.
- **El alumno no puede cambiar su propia contraseña**: se la cambia administración. Es lo acordado
  para esta entrega, pero es lo primero que pediría un alumno real.
- **Un alumno, una rutina.** No hay historial de rutinas anteriores ni fecha de revisión.
- **El escáner necesita permiso de cámara y HTTPS** (o `localhost`). En el gimnasio funciona porque la
  app está publicada con HTTPS, pero la primera vez hay que aceptar el permiso en esa computadora.
- **No queda registrado si una asistencia se marcó por QR, por DNI o desde la lista de la clase.**
  Sería un campo más en `ingresos` y permitiría medir cuánto se usa el QR.
- **La propuesta con IA no aprende del gimnasio** (HU 22): no mira el historial de rutinas que ya
  funcionaron ni lo que el alumno viene levantando. Propone a partir de los tres datos del formulario
  y nada más.
- **El alumno no puede editar un entrenamiento de un día anterior** (HU 23): lo del día queda cerrado
  cuando cambia el día del almanaque. Si anotó mal el peso, no hay forma de corregirlo.
- **No hay gráfico de progreso** con lo que el alumno anota. Los datos ya están guardados ejercicio por
  ejercicio y con fecha, así que es lo siguiente natural: ver cómo evolucionó el peso de un ejercicio
  en el tiempo, del lado del alumno y del profesor.

## 18. Conclusiones

El proyecto permitió aplicar de punta a punta el desarrollo de una aplicación web full-stack con
JavaScript: diseño de una API REST, modelado de datos en MongoDB, construcción de una interfaz en React,
comunicación en tiempo real y preparación para producción.

El principal aprendizaje técnico fue que la **arquitectura de despliegue** influye tanto como el código:
separar frontend y backend en servicios gratuitos distintos causaba fallas que el usuario final no
podía entender. Unificar todo bajo una sola URL simplificó la configuración, eliminó los problemas de
CORS y hizo la aplicación más fiable para su uso real en el gimnasio.

## 19. Glosario

- **API REST:** forma de comunicar el frontend con el servidor mediante URLs y métodos HTTP
  (GET, POST, PUT, DELETE) que intercambian JSON.
- **SPA (Single Page Application):** aplicación que carga una sola página y cambia de sección sin
  recargarla.
- **CORS:** regla de seguridad del navegador que limita pedidos entre sitios con distinto origen.
- **Variable de entorno:** valor de configuración (como una contraseña) que se define fuera del código.
- **Build:** proceso que transforma el código del frontend en archivos optimizados para publicar.
- **Health check:** ruta que el hosting consulta para saber si el servicio funciona.
- **Socket.io / WebSocket:** conexión abierta entre navegador y servidor para enviar avisos al instante.
- **ODM (Mongoose):** librería que permite trabajar con MongoDB usando modelos y validaciones.
- **Hash (bcrypt):** resumen de la contraseña que no se puede revertir; para comprobarla se calcula el
  hash de lo escrito y se compara con el guardado.
- **JWT (JSON Web Token):** texto firmado por el servidor que dice quién es el usuario y hasta cuándo
  vale. Si alguien lo modifica, la firma deja de coincidir.
- **Cookie httpOnly:** dato que el navegador guarda y manda solo en cada pedido al servidor, pero que
  el JavaScript de la página no puede leer.
- **401 / 403:** "no sé quién sos" (hay que iniciar sesión) / "sé quién sos, pero no tenés permiso".
- **Middleware:** función de Express que se ejecuta antes de la ruta y puede dejar pasar o cortar el
  pedido (por ejemplo, `requireAuth`).
- **Custom hook:** función propia que empieza con `use` y reúne hooks de React para reutilizarlos
  (por ejemplo, `useAuth`, `useHistorialPagos`, `useFiltroEstado` y `useRecaudacion`).
- **Aggregate (agregación):** consulta de MongoDB que filtra, agrupa y calcula (sumas, cantidades) dentro
  de la base, en etapas (`$match`, `$group`, `$facet`), y devuelve solo el resultado.
- **Transacción:** grupo de cambios en la base que se guardan todos juntos o ninguno (si uno falla, se
  deshacen los demás).
