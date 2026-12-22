# GimnasioApp

App web para administrar el gimnasio: alumnos, cuotas, asistencias (por DNI, por nombre, marcando la lista de la clase o escaneando el QR del alumno), clases, rutinas, fichas de salud y estadísticas. Los alumnos tienen su propia sección en el celular, con su carnet QR, su rutina y sus asistencias.

- **Backend:** Node + Express 5 + MongoDB Atlas (Mongoose). Socket.io solo avisa cambios para que las pantallas abiertas se actualicen solas.
- **Frontend:** React + Vite + Tailwind CSS 4.
- **Una sola URL:** en producción, Express sirve la API (`/api/...`) y el frontend compilado (`frontend/dist`).
- **Inicio de sesión con rol:** recepción o administración. La sesión es un JWT en una cookie httpOnly; la API controla los permisos (401 sin sesión, 403 sin permiso).
- **Dos tipos de sesión:** el personal entra con email y el alumno con su DNI. El token lleva un campo `tipo`, y cada lado de la API tiene su middleware: una sesión de alumno en una ruta del personal da 403, y al revés también.

```
gimnasio-app/
├── package.json        # scripts para build/start de todo el proyecto (los usa Render)
├── backend/            # API Express
│   ├── server.js
│   ├── .env            # NO se sube a git (ver .env.example)
│   ├── scripts/        # crearAdmin.js (seed del primer administrador), vincularIngresos.js y migrarPlanes.js (migraciones), seedDemo.js + pdfApto.js + seedRutinas.js (datos de demostración)
│   └── src/
│       ├── config/      # db.js, auth.js (JWT y cookie)
│       ├── middlewares/ # auth.js: requireAuth, requireRol, requireAlumno
│       ├── dao/models/  # Alumno, Ingreso, Foto, Plan, Pago, Clase, FichaSalud, Rutina, Usuario
│       ├── routes/      # auth, alumnos, ingresos, planes, clases, rutinas, pagos, mi y usuarios (.router.js)
│       └── utils/       # vencimiento.js: cálculo del vencimiento según el plan
├── frontend/           # React
│   └── src/
│       ├── pages/       # Inicio, Panel, Asistencia, Alumnos, Pagos, Estadísticas, Planes, Clases, Rutinas, Personal + alumno/ (carnet, rutina, asistencias)
│       ├── components/  # Layout, RutaProtegida, formularios, ui
│       ├── context/     # sesión (AuthContext), datos compartidos y avisos
│       ├── hooks/       # useAuth, useMiPerfil, useMisAsistencias, useMiRutina, …
│       └── lib/         # api, permisos, fechas, planes, rutinas, imágenes
```

## Trabajar en tu computadora

Requisito: Node 22.12 o superior.

1. Copiá `backend/.env.example` a `backend/.env` y completá `MONGO_URI`, `JWT_SECRET` y los datos del primer administrador (`ADMIN_NOMBRE`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` de 8 caracteres o más). El `.env.example` explica cómo generar `JWT_SECRET`.
2. Instalá dependencias (una sola vez): `npm install --prefix backend` y `npm install --prefix frontend`.
   Creá el primer administrador (una sola vez): `npm run seed:admin --prefix backend`.
   Si la base tiene ingresos viejos (guardados solo con DNI), vinculalos con su alumno una vez: `npm run migrar:ingresos --prefix backend -- --aplicar` (sin `--aplicar` solo muestra qué cambiaría).
   Si la base tiene alumnos sin plan (de antes de la HU 11), asignales el plan "Mensual" una vez: `npm run migrar:planes --prefix backend -- --aplicar` (no toca los vencimientos).
3. Abrí **dos terminales**:
   - `npm run dev:backend` → API en http://localhost:3000 (se reinicia sola al guardar).
   - `npm run dev:frontend` → app en **http://localhost:5173** (se recarga sola al guardar).

En desarrollo, Vite reenvía `/api` y `/socket.io` al backend, así que el frontend nunca usa URLs absolutas.

Para probar como en producción: `npm run build` y después `npm start` → todo en http://localhost:3000.

La app abre en el **Inicio** (`/ingresar`): ingresá con el email y la contraseña del administrador.

## Reglas de negocio

- Cada alumno tiene un **plan de cuota** (obligatorio): nombre, duración en meses o días, precio y días de aviso.
- Meses = mes calendario (31/1 + 1 mes = 28/2); días = días fijos (semanal = 7).
- Pago tarde: el período cuenta desde el día del pago. Pago adelantado: se suma al vencimiento actual.
- Cambiar el plan al editar se aplica desde el próximo pago; al registrar el pago se puede elegir otro plan.
- Los planes no se borran: se desactivan. Con un plan desactivado no se puede dar de alta ni cobrar.
- Estado: **Vencido** si el vencimiento ya pasó; **Por vencer** si faltan tantos días o menos como el aviso del plan (3 en el Mensual); si no, **Al día**.
- "Registrar pago" usa la fecha de hoy y el plan del alumno (se pueden cambiar), pide el medio de pago y recalcula el vencimiento.
- Estadísticas muestra la recaudación por mes (solo administración): total, por medio de pago, por plan y los últimos 12 meses. Los pagos anulados no suman.
- Cada pago queda en el historial con monto (precio del plan), medio y quién lo registró. Administración puede anular el último pago de un alumno: el vencimiento vuelve al anterior y el pago queda tachado, no se borra.
- Las fechas se guardan a medianoche UTC y se muestran en formato argentino (dd/mm/aaaa).
- Las fotos se achican en el navegador (máx. 400 px) y se guardan en MongoDB, en la colección `fotos`.
- Cada asistencia guarda el `_id` del alumno (y el DNI de ese día): corregir el DNI de un alumno no le hace perder sus asistencias.
- La ficha de salud (apto físico) es un PDF o una foto de hasta 4 MB, guardada en la colección `fichasaluds`. Es opcional al dar de alta; vale un año desde la fecha del certificado, y el Panel y Alumnos avisan a quién le falta o se le venció.
- Una **clase** es un turno fijo (nombre, días y horario), con su propia sección en el menú. Cada alumno puede anotarse en una y, en Asistencia, se lo marca como **presente** con un clic en la lista de la clase que está pasando.
- Un **plan** puede cubrir 1, 2, 3… clases por semana o ser libre: si el alumno se pasa, se avisa al registrarlo, pero no se lo bloquea.
- Los alumnos entran a la app con su **DNI y una contraseña que les pone administración** (mínimo 8 caracteres), desde el botón "Soy alumno" del Inicio. El acceso se da y se quita desde el listado de Alumnos; quitarlo solo borra la contraseña. La sesión del alumno dura 30 días, porque entra al gimnasio varias veces por semana.
- El alumno **solo lee** lo suyo: su carnet con el QR, su rutina y sus asistencias. No puede cambiar nada ni ver a otros alumnos.
- El **QR** lleva un código al azar de 32 caracteres, no el DNI: una foto del QR no revela nada, y administración puede renovarlo si el alumno pierde el celular. El alumno muestra el QR y recepción lo escanea con la cámara; escanear registra exactamente la misma asistencia que escribir el DNI.
- Una **rutina** es un catálogo que arma administración (hasta 7 días con hasta 20 ejercicios cada uno) y se le asigna una a cada alumno. Es opcional, y las rutinas no se borran: se desactivan.
- **La IA propone, el gimnasio decide (HU 22).** Al crear una rutina, administración puede pedir una propuesta a un modelo de lenguaje indicando objetivo, días por semana, nivel y una aclaración libre. La propuesta **no se guarda**: cae en el formulario para revisarla y corregirla, y pasa por las mismas validaciones que una rutina escrita a mano. Si no hay clave configurada, el panel no aparece y todo sigue funcionando a mano.
- Para la demo: `npm run seed:demo --prefix backend -- --aplicar` carga 20 alumnos ficticios (DNI `99xxxxxx`) con asistencias, pagos y fichas; `npm run seed:rutinas --prefix backend -- --aplicar` agrega 3 rutinas de ejemplo y las reparte entre ellos. Los dos se deshacen con `-- --borrar --aplicar`.

## Roles

| Puede… | Recepción | Administración |
|---|---|---|
| Panel, Asistencia, Pagos | ✔ | ✔ |
| Ver, crear y editar alumnos; registrar pagos, fotos y fichas de salud | ✔ | ✔ |
| Ver el historial de pagos | ✔ | ✔ |
| Anular el último pago de un alumno | — | ✔ |
| Elegir el plan de un alumno y ver los precios | ✔ | ✔ |
| Ajustes → Planes, Clases y Rutinas: crear, editar, activar/desactivar | — | ✔ |
| Asignarle una rutina a un alumno desde su ficha | ✔ | ✔ |
| Dar o quitarle a un alumno el acceso a la app, y renovarle el QR | — | ✔ |
| Eliminar alumnos | — | ✔ |
| Estadísticas | — | ✔ |
| Ajustes → Personal: crear, editar, activar/desactivar cuentas y cambiar contraseñas | — | ✔ |

Las cuentas no se borran: se desactivan. Contraseña mínima: 8 caracteres. La sesión dura 12 horas.
Nadie puede cambiar su propio rol ni desactivarse, y siempre queda al menos un administrador activo.

## API

Todas las rutas `/api` piden sesión, salvo los dos login y el logout. Sin sesión → **401**; sin permiso → **403**. Una sesión de alumno en una ruta del personal (o al revés) también da **403**.

| Método | Ruta | Qué hace |
|---|---|---|
| POST | `/api/auth/login` | Iniciar sesión (`email, password`); deja la cookie `sesion` |
| POST | `/api/auth/logout` | Cerrar sesión (borra la cookie) |
| POST | `/api/auth/alumno/login` | Iniciar sesión un alumno (`dni, password`) |
| GET | `/api/auth/yo` | Quién tiene la sesión actual (empleado o alumno, según el token) |
| GET | `/api/alumnos` | Lista de alumnos (orden: apellido, nombre) |
| POST | `/api/alumnos` | Crear alumno (`nombre, apellido, dni, email, fechaPago, plan, medio`); registra el primer pago |
| GET | `/api/alumnos/dni/:dni` | Buscar por DNI |
| PUT | `/api/alumnos/:id` | Editar alumno (`plan` opcional; el vencimiento cambia solo si cambia la fecha de pago) |
| DELETE | `/api/alumnos/:id` | Eliminar alumno (y su foto y su ficha de salud) — **solo administración** |
| POST | `/api/alumnos/:id/pago` | Registrar pago (`medio` obligatorio; `fechaPago` y `plan` opcionales: por defecto hoy y su plan) |
| GET | `/api/alumnos/:id/pagos` | Historial de pagos del alumno (incluye los anulados) |
| POST | `/api/pagos/:id/anular` | Anular el último pago del alumno (solo administración) |
| GET | `/api/pagos/recaudacion?meses=12` | Recaudación por mes (solo administración) |
| GET / PUT / DELETE | `/api/alumnos/:id/foto` | Ver / subir (`imagen` en base64) / quitar foto |
| GET / PUT / DELETE | `/api/alumnos/:id/ficha` | Ver / subir (`archivo` en base64 + `fecha` del apto) / quitar la ficha de salud |
| PUT / DELETE | `/api/alumnos/:id/acceso` | Dar o cambiar la contraseña de la app / quitarle el acceso — **solo administración** |
| POST | `/api/alumnos/:id/qr` | Renovarle el código QR — **solo administración** |
| GET | `/api/ingresos` | Lista de asistencias (más recientes primero) |
| POST | `/api/ingresos` | Registrar la asistencia (`dni`); devuelve también el alumno |
| POST | `/api/ingresos/qr` | Registrar la asistencia con el `codigo` del QR (mismas reglas que por DNI) |
| GET | `/api/clases` | Clases o turnos (cualquier rol) |
| POST | `/api/clases` | Crear clase (`nombre, dias, horaInicio, horaFin`) — **solo administración** |
| PUT | `/api/clases/:id` | Editar clase (mismos campos + `activa`) — **solo administración** |
| GET | `/api/clases/:id/alumnos` | Alumnos anotados en una clase |
| GET | `/api/planes` | Planes de cuota (cualquier rol) |
| POST | `/api/planes` | Crear plan (`nombre, duracion: { cantidad, unidad }, precio, diasAviso, clasesPorSemana`) — **solo administración** |
| PUT | `/api/planes/:id` | Editar plan (mismos campos + `activo`) — **solo administración** |
| GET | `/api/rutinas` | Rutinas (cualquier rol); `/api/rutinas/conteos` dice cuántos alumnos tiene cada una |
| POST / PUT | `/api/rutinas` y `/api/rutinas/:id` | Crear o editar rutina (`nombre, objetivo, dias`; al editar, también `activa`) — **solo administración** |
| POST | `/api/rutinas/sugerir` | Propone una rutina con IA (`objetivo, dias, nivel, notas`) y **la devuelve sin guardarla** — **solo administración**. `/api/rutinas/ia/estado` dice si hay clave configurada |
| GET | `/api/mi/perfil`, `/api/mi/asistencias`, `/api/mi/rutina` | Lo que ve el alumno de sí mismo — **solo sesión de alumno** |
| GET | `/api/usuarios` | Cuentas del personal — **solo administración** (igual que las tres siguientes) |
| POST | `/api/usuarios` | Crear cuenta (`nombre, email, rol, password`) |
| PUT | `/api/usuarios/:id` | Editar cuenta (`nombre, email, rol, activo`) |
| PUT | `/api/usuarios/:id/password` | Poner una contraseña nueva (`password`) |
| GET | `/healthz` | Estado del servidor y de la base (503 si la base no responde) |

Los errores siempre vuelven como JSON: `{ "error": "mensaje para mostrar" }`.

## Deploy en Render (un solo servicio)

1. Subí este repo a GitHub (privado).
2. En Render: **New → Web Service** → elegí el repo.
3. Configuración:
   - **Build Command:** `npm run build`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/healthz`
   - **Environment:** `MONGO_URI` = tu URI de Atlas (secreto), `JWT_SECRET` = una clave larga y distinta de la de desarrollo (secreto), `NODE_ENV` = `production` (activa la cookie `Secure`) y `NODE_VERSION` = `22`
   - **Para la propuesta de rutinas con IA (opcional):** `IA_API_KEY` (secreto). Sin ella la app funciona igual, solo que no se ofrece el botón. `IA_URL` e `IA_MODELO` solo hacen falta si se cambia de proveedor; los valores de cada uno están comentados en `backend/.env.example`. La clave gratuita se saca en <https://console.groq.com> → *API Keys*.
   - **Plan:** uno pago (Starter) para que el servicio no se "duerma". El gratuito se apaga tras 15 min sin uso y tarda en despertar.
> **Por qué el build usa `--include=dev`:** con `NODE_ENV=production`, `npm ci` saltea las devDependencies, y `vite` es una devDependency del frontend. Sin ese flag el build falla con `vite: not found` (exit 127). La variable se deja igual porque en ejecución activa la cookie `Secure`.

4. Primer administrador: en Render → **Shell**, con `ADMIN_NOMBRE`, `ADMIN_EMAIL` y `ADMIN_PASSWORD` cargadas como variables, corré `npm run seed:admin --prefix backend`. Después podés borrar esas tres variables. Si la base de producción es otra y tiene ingresos viejos, corré también `npm run migrar:ingresos --prefix backend -- --aplicar` y `npm run migrar:planes --prefix backend -- --aplicar`.
5. En MongoDB Atlas → **Network Access**: permití las IP de salida de Render (aparecen en el panel del servicio, en *Connect → Outbound*) o, si no, `0.0.0.0/0` con un usuario de base con contraseña fuerte.

### Publicar una actualización

Hacé commit y `git push` a la rama principal: Render vuelve a compilar y publica solo. Si algo falla, el deploy anterior sigue funcionando.

## Copias de seguridad

El plan gratuito de Atlas no hace copias, así que las hace el repositorio:

- **Todos los días a las 6 de la mañana** (hora de Argentina) corre el flujo `Copia de seguridad diaria` de GitHub Actions. Guarda la base entera en un archivo comprimido y lo deja adjunto a la ejecución, en la pestaña **Actions**, durante 90 días. También se puede lanzar a mano con *Run workflow*.
- Necesita el secreto **`MONGO_URI`** del repositorio (*Settings → Secrets and variables → Actions*), con la misma dirección de conexión que usa Render. Sin eso, el flujo falla avisando qué falta.

A mano, desde `backend/`:

```bash
npm run respaldo                                  # copia la base de MONGO_URI en backend/respaldos/
npm run respaldo -- --base gimnasio_demo          # copia otra base del mismo servidor
npm run restaurar -- --archivo respaldos/<archivo>.json.gz --base gimnasio_prueba   # prueba en seco
npm run restaurar -- --archivo respaldos/<archivo>.json.gz --base gimnasio_prueba --aplicar
```

La copia es un `.json.gz` en formato EJSON: conserva fechas, `_id` y los archivos binarios (fotos y fichas de salud). `restaurarRespaldo.js` **se niega a escribir sobre una base que ya tiene datos** salvo que se agregue `--reemplazar`. Conviene restaurar siempre primero en una base de prueba y recién después, si hace falta, sobre la real.

`backend/respaldos/` está fuera del control de versiones: las copias tienen datos personales de los alumnos y no deben subirse al repositorio.

## Base de demostración

Para mostrar el sistema sin exponer los datos reales, `npm run preparar:demo -- --aplicar` arma una base aparte (`gimnasio_demo` por defecto) con planes, clases, cuentas de prueba, 20 alumnos ficticios con pagos, asistencias y fichas, y tres rutinas. La base real no se toca: el script se niega si el nombre coincide con el de producción. Se borra con `-- --borrar --aplicar`.

Para que la aplicación publicada use esa base, se cambia el nombre de la base al final de `MONGO_URI` en Render y se vuelve a dejar el original al terminar.
