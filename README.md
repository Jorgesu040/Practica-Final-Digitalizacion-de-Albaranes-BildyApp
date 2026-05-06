# Práctica Final - Digitalización de Albaranes - BildyApp

Backend REST de BildyApp para la práctica final de Programación Web 2.
Extiende la práctica intermedia implementando la gestión completa de clientes, proyectos y albaranes, incluyendo subida de firmas, generación de PDFs y notificaciones en tiempo real mediante WebSockets.

## Stack

- Node.js 22+
- Express 5
- MongoDB Atlas + Mongoose
- Zod
- JWT + bcryptjs
- Multer + Cloudinary (Almacenamiento de firmas)
- PDFKit (Generación de albaranes)
- Socket.IO (Notificaciones en tiempo real)
- Jest + Supertest (Testing)

## Requisitos

- Node.js 22 o superior
- Acceso a una base de datos MongoDB Atlas
- Credenciales de Cloudinary

## Instalación

```bash
npm install
```

## Variables de entorno

Crea un archivo `.env` a partir de `.env.example`.

Variables usadas por la API:

- `NODE_ENV` (ejemplo: `development`, `test`)
- `PORT` (por defecto `3000`)
- `PUBLIC_URL` (opcional)
- `DB_URI`
- `JWT_SECRET`
- `JWT_EXPIRES_IN` (por defecto `15m`)
- `JWT_REFRESH_TOKEN_EXPIRES_IN` (por defecto `7` dias)
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`

## Ejecución

Desarrollo:

```bash
npm run dev
```

Producción:

```bash
npm start
```

Testing (con mongodb-memory-server):

```bash
npm test
```

## Seguridad y middleware

- `helmet` para cabeceras de seguridad
- `express-rate-limit` en `/api`
- `express-mongo-sanitize` contra inyección NoSQL
- Middleware de auth JWT global y para Sockets
- Middleware de roles (`admin`, `guest`)
- Middleware de estado verificado en rutas sensibles

## Flujos clave y Funcionalidades (Práctica Final)

### Gestión de Entidades

- **Clientes (`/api/client`)**: Creación, edición, listado paginado y borrado de clientes asociados a la compañía del usuario autenticado.
- **Proyectos (`/api/project`)**: Gestión de proyectos asociados a clientes. Se valida que el `projectCode` sea único dentro de la misma compañía.
- **Albaranes (`/api/deliverynote`)**: Registro de albaranes con formato dinámico ("horas" o "material").

### Firmas y Generación de PDF

- Existe un endpoint específico (`PUT /api/deliverynote/:id/sign`) que permite firmar un albarán subiendo una imagen mediante `multipart/form-data`.
- Las firmas se suben a **Cloudinary**.
- Una vez firmado, el albarán no puede volver a editarse ni borrarse, y se genera un documento **PDF** (usando `pdfkit`) que queda almacenado de forma permanente.
- Los PDFs pueden descargarse a través del endpoint `GET /api/deliverynote/:id/pdf`.

### WebSockets (Tiempo Real)

- Conexión mediante **Socket.IO** protegida por token JWT.
- Los clientes autenticados se unen automáticamente a una *room* aislada, cuyo identificador es el ID de su compañía.
- El servidor emite notificaciones a los integrantes de la *room* cuando ocurren eventos relevantes:
  - `client:new`
  - `project:new`
  - `deliverynote:new`
  - `deliverynote:signed`

### Borrado Lógico (Soft Delete)

- Implementado a través de un plugin personalizado de Mongoose para Clientes y Proyectos.
- Los elementos con soft delete activado (con `?soft=true` en el `DELETE`) no aparecen en las consultas normales.
- Pueden recuperarse usando endpoints específicos (`/archived` y `/restore`).

## Endpoints

Además de los endpoints heredados de `/api/user`, la API expone:

**Clientes (`/api/client`)**

- `POST /` - Crear cliente
- `GET /` - Listar clientes (paginación, filtros `name`, `cif`, `address.city`)
- `GET /archived` - Listar clientes archivados (soft delete)
- `GET /:id` - Obtener cliente
- `PUT /:id` - Modificar cliente
- `DELETE /:id?soft=true|false` - Borrado de cliente (por defecto `false` = hard delete)
- `PATCH /:id/restore` - Restaurar cliente archivado

**Proyectos (`/api/project`)**

- `POST /` - Crear proyecto
- `GET /` - Listar proyectos (paginación, filtros)
- `GET /archived` - Listar proyectos archivados
- `GET /:id` - Obtener proyecto
- `PUT /:id` - Modificar proyecto
- `DELETE /:id?soft=true|false` - Borrar proyecto
- `PATCH /:id/restore` - Restaurar proyecto

**Albaranes (`/api/deliverynote`)**

- `POST /` - Crear albarán (formato `material` o `hours`)
- `GET /` - Listar albaranes
- `GET /:id` - Obtener albarán
- `PUT /:id/sign` - Firmar albarán (`multipart/form-data`, campo `signature`)
- `GET /:id/pdf` - Descargar PDF generado del albarán
- `DELETE /:id` - Borrar albarán (solo el creador o un admin)

## Estructura de proyecto

La arquitectura del proyecto está organizada de la siguiente manera:

```text
Practica-Final-Digitalizacion-de-Albaranes-BildyApp/
  src/
    config/          # Configuración inicial (BD, Socket.IO, Cloudinary)
    controllers/     # Lógica central para client, project, deliverynote, user
    docs/            # Configuración Swagger UI
    middleware/      # Autenticación JWT, auth Sockets, manejo de roles, Multer, AppError
    models/          # Esquemas de Mongoose (address, client, company, deliveryNote, project, user)
    plugins/         # Plugin Mongoose personalizado para el Soft Delete
    routes/          # Definición de todos los endpoints de Express
    services/        # Lógica de negocio (PDFKit, emisión de eventos Sockets, Cloudinary)
    utils/           # Helpers compartidos, JWT sign/verify, parseo de consultas
    validators/      # Esquemas de validación con Zod para payloads entrantes
    app.js           # Inicialización de Express y servidor HTTP nativo
  tests/             # Tests unitarios y de integración usando Jest + mongodb-memory-server
  http/              # Archivos .http de prueba para la extensión REST Client
  uploads/           # Carpeta para archivos temporales de Multer
  .env.example
  api.http
```

## Estado de entrega

Proyecto alineado con la práctica final de Digitalización de Albaranes en:

- ESM, Node 22+, async/await
- Arquitectura MVC y abstracción en Servicios
- Sockets protegidos y Rooms por Compañía
- Generación de PDFs (PDFKit) y Cloud Storage (Cloudinary)
- Subida de archivos con Multer
- Validación robusta de datos con Zod
- Gestión de Soft Delete y consultas paginadas
- Testing implementado con base de datos en RAM (mongodb-memory-server)
