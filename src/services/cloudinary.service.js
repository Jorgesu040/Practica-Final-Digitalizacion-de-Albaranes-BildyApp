import cloudinary from '../config/cloudinary.js';
import { Readable } from 'node:stream';

class CloudinaryService {

    /**
     * Subir archivo desde buffer (de Multer memoryStorage)
     */
    async uploadBuffer(buffer, options = {}) {
        return new Promise((resolve, reject) => {
            const uploadStream = cloudinary.uploader.upload_stream(
                {
                    folder: options.folder || 'uploads',
                    resource_type: options.resource_type || 'auto',
                    transformation: options.transformation,
                    ...options,
                },
                (error, result) => {
                    if (error) {
                        reject(error);
                    } else {
                        resolve(result)
                    }
                }
            );

            // Convertir buffer a stream y enviarlo
            const readableStream = Readable.from(buffer);
            readableStream.pipe(uploadStream);
        });
    }


    /**
     * Crea un stream de escritura nativo directo hacia los servidores de Cloudinary.
     *
     * @param {Object} [options={}] - Opciones de configuración de Cloudinary.
     * @returns {{ uploadStream: NodeJS.WritableStream, uploadPromise: Promise<Object> }} Un objeto que contiene:
     * - `uploadStream`: El stream donde volcar los datos (usando `.pipe()`).
     * - `uploadPromise`: Promesa que se resuelve con el resultado de Cloudinary (URL, public_id) una vez que el stream recibe el evento `.end()` y se completa/rechaza la subida.
     */
     getUploadStream(options = {}) {
        let resolveUpload, rejectUpload;

        const uploadPromise = new Promise((resolve, reject) => {
            resolveUpload = resolve
            rejectUpload = reject
        })

        const uploadStream = cloudinary.uploader.upload_stream(
                {
                    folder: options.folder || 'uploads',
                    resource_type: options.resource_type || 'auto',
                    ...options,
                },
                (error, result) => {
                    if (error) {
                        rejectUpload(error);
                    } else {
                        resolveUpload(result)
                    }
                }
            );

        return { uploadStream, uploadPromise };
    }

    /**
     * Subir imagen con transformaciones automáticas
     */
    async uploadImage(buffer, options = {}) {
        return this.uploadBuffer(buffer, {
            folder: 'images',
            resource_type: 'image',
            transformation: [
                { quality: 'auto:good' },
                { fetch_format: 'auto' }
            ],
            ...options
        });
    }

    /**
     * Subir PDF u otro documento
     * - Para subida de pdfs he usado este recurso:
     * https://cloudinary.com/blog/uploading_managing_and_delivering_pdfs#delivering_pdf_files
     */
    async uploadDocument(buffer, options = {}) {
        return this.uploadBuffer(buffer, {
            folder: 'documents',
            resource_type: 'image',
            ...options
        });
    }
    /**
     * Eliminar archivo por public_id
     */
    async delete(public_id, resource_type = 'image') {
        return cloudinary.uploader.destroy(public_id, {
            resource_type
        });
    }

    /**
     * Obtener URL optimizada
     */
    getOptimizedUrl(public_id, options = {}) {
        return cloudinary.url(public_id, {
            fetch_format: 'auto',
            quality: 'auto',
            ...options
        });
    }

    /**
     * Generar URL con transformaciones
     */
    getTransformedUrl(public_id, transformations) {
        return cloudinary.url(public_id, {
            transformation: transformations
        });
    }


}

export default new CloudinaryService();