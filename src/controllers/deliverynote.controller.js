import DeliveryNote from "../models/deliveryNote.model.js";
import Project from "../models/project.model.js";
import {AppError} from "../utils/AppError.js";
import {buildDeliveryNoteQuery} from "../utils/queryHelpers.js";
import cloudinaryService from "../services/cloudinary.service.js";
import {generatePDFStream} from "../services/pdf.service.js";
import imageService from "../services/image.service.js";

import {Readable} from 'node:stream';
import { notifyNewDeliveryNote, notifySignedDeliveryNote } from "../services/socket.service.js";


export const createDeliveryNote = async (req, res) => {
    const {project, workDate, description, format, material, quantity, unit, hours, workers} = req.body
    const user = req.user

    const existingProject = await Project.findOne({_id: project, company: user.company})

    if (!existingProject) {
        throw AppError.notFound('PROJECT_NOT_FOUND', 'PROJECT_NOT_FOUND')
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

    // Emitir evento Socket.IO abstraído
    notifyNewDeliveryNote(companyData, deliveryNote);

    res.status(201).json({
        message: "Albarán creado correctamente",
        deliveryNote
    })
}

export const getDeliveryNotes = async (req, res) => {

    const user = req.user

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

}


export const getDeliveryNoteById = async (req, res) => {
    const {id} = req.params;
    const user = req.user

    const deliveryNote = await DeliveryNote.findOne({_id: id, company: user.company}).populate('project client user company');

    if (!deliveryNote) {
        throw AppError.notFound('DELIVERY_NOTE_NOT_FOUND', 'DELIVERY_NOTE_NOT_FOUND')
    }

    res.status(200).json(deliveryNote);
}


export const getDeliveryNotePDF = async (req, res) => {
    const {id} = req.params;
    const user = req.user

    const deliveryNote = await DeliveryNote.findOne({_id: id, company: user.company})
        .populate('project client company user')

    if (!deliveryNote) {
        throw AppError.notFound('DELIVERY_NOTE_NOT_FOUND', 'DELIVERY_NOTE_NOT_FOUND')
    }

    const isMyDeliveryNote = deliveryNote.user._id.toString() === user._id.toString();
    const isAdminDownloadingFromGuest = user.role === 'admin' && deliveryNote.user.role === 'guest';

    if (!isMyDeliveryNote && !isAdminDownloadingFromGuest) {
        throw AppError.unauthorized('No tienes permisos para descargar este albarán', 'UNAUTHORIZED');
    }

    // Si tenemos un campo de public_id es que existe el pdf y hay que descargarlo
    if (deliveryNote.signed && deliveryNote.pdfPublicId && deliveryNote.pdfUrl) {
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", "inline");

        const pdfStream = await fetch(deliveryNote.pdfUrl)

        if (!pdfStream.ok) {
            console.error(`Error al obtener PDF externo, status: ${pdfStream.status}`);
            throw AppError.internal('ERR_DOWNLOADING_PDF', 'ERR_DOWNLOADING_PDF');
        }
        Readable.fromWeb(pdfStream.body).pipe(res);
    } else {
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", "inline");
        // Si no existe el pdf, lo generamos y lo enviámos al cliente
        generatePDFStream(deliveryNote, res);
    }

}

export const signDeliveryNote = async (req, res) => {
    const {id} = req.params;
    const user = req.user
    const signatureImg = req.file;

    let cloudinaryPDFResult, cloudinaryImageResult;

    try {

        const deliveryNote = await DeliveryNote.findOne({
            _id: id,
            company: user.company
        }).populate('user', 'role');

        if (!deliveryNote) {
            throw AppError.notFound('Albarán no encontrado', 'DELIVERY_NOTE_NOT_FOUND');
        }

        if (deliveryNote.signed) {
            throw AppError.conflict('El albarán ya está firmado', 'DELIVERY_NOTE_SIGNED');
        }

        const isMyDeliveryNote = deliveryNote.user._id.toString() === user._id.toString();
        const isAdminDownloadingFromGuest = user.role === 'admin' && deliveryNote.user.role === 'guest';

        if (!isMyDeliveryNote && !isAdminDownloadingFromGuest) {
            throw AppError.unauthorized('No tienes permisos para firmar este albarán', 'UNAUTHORIZED');
        }

        const { webpBuffer, pngBuffer } = await imageService.processSignature(signatureImg.buffer);

        // Poblamos todos los datos necesarios para que el PDF no salga vacío (user, company, client, project)
        await deliveryNote.populate('user company client project');

        // Actualizamos estado para la generación del PDF
        deliveryNote.signed = true;
        deliveryNote.signedAt = new Date();

        const { uploadStream, uploadPromise } = cloudinaryService.getUploadStream({ folder: 'albaranes' });

        generatePDFStream(deliveryNote, uploadStream , pngBuffer);

        const imageUploadPromise = cloudinaryService.uploadImage(webpBuffer, { folder: 'signatures' });

        [cloudinaryPDFResult, cloudinaryImageResult] = await Promise.all([
            uploadPromise,
            imageUploadPromise
        ]);

        deliveryNote.pdfUrl = cloudinaryPDFResult.secure_url
        deliveryNote.pdfPublicId = cloudinaryPDFResult.public_id

        deliveryNote.signatureUrl = cloudinaryImageResult.secure_url;
        deliveryNote.signaturePublicId = cloudinaryImageResult.public_id;

        await deliveryNote.save();

        // Emitir evento Socket.IO abstraído
        notifySignedDeliveryNote(user.company, deliveryNote);

        res.status(200).json({
            message: "Albarán firmado correctamente",
            deliveryNote
        });
    } catch (err) {
        if (cloudinaryPDFResult || cloudinaryImageResult) {
            if (cloudinaryPDFResult) await cloudinaryService.delete(cloudinaryPDFResult.public_id, 'image');
            if (cloudinaryImageResult) await cloudinaryService.delete(cloudinaryImageResult.public_id, 'image');
        }

        if (err.isOperational) {
            throw err;
        }
        console.error('Error in signDeliveryNote:', err);
        throw AppError.internal('ERR_SIGNING_DELIVERY_NOTE', 'ERR_SIGNING_DELIVERY_NOTE');
    }
}


export const deleteDeliveryNote = async (req, res) => {
    const {id} = req.params;
    const user = req.user

    const deliveryNote = await DeliveryNote.findOne({_id: id, company: user.company});

    if (!deliveryNote) {
        throw AppError.notFound('DELIVERY_NOTE_NOT_FOUND', 'DELIVERY_NOTE_NOT_FOUND')
    }

    if (deliveryNote.signed) {
        throw AppError.conflict('DELIVERY_NOTE_SIGNED', 'DELIVERY_NOTE_SIGNED')
    }

    if (deliveryNote.user.toString() !== user._id.toString() && user.role !== 'admin') {
        throw AppError.unauthorized('UNAUTHORIZED', 'UNAUTHORIZED')
    }

    await deliveryNote.deleteOne();

    res.status(200).json({
            message: "Albarán eliminado correctamente"
    });
}
