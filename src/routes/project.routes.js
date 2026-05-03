import {Router} from "express";
import {validate} from "../middleware/validate.js";
import authMiddleware from "../middleware/auth.middleware.js";
import checkVerified from "../middleware/verified.middleware.js";
import hasCompany from "../middleware/onboarding.middleware.js";

import {
    createProjectSchema,
    updateProjectSchema,
    getProjectsSchema,
    deleteProjectSchema
} from "../validators/project.validator.js";
import {paramsIdSchema} from "../validators/reusable.validator.js";

import {
    createProject,
    deleteProject,
    getArchivedProject,
    getProjectById,
    getProjects,
    restoreProject,
    updateProject
} from "../controllers/project.controller.js";

const protectMiddleware = [authMiddleware, checkVerified, hasCompany];

const router = Router();

/**
 * @openapi
 * /project:
 *   post:
 *     tags:
 *       - Projects
 *     summary: Crear un nuevo proyecto
 *     description: Crea un nuevo proyecto asociado a la compañía del usuario. Requiere autenticación.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateProject'
 *     responses:
 *       201:
 *         description: Proyecto creado correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 project:
 *                   type: object
 *                   description: Datos completos del proyecto (modelo Project)
 *       404:
 *         description: Cliente no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       409:
 *         description: El código de proyecto ya existe o está archivado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno del servidor al crear el proyecto
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/', validate(createProjectSchema), ...protectMiddleware, createProject)

/**
 * @openapi
 * /project/{id}:
 *   put:
 *     tags:
 *       - Projects
 *     summary: Actualizar un proyecto
 *     description: Actualiza los datos de un proyecto existente. Requiere autenticación.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: ID del proyecto a actualizar
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateProject'
 *     responses:
 *       200:
 *         description: Proyecto actualizado correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 project:
 *                   type: object
 *                   description: Datos completos del proyecto (modelo Project)
 *       404:
 *         description: Proyecto no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno del servidor al actualizar el proyecto
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put("/:id", validate(updateProjectSchema),...protectMiddleware, updateProject)

/**
 * @openapi
 * /project:
 *   get:
 *     tags:
 *       - Projects
 *     summary: Listar proyectos
 *     description: Obtiene todos los proyectos asociados a la compañía del usuario. Implementa paginación, filtrado y ordenación. Requiere autenticación.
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
 *         description: Número de elementos por página
 *       - in: query
 *         name: client
 *         schema:
 *           type: string
 *         description: Filtrar por ID de cliente
 *       - in: query
 *         name: name
 *         schema:
 *           type: string
 *         description: Filtrar por nombre del proyecto
 *       - in: query
 *         name: active
 *         schema:
 *           type: boolean
 *         description: Filtrar por estado activo
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           default: "(-)createdAt"
 *         description: Campo para ordenar los resultados
 *     responses:
 *       200:
 *         description: Lista de proyectos obtenida correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 projects:
 *                   type: array
 *                   items:
 *                     type: object
 *                     description: Datos completos del proyecto (modelo Project)
 *                 totalPages:
 *                   type: integer
 *                 totalItem:
 *                   type: integer
 *                 currentPage:
 *                   type: integer
 *       500:
 *         description: Error interno del servidor al obtener los proyectos
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get("/", validate(getProjectsSchema) ,...protectMiddleware, getProjects)

/**
 * @openapi
 * /project/archived:
 *   get:
 *     tags:
 *       - Projects
 *     summary: Listar proyectos archivados
 *     description: Devuelve los proyectos asociados a la compañía del usuario que han sido archivados (soft deleted). Requiere autenticación.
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
 *         description: Número de elementos por página
 *       - in: query
 *         name: client
 *         schema:
 *           type: string
 *         description: Filtrar por ID de cliente
 *       - in: query
 *         name: name
 *         schema:
 *           type: string
 *         description: Filtrar por nombre del proyecto
 *       - in: query
 *         name: active
 *         schema:
 *           type: boolean
 *         description: Filtrar por estado activo
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           default: "(-)createdAt"
 *         description: Campo para ordenar los resultados
 *     responses:
 *       200:
 *         description: Lista de proyectos archivados obtenida correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 projects:
 *                   type: array
 *                   items:
 *                     type: object
 *                     description: Datos completos del proyecto (modelo Project)
 *                 totalPages:
 *                   type: integer
 *                 totalItem:
 *                   type: integer
 *                 currentPage:
 *                   type: integer
 *       500:
 *         description: Error interno del servidor al obtener los proyectos archivados
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/archived', ...protectMiddleware, getArchivedProject)

/**
 * @openapi
 * /project/{id}:
 *   get:
 *     tags:
 *       - Projects
 *     summary: Obtener un proyecto por ID
 *     description: Devuelve el proyecto asociado a la compañía del usuario mediante el ID proporcionado. Requiere autenticación.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: ID del proyecto
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Proyecto encontrado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               description: Datos completos del proyecto (modelo Project)
 *       404:
 *         description: Proyecto no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno del servidor al obtener el proyecto
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/:id', validate(paramsIdSchema) ,...protectMiddleware, getProjectById)

/**
 * @openapi
 * /project/{id}:
 *   delete:
 *     tags:
 *       - Projects
 *     summary: Eliminar o archivar un proyecto
 *     description: Permite realizar un borrado lógico (archivado) o definitivo (borrado completo) de un proyecto de una empresa. Requiere autenticación.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: ID del proyecto a eliminar o archivar
 *         schema:
 *           type: string
 *       - in: query
 *         name: soft
 *         schema:
 *           type: boolean
 *         description: Si se proporciona como true, se realiza un soft delete (archivado). Si no, un hard delete (borrado definitivo).
 *     responses:
 *       200:
 *         description: Proyecto eliminado o archivado correctamente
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
 *         description: Proyecto no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno del servidor al eliminar el proyecto
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.delete('/:id', validate(deleteProjectSchema), ...protectMiddleware, deleteProject)



/**
 * @openapi
 * /project/{id}/restore:
 *   patch:
 *     tags:
 *       - Projects
 *     summary: Restaurar un proyecto archivado
 *     description: Restaura un proyecto archivado si el usuario que lo restaura pertenece a la misma empresa. Requiere autenticación.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: ID del proyecto archivado a restaurar
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Proyecto restaurado correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 project:
 *                   type: object
 *                   description: Datos completos del proyecto (modelo Project)
 *       404:
 *         description: Proyecto no encontrado o no está archivado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno del servidor al restaurar el proyecto
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.patch('/:id/restore', validate(paramsIdSchema), ...protectMiddleware, restoreProject)

export default router;
