import {Router} from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import checkVerified from "../middleware/verified.middleware.js";
import hasCompany from "../middleware/onboarding.middleware.js";
import {validate, validateFile} from "../middleware/validate.js";
import {memoryPhotoUploadMiddleware} from "../middleware/upload.js";

import {
    createDeliveryNoteSchema,
    getDeliveryNotesSchema,
    signatureFileSchema
} from "../validators/deliverynote.validator.js";

import {
    createDeliveryNote,
    getDeliveryNotes,
    getDeliveryNoteById,
    deleteDeliveryNote,
    getDeliveryNotePDF,
    signDeliveryNote
} from "../controllers/deliverynote.controller.js";
import {paramsIdSchema} from "../validators/reusable.validator.js";

const protectMiddleware = [authMiddleware, checkVerified, hasCompany];
const router = Router();

/**
 * @openapi
 * /:
 *   post:
 *     summary: Crear un nuevo albarán
 *     description: Recibe los datos para crear un albarán (material u horas) y lo asocia al proyecto, cliente, usuario y compañía correspondientes.
 *     tags: [Delivery Notes]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateDeliveryNote'
 *     responses:
 *       201:
 *         description: Albarán creado correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Albarán creado correctamente
 *                 deliveryNote:
 *                   type: object
 *                   description: Datos completos del albarán (modelo DeliveryNote)
 *       404:
 *         description: Proyecto no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno al crear el albarán
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/', validate(createDeliveryNoteSchema), ...protectMiddleware, createDeliveryNote);

/**
 * @openapi
 * /:
 *   get:
 *     summary: Obtener todos los albaranes
 *     description: Obtiene todos los albaranes de la compañía del usuario. Implementa paginación, filtrado y ordenación.
 *     tags: [Delivery Notes]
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
 *         name: project
 *         schema:
 *           type: string
 *         description: ID del proyecto para filtrar
 *       - in: query
 *         name: client
 *         schema:
 *           type: string
 *         description: ID del cliente para filtrar
 *       - in: query
 *         name: format
 *         schema:
 *           type: string
 *           enum: [hours, material]
 *         description: Formato del albarán para filtrar
 *       - in: query
 *         name: signed
 *         schema:
 *           type: boolean
 *         description: Estado de firma para filtrar
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Fecha de inicio para filtrar
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Fecha de fin para filtrar
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *         description: Criterio de ordenación (ej. -workDate)
 *     responses:
 *       200:
 *         description: Lista de albaranes devuelta con éxito
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 deliveryNotes:
 *                   type: array
 *                   items:
 *                     type: object
 *                 totalPages:
 *                   type: integer
 *                   example: 5
 *                 totalItem:
 *                   type: integer
 *                   example: 50
 *                 currentPage:
 *                   type: integer
 *                   example: 1
 *       500:
 *         description: Error interno al obtener los albaranes
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/', validate(getDeliveryNotesSchema), ...protectMiddleware, getDeliveryNotes);

/**
 * @openapi
 * /{id}:
 *   get:
 *     summary: Obtener albarán por ID
 *     description: Lista el albarán asociado a la compañía del usuario buscando por su ID.
 *     tags: [Delivery Notes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           $ref: '#/components/schemas/ObjectId'
 *         description: ID del albarán
 *     responses:
 *       200:
 *         description: Albarán devuelto con éxito
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 deliveryNote:
 *                   type: object
 *                   description: Datos completos del albarán (modelo DeliveryNote)
 *       404:
 *         description: Albarán no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno al obtener el albarán
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/:id', validate(paramsIdSchema), ...protectMiddleware, getDeliveryNoteById);

/**
 * @openapi
 * /pdf/{id}:
 *   get:
 *     summary: Descargar PDF del albarán
 *     description: Genera y devuelve el PDF del albarán para descargar. Si ya está firmado, descarga el PDF firmado desde la nube.
 *     tags: [Delivery Notes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           $ref: '#/components/schemas/ObjectId'
 *         description: ID del albarán
 *     responses:
 *       200:
 *         description: Archivo PDF del albarán
 *         content:
 *           application/pdf:
 *             schema:
 *               type: string
 *               format: binary
 *       401:
 *         description: No tienes permisos para descargar este albarán
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Albarán no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno al obtener o generar el PDF
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/pdf/:id', validate(paramsIdSchema), ...protectMiddleware, getDeliveryNotePDF);

/**
 * @openapi
 * /{id}/sign:
 *   patch:
 *     summary: Firmar un albarán
 *     description: Firma un albarán subiendo una imagen de firma y genera un PDF firmado.
 *     tags: [Delivery Notes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           $ref: '#/components/schemas/ObjectId'
 *         description: ID del albarán
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               signatureImg:
 *                 type: string
 *                 format: binary
 *                 description: Imagen de la firma (png o jpg)
 *     responses:
 *       200:
 *         description: Albarán firmado correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Albarán firmado correctamente
 *                 deliveryNote:
 *                   type: object
 *                   description: Datos completos del albarán (modelo DeliveryNote)
 *       401:
 *         description: No tienes permisos para firmar este albarán
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Albarán no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       409:
 *         description: El albarán ya está firmado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno al firmar el albarán
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.patch('/:id/sign', validate(paramsIdSchema), ...protectMiddleware, memoryPhotoUploadMiddleware.single('signatureImg'), validateFile(signatureFileSchema), signDeliveryNote);

/**
 * @openapi
 * /{id}:
 *   delete:
 *     summary: Eliminar un albarán
 *     description: Permite eliminar un albarán que no esté firmado si se tienen los permisos necesarios.
 *     tags: [Delivery Notes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           $ref: '#/components/schemas/ObjectId'
 *         description: ID del albarán a eliminar
 *     responses:
 *       200:
 *         description: Albarán eliminado correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Albarán eliminado correctamente
 *       401:
 *         description: No autorizado para eliminar el albarán
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Albarán no encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       409:
 *         description: No se puede eliminar un albarán firmado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno al eliminar el albarán
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.delete('/:id', validate(paramsIdSchema), ...protectMiddleware, deleteDeliveryNote);

export default router;
