import Client from "../models/client.model.js";
import Project from "../models/project.model.js";
import {AppError} from "../utils/AppError.js";
import {buildProjectQuery} from "../utils/queryHelpers.js";


export const createProject = async (req, res, next) => {
    const {name, client, projectCode, email, notes, address} = req.body
    const user = req.user

    try {
        const existingProject = await Project.findOne({projectCode, company: user.company}).setOptions({withDeleted: true})

        if (existingProject && !existingProject.deleted) {
            return next(AppError.conflict('PROJECT_CODE_ALREADY_EXISTS', 'PROJECT_CODE_ALREADY_EXISTS'))
        }

        if (existingProject?.deleted) {
            return next(AppError.conflict('Este proyecto fue archivado. Usa el endpoint de restauración.', 'PROJECT_CODE_ARCHIVED'))
        }

        const retrievedClient = await Client.findOne({_id: client, company: user.company })

        if (!retrievedClient) {
            return next(AppError.notFound('CLIENT_NOT_FOUND', 'CLIENT_NOT_FOUND'))
        }

        const projectData = {
            user: user._id,
            company: user.company,
            client: retrievedClient,
            name,
            projectCode
        }

        if (email) projectData.email = email;
        if (notes) projectData.notes = notes;
        if (address) projectData.address = address;

        const dataProject = await Project.create(projectData)

        res.status(201).json({
            message: "Proyecto creado correctamente",
            project: dataProject
        });
    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_CREATING_PROJECT', 'ERR_CREATING_PROJECT'))
    }
}

export const updateProject = async (req, res, next) => {
    const {id} = req.params;
    const {name, email, address, notes} = req.body;
    const user = req.user

    try {
        const project = await Project.findOne({_id: id, company: user.company});

        if (!project) {
            return next(AppError.notFound('PROJECT_NOT_FOUND', 'PROJECT_NOT_FOUND'))
        }

        if (name) project.name = name;
        if (email) project.email = email;
        if (address) project.address = address;
        if (notes) project.notes = notes;

        await project.save();
        res.status(200).json({
            message: "Proyecto actualizado correctamente",
            project
        });
    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_UPDATING_PROJECT', 'ERR_UPDATING_PROJECT'))
    }
}

export const getProjects = async (req, res, next) => {

    const user = req.user

    try {
        const {filter, sortObj, skip, limitNum, pageNum} = buildProjectQuery(req.query, user.company);

        const [data, totalItem] = await Promise.all([
            Project.find(filter).sort(sortObj).skip(skip).limit(limitNum),
            Project.countDocuments(filter)
        ]);

        const totalPages = Math.ceil(totalItem / limitNum);

        res.status(200).json({
            projects: data,
            totalPages,
            totalItem,
            currentPage: pageNum
        });
    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_FETCHING_PROJECTS', 'ERR_FETCHING_PROJECTS'))
    }
}

export const getProjectById = async (req, res, next) => {
    const {id} = req.params;
    const user = req.user

    try {
        const project = await Project.findOne({_id: id, company: user.company});

        if (!project) {
            return next(AppError.notFound('PROJECT_NOT_FOUND', 'PROJECT_NOT_FOUND'))
        }

        res.status(200).json(project);
    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_FETCHING_PROJECT', 'ERR_FETCHING_PROJECT'))
    }
}

export const deleteProject = async (req, res, next) => {
    const {id} = req.params;
    const {soft} = req.query;
    const user = req.user;

    try {

        const deletedProject = await Project.findOne({_id: id, company: user.company});

        if (!deletedProject) {
            return next(AppError.notFound('PROJECT_NOT_FOUND', 'PROJECT_NOT_FOUND'))
        }

        if (soft) {
            await Project.softDeleteById(deletedProject._id, user.email || null);
        } else {
            await Project.hardDelete(deletedProject._id);
        }

        res.status(200).json({
            message: soft ? 'Proyecto archivado correctamente' : 'Proyecto eliminado correctamente',
            soft: soft
        });
    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_DELETING_PROJECT', 'ERR_DELETING_PROJECT'))
    }
}

export const getArchivedProject = async (req, res, next) => {
    const user = req.user

    try {
        const {filter, sortObj, skip, limitNum, pageNum} = buildProjectQuery(req.query, user.company);

        const [data, totalItem] = await Promise.all([
            Project.findDeleted(filter).sort(sortObj).skip(skip).limit(limitNum),
            Project.countDocuments({...filter, deleted: true}).setOptions({withDeleted: true})
        ]);

        const totalPages = Math.ceil(totalItem / limitNum);

        res.status(200).json({
            projects: data,
            totalPages,
            totalItem,
            currentPage: pageNum
        });
    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_FETCHING_ARCHIVED_PROJECTS', 'ERR_FETCHING_ARCHIVED_PROJECTS'))
    }
}

export const restoreProject = async (req, res, next) => {
    const { id } = req.params;
    const user = req.user;

    try {
        const [project] = await Project.findDeleted({ _id: id, company: user.company });

        if (!project) {
            return next(AppError.notFound('PROJECT_NOT_FOUND_OR_NOT_ARCHIVED', 'PROJECT_NOT_FOUND_OR_NOT_ARCHIVED'));
        }

        await project.restore();

        res.status(200).json({
            message: 'Proyecto restaurado correctamente',
            project
        });

    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_RESTORING_PROJECT', 'Error al restaurar el proyecto'));
    }
};