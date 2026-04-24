import DeliveryNote from "../models/deliveryNote.model.js";
import Project from "../models/project.model.js";
import {AppError} from "../utils/AppError.js";
import {buildDeliveryNoteQuery} from "../utils/queryHelpers.js";
import cloudinaryService from "../services/cloudinary.service.js";
import {generatePDFStream} from "../services/pdf.service.js";

import {Readable} from 'node:stream';


export const createDeliveryNote = async (req, res, next) => {
    const {project, workDate, description, format, material, quantity, unit, hours, workers} = req.body
    const user = req.user

    try {
        const existingProject = await Project.findOne({_id: project, company: user.company})

        if (!existingProject) {
            return next(AppError.notFound('PROJECT_NOT_FOUND', 'PROJECT_NOT_FOUND'))
        }

        // El Client, User y Company se asignan automáticamente según el proyecto y el usuario que crea el albarán
        const client = existingProject.client
        const userData = user._id
        const companyData = user.company


        const deliveryNoteData = {
            project,
            workDate,
            description,
            format,
            client,
            user: userData,
            company: companyData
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


export const getDeliveryNotePDF = async (req, res, next) => {
    const {id} = req.params;
    const user = req.user

    try {
        const deliveryNote = await DeliveryNote.findOne({_id: id, company: user.company})
            .populate('project client company user')

        if (!deliveryNote) {
            return next(AppError.notFound('DELIVERY_NOTE_NOT_FOUND', 'DELIVERY_NOTE_NOT_FOUND'))
        }

        const isMyDeliveryNote = deliveryNote.user._id.toString() === user._id.toString();
        const isAdminDownloadingFromGuest = user.role === 'admin' && deliveryNote.user.role === 'guest';

        if (!isMyDeliveryNote && !isAdminDownloadingFromGuest) {
            return next(AppError.unauthorized('No tienes permisos para descargar este albarán', 'UNAUTHORIZED'));
        }

        // Si tenemos un campo de public_id es que existe el pdf y hay que descargarlo
        if (deliveryNote.signed && deliveryNote.pdfPublicId && deliveryNote.pdfUrl) {
            res.setHeader("Content-Type", "application/pdf");
            res.setHeader("Content-Disposition", "inline");

            try {
                const pdfStream = await fetch(deliveryNote.pdfUrl)

                if (!pdfStream.ok) {
                    console.error(`Error al obtener PDF externo, status: ${pdfStream.status}`);
                    return next(AppError.internal('ERR_DOWNLOADING_PDF', 'ERR_DOWNLOADING_PDF'));
                }
                Readable.fromWeb(pdfStream.body).pipe(res);

            } catch (error) {
                console.error("Error al descargar el PDF:", error);
                return next(AppError.internal('ERR_DOWNLOADING_PDF', 'ERR_DOWNLOADING_PDF'))
            }
        } else {
            // Si no existe el pdf, lo generamos y lo enviámos al cliente
            generatePDFStream(deliveryNote, res);
        }
    } catch (err) {
        console.log(err)
        next(AppError.internal('ERR_FETCHING_DELIVERY_NOTE_PDF', 'ERR_FETCHING_DELIVERY_NOTE_PDF'))
    }

}

export const signDeliveryNote = async (req, res, next) => {
    const {id} = req.params;
    const user = req.user
    const signatureImg = req.file;

    try {

        const deliveryNote = await DeliveryNote.findOne({
            _id: id,
            company: user.company
        }).populate('user', 'role');

        if (!deliveryNote) {
            return next(AppError.notFound('Albarán no encontrado', 'DELIVERY_NOTE_NOT_FOUND'));
        }

        if (deliveryNote.signed) {
            return next(AppError.conflict('El albarán ya está firmado', 'DELIVERY_NOTE_SIGNED'));
        }

        const isMyDeliveryNote = deliveryNote.user._id.toString() === user._id.toString();
        const isAdminDownloadingFromGuest = user.role === 'admin' && deliveryNote.user.role === 'guest';

        if (!isMyDeliveryNote && !isAdminDownloadingFromGuest) {
            return next(AppError.unauthorized('No tienes permisos para firmar este albarán', 'UNAUTHORIZED'));
        }

        const { uploadStream, uploadPromise } = cloudinaryService.getUploadStream({ folder: 'albaranes' });

        generatePDFStream(deliveryNote, uploadStream , signatureImg.buffer);

        const imageUploadPromise = cloudinaryService.uploadImage(signatureImg.buffer, { folder: 'signatures' });

        const [cloudinaryPDFResult, cloudinaryImageResult] = await Promise.all([
            uploadPromise,
            imageUploadPromise
        ]);

        deliveryNote.pdfUrl = cloudinaryPDFResult.secure_url
        deliveryNote.pdfPublicId = cloudinaryPDFResult.public_id

        deliveryNote.signatureUrl = cloudinaryImageResult.secure_url;
        deliveryNote.signaturePublicId = cloudinaryImageResult.public_id;
        deliveryNote.signed = true;
        deliveryNote.signedAt = new Date();

        await deliveryNote.save();

        res.status(200).json({
            message: "Albarán firmado correctamente",
            deliveryNote
        });
    } catch (err) {

        // TODO: Si el error ocurre después de subir la imagen o el pdf a Cloudinary, habría que eliminar esos recursos para no dejar archivos huérfanos
        console.log(err)
        next(AppError.internal('ERR_SIGNING_DELIVERY_NOTE', 'ERR_SIGNING_DELIVERY_NOTE'))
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

        if (deliveryNote.user.toString() !== user._id.toString() && user.role !== 'admin') {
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
