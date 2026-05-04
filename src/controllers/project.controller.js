import Client from "../models/client.model.js";
import Project from "../models/project.model.js";
import {AppError} from "../utils/AppError.js";
import {buildProjectQuery} from "../utils/queryHelpers.js";
import { notifyNewProject } from "../services/socket.service.js";


export const createProject = async (req, res) => {
    const {name, client, projectCode, email, notes, address} = req.body
    const user = req.user

    const existingProject = await Project.findOne({projectCode, company: user.company}).setOptions({withDeleted: true})

    if (existingProject && !existingProject.deleted) {
        throw AppError.conflict('PROJECT_CODE_ALREADY_EXISTS', 'PROJECT_CODE_ALREADY_EXISTS')
    }

    if (existingProject?.deleted) {
        throw AppError.conflict('Este proyecto fue archivado. Usa el endpoint de restauración.', 'PROJECT_CODE_ARCHIVED')
    }

    const retrievedClient = await Client.findOne({_id: client, company: user.company })

    if (!retrievedClient) {
        throw AppError.notFound('CLIENT_NOT_FOUND', 'CLIENT_NOT_FOUND')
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

    // Emitir evento Socket.IO abstraído
    notifyNewProject(user.company, dataProject);

    res.status(201).json({
        message: "Proyecto creado correctamente",
        project: dataProject
    });
}

export const updateProject = async (req, res) => {
    const {id} = req.params;
    const {name, email, address, notes} = req.body;
    const user = req.user

    const project = await Project.findOne({_id: id, company: user.company});

    if (!project) {
        throw AppError.notFound('PROJECT_NOT_FOUND', 'PROJECT_NOT_FOUND')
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
}

export const getProjects = async (req, res) => {

    const user = req.user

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
}

export const getProjectById = async (req, res) => {
    const {id} = req.params;
    const user = req.user

    const project = await Project.findOne({_id: id, company: user.company});

    if (!project) {
        throw AppError.notFound('PROJECT_NOT_FOUND', 'PROJECT_NOT_FOUND')
    }

    res.status(200).json(project);
}

export const deleteProject = async (req, res) => {
    const {id} = req.params;
    const {soft} = req.query;
    const user = req.user;

    const deletedProject = await Project.findOne({_id: id, company: user.company});

    if (!deletedProject) {
        throw AppError.notFound('PROJECT_NOT_FOUND', 'PROJECT_NOT_FOUND')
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
}

export const getArchivedProject = async (req, res) => {
    const user = req.user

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
}

export const restoreProject = async (req, res) => {
    const { id } = req.params;
    const user = req.user;

    const [project] = await Project.findDeleted({ _id: id, company: user.company });

    if (!project) {
        throw AppError.notFound('PROJECT_NOT_FOUND_OR_NOT_ARCHIVED', 'PROJECT_NOT_FOUND_OR_NOT_ARCHIVED');
    }

    await project.restore();

    res.status(200).json({
        message: 'Proyecto restaurado correctamente',
        project
    });
};