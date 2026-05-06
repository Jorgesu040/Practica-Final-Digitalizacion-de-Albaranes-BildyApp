import DeliveryNote from '../models/deliveryNote.model.js';
import Project from '../models/project.model.js';

export const getDashboardStats = async (req, res) => {
    const companyId = req.user.company;

    // 1. Total de albaranes agrupados por mes/año y firmados
    const deliveryNotesByMonth = await DeliveryNote.aggregate([
        { $match: { company: companyId, deleted: false } },
        {
            $group: {
                _id: {
                    month: { $month: "$workDate" },
                    year: { $year: "$workDate" }
                },
                total: { $sum: 1 },
                signed: { $sum: { $cond: ["$signed", 1, 0] } }
            }
        },
        { $sort: { "_id.year": -1, "_id.month": -1 } }
    ]);

    // 2. Horas totales trabajadas por proyecto (solo albaranes de tipo 'hours')
    const hoursByProject = await DeliveryNote.aggregate([
        { $match: { company: companyId, format: 'hours', deleted: false } },
        {
            $group: {
                _id: "$project",
                totalHours: { $sum: "$hours" }
            }
        },
        {
            $lookup: {
                from: "projects", // Colección de proyectos en Mongoose
                localField: "_id",
                foreignField: "_id",
                as: "projectData"
            }
        },
        { $unwind: "$projectData" },
        {
            $project: {
                _id: 1,
                projectName: "$projectData.name",
                totalHours: 1
            }
        },
        { $sort: { totalHours: -1 } }
    ]);

    // 3. Proyectos agrupados por cliente (Top 5 con más proyectos)
    const projectsByClient = await Project.aggregate([
        { $match: { company: companyId, deleted: false } },
        {
            $group: {
                _id: "$client",
                totalProjects: { $sum: 1 }
            }
        },
        {
            $lookup: {
                from: "clients", // Colección de clientes en Mongoose
                localField: "_id",
                foreignField: "_id",
                as: "clientData"
            }
        },
        { $unwind: "$clientData" },
        {
            $project: {
                _id: 1,
                clientName: "$clientData.name",
                totalProjects: 1
            }
        },
        { $sort: { totalProjects: -1 } },
        { $limit: 5 }
    ]);

    res.status(200).json({
        deliveryNotesByMonth,
        hoursByProject,
        projectsByClient
    });
};