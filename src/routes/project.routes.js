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

/** Recibe todos los datos necesarios para crear un proyecto (requiere JWT) **/
/*
* - Esta ruta es la creación de un proyecto, para ello, se reciben y validan los siguientes datos:
*   - name, client (ID del cliente), projectCode
*   - email, notes, address no hacen falta para empezar, pero se validan si se envían
*
* - Válida el email, normalizado a minúsculas
* - Verifica la existencia de que el projectCode es único (si no devuelve 409)
* - Verifica que exista ese cliente en esa compañía
*
* **Respuesta**:
* - Devuelve el proyecto creado
* - Al proyecto se le asigna el usuario y compañia que lo creo y el cliente que se haya enviado en la petición
*
* * **Nota**: si se intenta crear un proyecto archivado (se repite projectCode), se devuelve un error 409 indicando que el proyecto con ese codigo ya existe, pero está archivado, y se le sugiere al usuario que lo restaure.
 */
router.post('/', validate(createProjectSchema), ...protectMiddleware, createProject)

/** Ruta que permite cambiar ciertos datos de un proyecto ya creado **/
/*
* - Esta ruta sirve para actualizar los datos del proyecto de un cliente, permite cambiar:
*   - name, email, address y notes
* - Requiere un JWT en la cabecera
* - Si: JWT existe y el proyecto existe, realiza los cambios
*   - Se devuelve un ACK (un 200) + proyecto actualizado
* - Si no: 403 Unauthorized
* - Si no se encuentra el proyecto -> 404 not found
 */
router.put("/:id", validate(updateProjectSchema),...protectMiddleware, updateProject)

/** Ruta que permite obtener todos los proyectos asociados a la compañia del usuario **/
/*
* - Requiere JWT, devuelve los proyecto asociados al Company del User obtenido del JWT
* - Implementa paginación con query params:
*  - page (número de página, default 1)
*  - limit (número de proyectos por página, default 10)
* - Implementa filtrado con query params (client, name, active)
* - Implementa ordenación con el param sort (campo a ordenar, default '(-)createdAt')
*
* **Respuesta**:
* - Devuelve un objeto con:
*   - projects: array de clientes que cumplen los criterios de búsqueda, paginados y ordenados
*   - totalPages: número total de páginas disponibles según el total de clientes
*   - totalItems: número total de clientes que cumplen los criterios de búsqueda
*   - currentPage: página actual
 */
router.get("/", validate(getProjectsSchema) ,...protectMiddleware, getProjects)

/** Listar el proyecto asociado a la compañía del usuario buscando por ID **/
/*
* - Requiere token JWT e id, devuelve el proyecto asociado al Company del User obtenido del JWT y con el id proporcionado
* - Si no se encuentra el proyecto -> 404 Not Found
*/
router.get('/:id', validate(paramsIdSchema) ,...protectMiddleware, getProjectById)

/** Permite archivar (soft) o borrar (hard) a proyecto de una empresa **/
/*
// TODO: quien debería poder eliminar o archivar un proyecto (a sí mismo y el admin?)
* - Requiere token JWT e id del proyecto a eliminar
* - Si se proporciona la query param ?soft=true, se realiza un soft delete (archivado), si no se proporciona o es false, se realiza un hard delete (borrado definitivo)
*/
router.delete('/:id', validate(deleteProjectSchema), ...protectMiddleware, deleteProject)

/** Listar proyectos activados **/
/*
* - Requiere token JWT
* - Devuelve los proyectos asociados al Company del User obtenido del JWT que han sido archivados (soft deleted)
*/
router.get('/archived', ...protectMiddleware, getArchivedProject)

/** Restaurar un proyecto archivado **/
/*
* - Requiere JWT (validación), devuelve el proyecto restaurado si el usuario que lo restaura pertenece a la misma empresa que el cliente
* - Si no se encuentra el proyecto -> 404 Not Found
*/
router.patch('/:id/restore', validate(paramsIdSchema), ...protectMiddleware, restoreProject)


export default router;



