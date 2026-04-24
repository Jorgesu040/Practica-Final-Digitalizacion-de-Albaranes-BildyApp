import Client from '../models/client.model.js';
import {AppError} from "../utils/AppError.js";
import {buildClientQuery} from "../utils/queryHelpers.js";

export const createClient = async (req, res, next) => {
    const {name, cif, email, phone, address} = req.body
    const user = req.user

    try {
        const existingClient = await Client.findOne({cif, company: user.company}).setOptions({withDeleted: true})

        if (existingClient && !existingClient.deleted) {
            return next(AppError.conflict('CLIENT_CIF_ALREADY_EXISTS', 'CLIENT_CIF_ALREADY_EXISTS'))
        }

        if (existingClient?.deleted) {
            return next(AppError.conflict('Este cliente fue archivado. Usa el endpoint de restauración.', 'CLIENT_CIF_ARCHIVED'))
        }

        const clientData = {
            user: user._id,
            company: user.company,
            name,
            cif
        };

        if (email) clientData.email = email;
        if (phone) clientData.phone = phone;
        if (address) clientData.address = address;

        const dataClient = await Client.create(clientData);
        res.status(201).json({
            message: "Cliente creado correctamente",
            client: dataClient
        });

    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_REGISTERING_CLIENT', 'ERR_REGISTERING_CLIENT'))
    }
}


export const updateClient = async (req, res, next) => {
    const {id} = req.params;
    const {name, email, phone, address} = req.body;
    const user = req.user

    try {
        const client = await Client.findOne({_id: id, company: user.company});

        if (!client) {
            return next(AppError.notFound('CLIENT_NOT_FOUND', 'CLIENT_NOT_FOUND'))
        }

        if (name) client.name = name;
        if (email) client.email = email;
        if (phone) client.phone = phone;
        if (address) client.address = address;

        await client.save();
        res.status(200).json({
            message: "Cliente actualizado correctamente",
            client
        });
    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_UPDATING_CLIENT', 'ERR_UPDATING_CLIENT'))
    }

}

export const getClients = async (req, res, next) => {

    const user = req.user

    try {
        const {filter, sortObj, skip, limitNum, pageNum} = buildClientQuery(req.query, user.company);

        const [data, totalItem] = await Promise.all([
            Client.find(filter).sort(sortObj).skip(skip).limit(limitNum),
            Client.countDocuments(filter)
        ]);

        const totalPages = Math.ceil(totalItem / limitNum);

        res.status(200).json({
            clients: data,
            totalPages,
            totalItem,
            currentPage: pageNum
        });
    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_FETCHING_CLIENTS', 'ERR_FETCHING_CLIENTS'))
    }

}

export const getClientById = async (req, res, next) => {
    const {id} = req.params;
    const user = req.user

    try {
        const client = await Client.findOne({_id: id, company: user.company});

        if (!client) {
            return next(AppError.notFound('CLIENT_NOT_FOUND', 'CLIENT_NOT_FOUND'))
        }

        res.status(200).json(client);
    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_FETCHING_CLIENT', 'ERR_FETCHING_CLIENT'))
    }
}

export const deleteClient = async (req, res, next) => {
    const {id} = req.params;
    const {soft} = req.query;
    const user = req.user;

    try {

        const deletedClient = await Client.findOne({_id: id, company: user.company})

        if (!deletedClient) {
            return next(AppError.notFound('CLIENT_NOT_FOUND', 'CLIENT_NOT_FOUND'))
        }

        if (soft) {
            await Client.softDeleteById(deletedClient._id, user.email || null);
        } else {
            await Client.hardDelete(deletedClient._id);
        }

        res.status(200).json({
            message: soft ? 'Cliente archivado correctamente' : 'Cliente eliminado correctamente',
            soft: soft
        });
    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_DELETING_CLIENT', 'ERR_DELETING_CLIENT'))
    }
}

export const getArchivedClients = async (req, res, next) => {
    const user = req.user

    try {
        const {filter, sortObj, skip, limitNum, pageNum} = buildClientQuery(req.query, user.company);

        const [data, totalItem] = await Promise.all([
            Client.findDeleted(filter).sort(sortObj).skip(skip).limit(limitNum),
            Client.countDocuments({...filter, deleted: true}).setOptions({withDeleted: true})
        ]);

        const totalPages = Math.ceil(totalItem / limitNum);

        res.status(200).json({
            clients: data,
            totalPages,
            totalItem,
            currentPage: pageNum
        });
    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_FETCHING_ARCHIVED_CLIENTS', 'ERR_FETCHING_ARCHIVED_CLIENTS'))
    }
}

export const restoreClient = async (req, res, next) => {
    const { id } = req.params;
    const user = req.user;

    try {
        const [client] = await Client.findDeleted({ _id: id, company: user.company });

        if (!client) {
            return next(AppError.notFound('CLIENT_NOT_FOUND_OR_NOT_ARCHIVED', 'CLIENT_NOT_FOUND_OR_NOT_ARCHIVED'));
        }

        await client.restore();

        res.status(200).json({
            message: 'Cliente restaurado correctamente',
            client
        });

    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_RESTORING_CLIENT', 'Error al restaurar el cliente'));
    }
};