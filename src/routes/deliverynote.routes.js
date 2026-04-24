import {Router} from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import checkVerified from "../middleware/verified.middleware.js";
import hasCompany from "../middleware/onboarding.middleware.js";
import {validate} from "../middleware/validate.js";

import {
    createDeliveryNoteSchema,
    getDeliveryNotesSchema,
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
const router = Router()

/** Recibe todos los datos necesarios para crear un albarán y asociarlo a un proyecto (requiere JWT) **/
/*
* - Esta ruta es la creación de un albarán, para ello, se reciben y validan los siguientes datos:
*   - format [material u hours], projectId, workDate, description
*   - Según el formato:
*       - material: material, quantity, unit
*       - hours: hours, [workers] -> ([name, hours])
*
* - Valída que según el formato se cumplan los campos asociados
* - Verifica la existencia del proyecto y extrae el cliente asociado de ahí.
* - Verifica el formato de la fecha
*
* **Respuesta**:
* - Devuelve el albarán creado
* - Al albarán se le asigna el usuario y compañia que lo creó y el cliente del proyecto que se haya enviado en la petición
 */
router.post('/', validate(createDeliveryNoteSchema), ...protectMiddleware, createDeliveryNote)

/** Ruta que permite obtener todos los albaranes asociados a la compañia del usuario **/
/*
* - Requiere JWT, devuelve los albaranes asociados al Company del User obtenido del JWT
* - Implementa paginación con query params:
*  - page (número de página, default 1)
*  - limit (número de albaranes por página, default 10)
* - Implementa filtrado con query params (project, client, format<hours|material>, signed<true|false>, from y to)
* - Implementa ordenación con el param sort (campo a ordenar, default '(-)workDate')
*
* **Respuesta**:
* - Devuelve un objeto con:
*   - deliveryNotes: array de clientes que cumplen los criterios de búsqueda, paginados y ordenados
*   - totalPages: número total de páginas disponibles según el total de clientes
*   - totalItems: número total de clientes que cumplen los criterios de búsqueda
*   - currentPage: página actual
 */
router.get('/', validate(getDeliveryNotesSchema), ...protectMiddleware, getDeliveryNotes)

/** Listar el albarán asociado a la compañía del usuario buscando por ID **/
/*
* - Requiere token JWT e id, devuelve el albarán asociado al Company del User obtenido del JWT y con el id proporcionado
* - Si no se encuentra el proyecto -> 404 Not Found
* - De las relaciones existentes devuelve los objetos User, Company, Project y Client populated
*/
router.get('/:id', validate(paramsIdSchema), ...protectMiddleware, getDeliveryNoteById)

/** Descargar el pdf asociado a un albarán **/
/*
* - Genera un pdf y lo devuelve para descargar, si aún no se ha firmado, el pdf se genera en cada petición
* - Si el albarán ya está firmado, existe un pdf generado con la firma en la nube, por lo que se descarga ese pdf con la firma incluida
* - Devuelve un pdf los datos del usuario, del cliente, del proyecto y del albarán (horas o materiales), y la firma si está firmado
* - Solo se puede descargar los albaranes pertenecientes al usuario (o si es el dueño los de la compañía la de sus empleados (guests))
*/
router.get('/pdf/:id', validate(paramsIdSchema), ...protectMiddleware, getDeliveryNotePDF)


/** Ruta que permite firmar un albarán (subir img firma y generar pdf firmado) **/
/*
* - Requiere JWT (validación), si el pdf no existe, lo genera, si ya existe, lo actualiza (reemplaza en la nube) con la firma
* - Solo se puede firmar los albaranes pertenecientes al usuario (o si es el dueño los de la compañía la de sus empleados (guests))
* - Solo se puede firmar una vez, si ya está firmado, devuelve un error 409 indicando que ya está firmado
* - Sube a la nube tanto el pdf firmado como la imagen de la firma (en formato png o jpg)
* - Si no se encuentra el albarán -> 404 Not Found
*/
import {memoryPhotoUploadMiddleware} from "../middleware/upload.js";

router.patch('/:id/sign', validate(paramsIdSchema), ...protectMiddleware, memoryPhotoUploadMiddleware.single('signatureImg'), signDeliveryNote) 

/** Permite eliminar un albarán **/
/* Requiere token JWT e id del albarán a eliminar, solo se puede eliminar un albarán si el usuario es el dueño o es un guest y pertenece a la compañía del dueño
* - No se puede eliminar un albarán firmado, si se intenta eliminar un albarán firmado, devuelve un error 409 indicando que no se puede eliminar un albarán firmado
* - Si no se encuentra el albarán -> 404 Not Found
 */
router.delete('/:id', validate(paramsIdSchema), ...protectMiddleware, deleteDeliveryNote)

export default router;



