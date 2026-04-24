import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import authMiddleware from '../middleware/auth.middleware.js';
import checkVerified from "../middleware/verified.middleware.js";
import hasCompany from "../middleware/onboarding.middleware.js";

import {
    createClientSchema,
    updateClientSchema,
    getClientsSchema,
    deleteClientSchema
} from "../validators/client.validator.js";

import {paramsIdSchema} from "../validators/reusable.validator.js";

import {
    createClient,
    updateClient,
    getClients,
    getClientById,
    deleteClient,
    getArchivedClients,
    restoreClient
} from '../controllers/client.controller.js';


const protectMiddleware = [authMiddleware, checkVerified, hasCompany];

const router = Router();

/** Recibe todos los datos necesarios para crear un cliente (requiere JWT) **/
/*
* - Esta ruta es el registro de un cliente, necesita (aparte del JWT):
*   - name, cif,
*   - email, phone y address son opcionales, pero si se envían se validan
* - Válida el email, normalizado a minúsculas
* - Verifica existencia de email y devuelve 409
* - Verifica que no exista ya un cliente con el mismo CIF dentro de esa compañía
*
* **Respuesta**:
* - Devuelve el cliente creado
* - Al cliente se le asigna el usuario que lo creó y la empresa a la que pertenece
*
* **Nota**: si se intenta crea un cliente archivado, se devuelve un error 409 indicando que el cliente ya existe, pero está archivado, y se le sugiere al usuario que lo restaure.
*/
router.post('/', validate(createClientSchema), ...protectMiddleware, createClient)


/** Recibe JWT de un usuario que pertenezca a su empresa y código **/
/*
* - Esta ruta es básicamente actualizar los datos de un cliente, permite cambiar:
*   - name, email, phone y address
* - Requiere el JWT en la cabecera
* - Si: JWT existe y la compañía asociada es la misma permite cambios.
*   - Se devuelve un ACK (un 200).
* - Si no: error 403 Unauthorized
* - Si no se encuentra el cliente -> 404 Not Found
*/
router.put('/:id', validate(updateClientSchema),...protectMiddleware, updateClient)


/** Listar todos los clientes asociados a la compañía del usuario**/
/*
* - Requiere JWT, devuelve los clientes asociados al Company del User obtenido del JWT
* - Implementa paginación con query params:
*  - page (número de página, default 1)
*  - limit (número de clientes por página, default 10)
* - Implementa filtrado de name con query params (TODO extra: email, phone y address )
* - Implementa ordenación con el param sort (campo a ordenar, default '(-)createdAt')
*
* **Respuesta**:
* - Devuelve un objeto con:
*   - clients: array de clientes que cumplen los criterios de búsqueda, paginados y ordenados
*   - totalPages: número total de páginas disponibles según el total de clientes
*   - totalItems: número total de clientes que cumplen los criterios de búsqueda
*   - currentPage: página actual
*/
router.get('/', validate(getClientsSchema) ,...protectMiddleware, getClients)

/** Listar el cliente asociado a la compañía del usuario buscando por ID **/
/*
* - Requiere token JWT e id, devuelve el cliente asociado al Company del User obtenido del JWT y con el id proporcionado
* - Si no se encuentra el cliente -> 404 Not Found
*/
router.get('/:id', validate(paramsIdSchema), ...protectMiddleware, getClientById)

/** Permite archivar (soft) o borrar (hard) a un cliente de una empresa **/
/*
* - Requiere token JWT e id del cliente a eliminar
* - Si se proporciona la query param ?soft=true, se realiza un soft delete (archivado), si no se proporciona o es false, se realiza un hard delete (borrado definitivo)
*/
router.delete('/:id', validate(deleteClientSchema), ...protectMiddleware, deleteClient)


/** Listar clientes archivados **/
/*
* - Requiere token JWT
* - Devuelve los clientes asociados al Company del User obtenido del JWT que han sido archivados (soft deleted)
*/
router.get('/archived', ...protectMiddleware, getArchivedClients)

/** Restaurar un cliente archivado **/
/*
* - Requiere JWT (validacion), devuelve el cliente restaurado si el usuario que lo restaura pertenece a la misma empresa que el cliente
* - Si no se encuentra el cliente -> 404 Not Found
*/
router.patch('/:id/restore', validate(paramsIdSchema), ...protectMiddleware, restoreClient)

export default router;