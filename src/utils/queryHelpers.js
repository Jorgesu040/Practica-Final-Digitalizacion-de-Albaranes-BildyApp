/**
 * Calcula los parámetros de paginación a partir de los valores de página y límite proporcionados.
 *
 * - page: número de página (default 1)
 * - limit: número de clientes por página (default 10)
 * - skip: número de documentos a saltar (calculado a partir de page y limit)
 * @param {string} page
 * @param {string} limit
 * @return {{pageNum: number, limitNum: number, skip: number}}
 */
function paginate(page, limit) {
    const pageNum = Number.parseInt(page) || 1;
    const limitNum = Number.parseInt(limit) || 10;
    const skip = (pageNum - 1) * limitNum;
    return {pageNum, limitNum, skip};
}

/**
 * Construye un objeto de consulta para paginación, filtrado y ordenación de clientes. (Usado para reutilizar en getClients y getArchivedClients)
 *
 * - Paginación:
 *   - page: número de página (default 1)
 *   - limit: número de clientes por página (default 10)
 *   - skip: número de documentos a saltar (calculado a partir de page y limit)
 *  - Filtrado:
 *   - name: filtro por nombre (case-insensitive, búsqueda parcial)
 *  - Ordenación:
 *   - sort: campo a ordenar (default 'createdAt', orden descendente). Si el campo empieza con '-', orden ascendente.
 * @param query - Objeto de query params de la solicitud (req.query)
 * @param company - ID de la compañía para filtrar los clientes (obtenido del JWT del usuario)
 * @returns {{filter: {company: *}, sortObj: {createdAt: number}, skip: number, limitNum: number|number, pageNum: number|number}}
 */
export const buildClientQuery = (query, company) => {
    const { page, limit, name, sort } = query;

    const {pageNum, limitNum, skip} = paginate(page, limit);

    const sortObj = sort
        ? { [sort.replace('-', '')]: sort.startsWith('-') ? -1 : 1 }
        : { createdAt: -1 };

    const filter = {
        company,
        ...(name && { name: { $regex: name, $options: 'i' } }),
    };

    return { filter, sortObj, skip, limitNum, pageNum };
};


/**
 * Construye un objeto de consulta para paginación, filtrado y ordenación de proyectos. (Usado para reutilizar en getProjects y getArchivedProjects)
 *
 * - Paginación:
 *   - page: número de página (default 1)
 *   - limit: número de clientes por página (default 10)
 *   - skip: número de documentos a saltar (calculado a partir de page y limit)
 *  - Filtrado:
 *   - name: filtro por nombre (case-insensitive, búsqueda parcial)
 *   - client: filtro por clientId (TODO: lanza error si el clientId no existe)
 *   - active: filtra si el proyecto está activo actualmente (true|false)
 *  - Ordenación:
 *   - sort: campo a ordenar (default 'createdAt', orden descendente). Si el campo empieza con '-', orden ascendente.
 * @param query - Objeto de query params de la solicitud (req.query)
 * @param company - ID de la compañía para filtrar los proyectos (obtenido del JWT del usuario)
 * @returns {{filter: {company: *}, sortObj: {createdAt: number}, skip: number, limitNum: number|number, pageNum: number|number}}
 */
export const buildProjectQuery = (query, company) => {
    const { page, limit, client, name, active, sort } = query;

    const {pageNum, limitNum, skip} = paginate(page, limit);

    const sortObj = sort
        ? { [sort.replace('-', '')]: sort.startsWith('-') ? -1 : 1 }
        : { createdAt: -1 };

    const filter = {
        company,
        ...(name && { name: { $regex: name, $options: 'i' } }),
        ...(client && {client: client}),
        ...(active !== undefined && {active: active})
    };

    return { filter, sortObj, skip, limitNum, pageNum };
};


/**
 * Construye un objeto de consulta para paginación, filtrado y ordenación de albaranes. (Usado para reutilizar en getDeliveryNotes)
 *
 * - Paginación:
 *   - page: número de página (default 1)
 *   - limit: número de clientes por página (default 10)
 *   - skip: número de documentos a saltar (calculado a partir de page y limit)
 *  - Filtrado:
 *   - project: filtro por projectId (TODO: lanza error si el projectId no existe)
 *   - client: filtro por clientId (TODO: lanza error si el clientId no existe)
 *   - format: filtro por formato del albarán (hours|material)
 *   - signed: filtro por si el albarán está firmado o no (true|false)
 *   - from y to: filtro por rango de fechas (workDate)
 *  - Ordenación:
 *   - sort: campo a ordenar (default 'workDate', orden descendente). Si el campo empieza con '-', orden ascendente.
 * @param query - Objeto de query params de la solicitud (req.query)
 * @param company - ID de la compañía para filtrar los proyectos (obtenido del JWT del usuario)
 * @returns {{filter: {company: *}, sortObj: {workDate: number}, skip: number, limitNum: number|number, pageNum: number|number}}
 */
export const buildDeliveryNoteQuery = (query, company) => {
    const { page, limit, project, client, format, signed, from, to, sort } = query;

    const {pageNum, limitNum, skip} = paginate(page, limit);

    const sortObj = sort
        ? { [sort.replace('-', '')]: sort.startsWith('-') ? -1 : 1 }
        : { workDate: -1 };

    const filter = {
        company,
        ...(project && {project: project}),
        ...(client && {client: client}),
        ...(format && {format: format}),
        ...(signed !== undefined && {signed: signed}),
        ...(from && to && {workDate: {$gte: new Date(from), $lte: new Date(to)}}),
    };

    return { filter, sortObj, skip, limitNum, pageNum };
};