// src/services/socket.service.js
import { getIo } from '../config/socket.js';

export const notifyNewClient = (companyId, client) => {
    try {
        const io = getIo();
        io.to(companyId.toString()).emit('client:new', {
            message: 'Nuevo cliente creado',
            client
        });
    } catch (error) {
        console.error('Error al emitir evento client:new:', error.message);
    }
};

export const notifyNewProject = (companyId, project) => {
    try {
        const io = getIo();
        io.to(companyId.toString()).emit('project:new', {
            message: 'Nuevo proyecto creado',
            project
        });
    } catch (error) {
        console.error('Error al emitir evento project:new:', error.message);
    }
};

export const notifyNewDeliveryNote = (companyId, deliveryNote) => {
    try {
        const io = getIo();
        io.to(companyId.toString()).emit('deliverynote:new', {
            message: 'Nuevo albarán creado',
            deliveryNote
        });
    } catch (error) {
        console.error('Error al emitir evento deliverynote:new:', error.message);
    }
};

export const notifySignedDeliveryNote = (companyId, deliveryNote) => {
    try {
        const io = getIo();
        io.to(companyId.toString()).emit('deliverynote:signed', {
            message: 'Albarán firmado',
            deliveryNote
        });
    } catch (error) {
        console.error('Error al emitir evento deliverynote:signed:', error.message);
    }
};
