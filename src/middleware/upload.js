import multer from 'multer'
import {extname, join} from 'node:path'

const __dirname = import.meta.dirname

const localStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        // La práctica exige guardar en la carpeta 'uploads/' en la raíz
        const uploadPath = join(__dirname, '../../uploads')
        cb(null, uploadPath)
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`
        const ext = extname(file.originalname).toLowerCase()
        cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`)
    }
})

// Definimos los MIME types permitidos para cada tipo de archivo
const allowedMimes = {
    image: [
        'image/jpeg',
        'image/png',
        'image/gif',
        'image/webp'
    ],
    document: [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
}

// Definimos los tamaños máximos permitidos para cada tipo de archivo (en bytes)
const maxSize = {
    image: 5 * 1024 * 1024,      // 5 MB
    document: 10 * 1024 * 1024,  // 10 MB
}

const memoryStorage = multer.memoryStorage();

// Filtro de tipos de archivo imagen
const fileFilter = (type) => (req, file, cb) => {

    if (allowedMimes[type].includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Tipo de archivo no permitido'), false);
    }
};

// Middleware de upload para fotos locales y en memoria, con límite de 5MB y solo 1 archivo
const localPhotoUploadMiddleware = multer({
    storage: localStorage,
    fileFilter: fileFilter('image'),
    limits: {
        fileSize: maxSize.image,  // 5MB
        files: 1                      // Límite máximo de 1 archivo
    }
});

// Middleware de upload para fotos en memoria, con límite de 5MB y solo 1 archivo
const memoryPhotoUploadMiddleware = multer({
    storage: memoryStorage,
    fileFilter: fileFilter('image'),
    limits: {
        fileSize: maxSize.image,  // 5MB
        files: 1                      // Límite máximo de 1 archivo
    }
});


// Middleware de upload para documentos en memoria, con límite de 10MB y solo 1 archivo
const memoryDocumentUploadMiddleware = multer({
    storage: memoryStorage,
    fileFilter: fileFilter('document'),
    limits: {
        fileSize: maxSize.document,  // 10MB
        files: 1                      // Límite máximo de 1 archivo
    }
});


export {memoryPhotoUploadMiddleware, memoryDocumentUploadMiddleware};
export default localPhotoUploadMiddleware;