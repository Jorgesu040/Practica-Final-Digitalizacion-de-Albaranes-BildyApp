import DeliveryNote from "../models/deliveryNote.model.js";
import Project from "../models/project.model.js";
import {AppError} from "../utils/AppError.js";
import {buildDeliveryNoteQuery} from "../utils/queryHelpers.js";

export const createDeliveryNote = async (req, res, next) => {
    const {project, format, material, quantity, unit, hours, workers} = req.body
    const user = req.user

    try {
        const existingProject = await Project.findOne({_id: project, company: user.company})

        if (!existingProject) {
            return next(AppError.notFound('PROJECT_NOT_FOUND', 'PROJECT_NOT_FOUND'))
        }

        const deliveryNoteData = {
            project,
            format
        }

        if (format === 'material') {
            deliveryNoteData.material = material
            deliveryNoteData.quantity = quantity
            deliveryNoteData.unit = unit
        } else if (format === 'hours') {
            deliveryNoteData.hours = hours
            deliveryNoteData.workers = workers
        }

        const deliveryNote = await DeliveryNote.create(deliveryNoteData)
        res.status(201).json({
            message: "Albarán creado correctamente",
            deliveryNote
        })
    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_CREATING_DELIVERY_NOTE', 'ERR_CREATING_DELIVERY_NOTE'))
    }
}

export const getDeliveryNotes = async (req, res, next) => {

    const user = req.user

    try {
        const {filter, sortObj, skip, limitNum, pageNum} = buildDeliveryNoteQuery(req.query, user.company);

        const [data, totalItem] = await Promise.all([
            DeliveryNote.find(filter).sort(sortObj).skip(skip).limit(limitNum),
            DeliveryNote.countDocuments(filter)
        ]);

        const totalPages = Math.ceil(totalItem / limitNum);

        res.status(200).json({
            deliveryNotes: data,
            totalPages,
            totalItem,
            currentPage: pageNum
        });
    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_FETCHING_DELIVERY_NOTES', 'ERR_FETCHING_DELIVERY_NOTES'))
    }

}


export const getDeliveryNoteById = async (req, res, next) => {
    const {id} = req.params;
    const user = req.user

    try {
        const deliveryNote = await DeliveryNote.findOne({_id: id, company: user.company}).populate('project client user company');

        if (!deliveryNote) {
            return next(AppError.notFound('DELIVERY_NOTE_NOT_FOUND', 'DELIVERY_NOTE_NOT_FOUND'))
        }

        res.status(200).json(deliveryNote);
    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_FETCHING_DELIVERY_NOTE', 'ERR_FETCHING_DELIVERY_NOTE'))
    }
}

export const deleteDeliveryNote = async (req, res, next) => {
    const {id} = req.params;
    const user = req.user

    try {
        const deliveryNote = await DeliveryNote.findOne({_id: id, company: user.company});

        if (!deliveryNote) {
            return next(AppError.notFound('DELIVERY_NOTE_NOT_FOUND', 'DELIVERY_NOTE_NOT_FOUND'))
        }

        if (deliveryNote.signed) {
            return next(AppError.conflict('DELIVERY_NOTE_SIGNED', 'DELIVERY_NOTE_SIGNED'))
        }

        if (deliveryNote.user.toString() !== user._id.toString() && user.role !== 'owner') {
            return next(AppError.unauthorized('UNAUTHORIZED', 'UNAUTHORIZED'))
        }

        await deliveryNote.deleteOne();

        res.status(200).json({
            message: "Albarán eliminado correctamente"
        });
    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_DELETING_DELIVERY_NOTE', 'ERR_DELETING_DELIVERY_NOTE'))
    }
}
