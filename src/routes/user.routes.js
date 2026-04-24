import { Router } from 'express';
import { validate, validateFile } from '../middleware/validate.js';
import authMiddleware from '../middleware/auth.middleware.js';
import localPhotoUploadMiddleware from '../middleware/upload.js';
import {
    registerSchema,
    emailValidationSchema,
    loginSchema,
    onboardingUserSchema,
    companyDataSchema,
    imageFileSchema,
    newPasswordSchema,
    inviteSchema,
    refreshTokenSchema,
    logoutSchema,
    deleteUserSchema,
} from '../validators/user.validator.js';

import {
    registerUser,
    validateEmail,
    loginUser,
    userOnboarding,
    companyOnboarding,
    uploadCompanyLogo,
    getUserData,
    refreshAccessToken,
    logoutUser,
    deleteUser,
    changePassword,
    inviteUser,
} from '../controllers/user.controller.js';
import checkRole from '../middleware/role.middleware.js';
import checkVerified from '../middleware/verified.middleware.js';

const router = Router();

/** Recibe solo email y passwd **/
/*
* - Valida el email, normalizado a minusculas
* - La contraseña requiere de 8 caracteres
* - Verifica existencia de email y devuelve 409
* - Contraseña se cifra 
* - Genera un codigo de 6 digitos random e inserta un numero de intentos (3)
* - Por defecto se crea con role 'admin' es decir el este dato no ha de estar en el body aún
*
* **Respuesta**:
* - Devuelve email, status y role
* - Devuelve access token de 15 mins y un refresh token de 7 días 
*/
router.post('/register', validate(registerSchema), registerUser)


/** Recibe JWT y codigo **/
/* 
* - Esta ruta representa lo que en si seria el validar el email tras un registro
* - Requiere el JWT en la cabecera 
* - Recibe nuestro codigo de 6 digitos que creamos en '/register' (y valida (zod) que son 6 digitos)
* - Si: JWT existe y el codigo coincide con el generado -> status <= 'verified';
*   - Se devuelve un ACK (un 200)
* - Si no: error 4XX (cual?) y se decrementa contador de intentos
*   - Si se agotan los intentos error 429 Too Many Requests.
*/
router.put('/validation', validate(emailValidationSchema), authMiddleware, validateEmail)


/** Recibe email y contraseña**/
/*
* Validar con ZOD passwd y email (ver ruta '/register')
* Si las credenciales son validas, devuelve access token y refresh token 
* Si no son correctas -> 401 Unauthorized
*/
router.post('/login', validate(loginSchema), loginUser)

/** Recibe el resto de datos de 'User' **/
/*
* - Requiere token JWT 
* - Requiere usuario con status 'verified'
* - Valida con ZOD los datos recibidos (nombre, apellidos, NIF)
* - Actualiza datos personales y address
*/
router.put('/register', validate(onboardingUserSchema), authMiddleware, checkVerified, userOnboarding)

/** Recibe los datos del esquema 'Company' (menos el logo) **/
/*
* - Requiere token JWT
* - Requiere usuario con status 'verified'
* - Valida con ZOD name, cif, address (esquema), e isFreelance 
* - Si existe una empresa con ese CIF/NIF -> 409, tienes que estar invitado (prevenir a cualquiera que una a cualquier empresa)
* - Si no existe -> crea una nueva Company y asigna al usuario como owner/admin
*/
router.patch('/company', validate(companyDataSchema), authMiddleware, checkVerified, companyOnboarding)


/** Recibe una imagen que sera un logo **/
/*
* - Requiere token JWT
* - Requiere usuario con status 'verified'
* - Usa multer para la subida de archivos
* - Tiene tamaño maximo en disco de 5MB
* - Ruta de subida: uploads/, almacena el logo en campo 'logo' de 'Company'
*/
router.patch('/logo', authMiddleware, checkVerified, localPhotoUploadMiddleware.single('logo'), validateFile(imageFileSchema), uploadCompanyLogo)


/*
* - Requiere JWT (validacion), devuelve datos de usuario autenticado
* - Requiere usuario con status 'verified'
* - Devuelve tambien el Objeto 'Company'
* - Devuelve el campo fullName
*/
router.get('/', authMiddleware, checkVerified, getUserData)

/**Ruta de refresco**/
/* 
* - Recibe refresh token y si es valido y no ha expirado devuelve otro access token
* - He decidido no rotar el refresh token por simplicidad, pero se podria implementar una rotacion de refresh tokens para mayor seguridad.
* - Si es invalido o expirado, 401 Unauthorized
*/
router.post('/refresh', validate(refreshTokenSchema), refreshAccessToken)

/** Logout **/
/* 
* - Requiere token JWT
* - Se valida body con logoutSchema (refreshToken requerido por contrato)
* - Cierra sesion global invalidando todos los refresh tokens del usuario autenticado
*/
router.post('/logout', validate(logoutSchema), authMiddleware, logoutUser)

/** Eliminar usuario **/
/* 
* - Requiere token JWT
* - Disponible para usuarios pending y verified
* - Soft delete con ?soft=true
*/
router.delete('/', validate(deleteUserSchema), authMiddleware, deleteUser)

/** Cambiar contraseña **/
/*
* - Requiere token JWT
* - Disponible para usuarios pending y verified
* - Recibe en el cuerpo la nueva y la actual contraseña
* - Valida que la nueva contraseña es distinta, cumple con los requisitos de seguridad y que la actual contraseña es correcta
* - Si todo es correcto, actualiza la contraseña cifrada en la base de datos
* - Invalida todos los refresh tokens del usuario
*/
router.put('/password', validate(newPasswordSchema), authMiddleware, changePassword)

/** Invitar compañeros **/
/*
* - Requiere token JWT, status verified y ser admin de 'Company'
* - Se crea un nuevo usuario con los datos proporcionados y se le asigna el mismo `company` (ObjectId) del usuario que invita, con role `guest`.
* - Se emite un **evento** `user:invited` mediante EventEmitter
* - El proceso de onboarding para los usuarios invitados se salta, por lo que el invitador proporciona los datos necesarios para crear la cuenta.
* - El usuario invitado queda 'pending' hasta validar su email en '/validation'
*/

router.post('/invite', validate(inviteSchema), authMiddleware, checkVerified, checkRole(['admin']), inviteUser)


export default router;