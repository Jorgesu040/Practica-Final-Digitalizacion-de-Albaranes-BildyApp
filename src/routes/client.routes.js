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

/**
 * @openapi
 * /api/client:
 *   post:
 *     summary: Crear un nuevo cliente
 *     description: Registra un cliente asociado a la compañía del usuario. Valida el CIF y verifica que no exista un cliente con el mismo CIF en la empresa (o sugiere restaurarlo si está archivado).
 *     tags:
 *       - Clients
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateClient'
 *     responses:
 *       201:
 *         description: Cliente creado correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 client:
 *                   type: object
 *                   description: Datos completos del cliente (modelo Client)
 *       409:
 *         description: Conflicto - El cliente ya existe con el mismo CIF o está archivado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno al registrar el cliente
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/', validate(createClientSchema), ...protectMiddleware, createClient)


/**
 * @openapi
 * /api/client/{id}:
 *   put:
 *     summary: Actualizar datos de un cliente
 *     description: Actualiza los datos (name, email, phone, address) de un cliente existente, verificando que pertenezca a la compañía del usuario.
 *     tags:
 *       - Clients
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           $ref: '#/components/schemas/ObjectId'
 *         description: ID del cliente
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateClient'
 *     responses:
 *       200:
 *         description: Cliente actualizado correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 client:
 *                   type: object
 *                   description: Datos completos del cliente (modelo Client)
 *       404:
 *         description: Cliente no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno al actualizar el cliente
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put('/:id', validate(updateClientSchema),...protectMiddleware, updateClient)


/**
 * @openapi
 * /api/client:
 *   get:
 *     summary: Listar clientes de la empresa
 *     description: Obtiene la lista de clientes asociados a la compañía del usuario con soporte para paginación, filtrado (por name) y ordenación.
 *     tags:
 *       - Clients
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Número de página
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Cantidad de clientes por página
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           default: '(-)createdAt'
 *         description: Criterio de ordenación
 *       - in: query
 *         name: name
 *         schema:
 *           type: string
 *         description: Filtrar por coincidencia en el nombre
 *     responses:
 *       200:
 *         description: Lista de clientes obtenida correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 clients:
 *                   type: array
 *                   items:
 *                     type: object
 *                 totalPages:
 *                   type: integer
 *                 totalItem:
 *                   type: integer
 *                 currentPage:
 *                   type: integer
 *       500:
 *         description: Error interno al obtener los clientes
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/', validate(getClientsSchema) ,...protectMiddleware, getClients)


/**
 * @openapi
 * /api/client/archived:
 *   get:
 *     summary: Listar clientes archivados
 *     description: Obtiene la lista de clientes archivados (soft deleted) asociados a la compañía del usuario.
 *     tags:
 *       - Clients
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Número de página
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Cantidad de clientes por página
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           default: '(-)createdAt'
 *         description: Criterio de ordenación
 *       - in: query
 *         name: name
 *         schema:
 *           type: string
 *         description: Filtrar por coincidencia en el nombre
 *     responses:
 *       200:
 *         description: Lista de clientes archivados obtenida correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 clients:
 *                   type: array
 *                   items:
 *                     type: object
 *                 totalPages:
 *                   type: integer
 *                 totalItem:
 *                   type: integer
 *                 currentPage:
 *                   type: integer
 *       500:
 *         description: Error interno al obtener los clientes archivados
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/archived', ...protectMiddleware, getArchivedClients)

/**
 * @openapi
 * /api/client/{id}:
 *   get:
 *     summary: Obtener un cliente por ID
 *     description: Obtiene los detalles de un cliente específico buscando por su ID, siempre que pertenezca a la empresa del usuario.
 *     tags:
 *       - Clients
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           $ref: '#/components/schemas/ObjectId'
 *         description: ID del cliente
 *     responses:
 *       200:
 *         description: Cliente obtenido correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 client:
 *                   type: object
 *                   description: Datos completos del cliente (modelo Client)
 *       404:
 *         description: Cliente no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno al obtener el cliente
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/:id', validate(paramsIdSchema), ...protectMiddleware, getClientById)


/**
 * @openapi
 * /api/client/{id}:
 *   delete:
 *     summary: Eliminar o archivar un cliente
 *     description: Permite archivar (soft delete) o borrar (hard delete) a un cliente de la empresa dependiendo del parámetro 'soft'.
 *     tags:
 *       - Clients
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           $ref: '#/components/schemas/ObjectId'
 *         description: ID del cliente
 *       - in: query
 *         name: soft
 *         schema:
 *           type: boolean
 *         description: Si se envía como true se archiva, sino se borra definitivamente
 *     responses:
 *       200:
 *         description: Operación completada correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 soft:
 *                   type: boolean
 *       404:
 *         description: Cliente no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno al borrar/archivar el cliente
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.delete('/:id', validate(deleteClientSchema), ...protectMiddleware, deleteClient)





/**
 * @openapi
 * /api/client/{id}/restore:
 *   patch:
 *     summary: Restaurar un cliente archivado
 *     description: Restaura un cliente que fue previamente archivado (soft delete), validando que pertenezca a la empresa del usuario.
 *     tags:
 *       - Clients
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           $ref: '#/components/schemas/ObjectId'
 *         description: ID del cliente
 *     responses:
 *       200:
 *         description: Cliente restaurado correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 client:
 *                   type: object
 *                   description: Datos completos del cliente (modelo Client)
 *       404:
 *         description: Cliente no encontrado o no está archivado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno al restaurar el cliente
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.patch('/:id/restore', validate(paramsIdSchema), ...protectMiddleware, restoreClient)

export default router;