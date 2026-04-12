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

    const pageNum  = Number.parseInt(page)  || 1;
    const limitNum = Number.parseInt(limit) || 10;
    const skip     = (pageNum - 1) * limitNum;

    const sortObj = sort
        ? { [sort.replace('-', '')]: sort.startsWith('-') ? -1 : 1 }
        : { createdAt: -1 };

    const filter = {
        company,
        ...(name && { name: { $regex: name, $options: 'i' } }),
    };

    return { filter, sortObj, skip, limitNum, pageNum };
};