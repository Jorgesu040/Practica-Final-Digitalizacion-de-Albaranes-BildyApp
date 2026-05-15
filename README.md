# BildyApp

Backend REST para registrar albaranes de materiales y horas de trabajo. Cada albarán se vincula a un proyecto, un cliente y la empresa del usuario. La API genera un PDF, admite la firma del cliente y avisa de los cambios en tiempo real mediante Socket.IO.

![Vista previa del PDF generado por BildyApp para un albarán de 24 paneles aislantes, pendiente de firma](docs/media/albaran-demo.png)

[Ver el PDF completo](docs/media/albaran-demo.pdf)

## Generar un albarán de muestra

Con Node.js 22 o superior, ejecuta desde la raíz del repositorio:

```bash
npm ci
node scripts/demo-delivery-note.mjs
```

El script crea un cliente, un proyecto y un albarán con MongoDB temporal y guarda el resultado en `albaran-demo.pdf`.

Para explorar los demás endpoints, abre [Swagger UI en `/api-docs/`](http://localhost:3000/api-docs/) tras arrancar la API, o consulta las [peticiones de albaranes](http/deliverynote.http) y el [flujo de alta de empresa](http/01-flow-empresa-existente.http).

Trabajo de Programación Web II en U-tad. Amplía la [práctica intermedia de gestión de usuarios](https://github.com/Jorgesu040/Practica-Intermedia-Gestion-de-Usuarios-BildyApp).

## Stack

- Node.js 22+
- Express 5
- MongoDB + Mongoose
- Zod
- JWT + bcryptjs
- Multer + Cloudinary (Almacenamiento de firmas)
- PDFKit (Generación de albaranes)
- Socket.IO (Notificaciones en tiempo real)
- Jest + Supertest (Testing)

## Requisitos

- Node.js 22 o superior
- Una instancia de MongoDB local o en Atlas para ejecutar el servidor con persistencia
- Credenciales de Cloudinary para almacenar firmas y PDFs firmados

## Instalación

```bash
npm ci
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
- `JWT_REFRESH_TOKEN_EXPIRES_IN` (por defecto `7` días)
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

## Funcionalidades

### Gestión de Entidades

- **Clientes (`/api/client`)**: Creación, edición, listado paginado y borrado de clientes asociados a la compañía del usuario autenticado.
- **Proyectos (`/api/project`)**: Gestión de proyectos asociados a clientes. Se valida que el `projectCode` sea único dentro de la misma compañía.
- **Albaranes (`/api/deliverynote`)**: Registro de albaranes con formato dinámico ("horas" o "material").

### Firmas y Generación de PDF

- Existe un endpoint específico (`PATCH /api/deliverynote/:id/sign`) que permite firmar un albarán subiendo una imagen mediante `multipart/form-data`.
- Las firmas se suben a **Cloudinary**.
- Una vez firmado, el albarán no puede volver a editarse ni borrarse, y se genera un documento **PDF** (usando `pdfkit`) que queda almacenado de forma permanente.
- Los PDFs pueden descargarse a través del endpoint `GET /api/deliverynote/pdf/:id`.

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

- `POST /` - Crear cliente (`201 Created`)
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
- `PATCH /:id/sign` - Firmar albarán (`multipart/form-data`, campo `signatureImg`)
- `GET /pdf/:id` - Descargar el PDF del albarán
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
