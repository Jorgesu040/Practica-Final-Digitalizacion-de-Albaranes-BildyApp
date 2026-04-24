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

/**
 * @openapi
 * /api/user/register:
 *   post:
 *     summary: Registrar un nuevo usuario o restaurar uno eliminado
 *     description: Valida el email (normalizado a minúsculas) y la contraseña cifrándola. Genera un código de 6 dígitos con un máximo de 3 intentos para validación. Por defecto asigna el rol 'admin'. Si el usuario existía pero estaba eliminado lógicamente (soft-delete), restaura la cuenta devolviendo un token sin necesidad de hacer onboarding de nuevo.
 *     tags: [Users]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Register'
 *     responses:
 *       201:
 *         description: Usuario registrado con éxito.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 token:
 *                   type: string
 *                 refreshToken:
 *                   type: string
 *                 user:
 *                   type: object
 *                   description: Datos completos del usuario (modelo User)
 *                 verificationCode:
 *                   type: string
 *                   description: Solo disponible si el entorno es 'development'
 *       200:
 *         description: Cuenta restaurada correctamente tras borrado lógico.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 notice:
 *                   type: string
 *                 restored:
 *                   type: boolean
 *                 token:
 *                   type: string
 *                 refreshToken:
 *                   type: string
 *                 user:
 *                   type: object
 *                   description: Datos completos del usuario (modelo User)
 *                 verificationCode:
 *                   type: string
 *                   description: Solo disponible si el entorno es 'development'
 *       409:
 *         description: El email ya está registrado y activo en el sistema.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno del servidor al registrar.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/register', validate(registerSchema), registerUser)

/**
 * @openapi
 * /api/user/validation:
 *   put:
 *     summary: Validar el email tras el registro
 *     description: Requiere un JWT en la cabecera. Recibe el código de 6 dígitos generado en el registro. Si coincide, actualiza el estado del usuario a 'verified'. Si falla, decrementa el contador de intentos. Si se agotan los 3 intentos, genera un nuevo código de verificación.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/EmailValidation'
 *     responses:
 *       200:
 *         description: Email validado correctamente.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Email validado correctamente
 *       401:
 *         description: Código de verificación incorrecto.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Usuario no encontrado en la base de datos.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       429:
 *         description: Demasiados intentos fallidos. Se ha generado un nuevo código de verificación.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno del servidor.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put('/validation', validate(emailValidationSchema), authMiddleware, validateEmail)

/**
 * @openapi
 * /api/user/login:
 *   post:
 *     summary: Iniciar sesión
 *     description: Valida el email y la contraseña. Si las credenciales son válidas, autentica al usuario y crea una sesión.
 *     tags: [Users]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Login'
 *     responses:
 *       200:
 *         description: Login exitoso.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 token:
 *                   type: string
 *                 refreshToken:
 *                   type: string
 *                 user:
 *                   type: object
 *                   description: Datos completos del usuario (modelo User)
 *       401:
 *         description: Credenciales inválidas.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno del servidor.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/login', validate(loginSchema), loginUser)

/**
 * @openapi
 * /api/user/register:
 *   put:
 *     summary: Onboarding personal del usuario
 *     description: Requiere token JWT y que el usuario tenga status 'verified'. Valida y actualiza los datos personales (nombre, apellidos, NIF) y de dirección (address) del usuario autenticado.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/OnboardingUser'
 *     responses:
 *       200:
 *         description: Perfil actualizado correctamente.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               description: Datos completos del usuario (modelo User)
 *       403:
 *         description: Acceso denegado. El usuario no está verificado.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Usuario no encontrado.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno del servidor.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put('/register', validate(onboardingUserSchema), authMiddleware, checkVerified, userOnboarding)

/**
 * @openapi
 * /api/user/company:
 *   patch:
 *     summary: Onboarding de empresa
 *     description: Requiere token JWT y usuario verificado. Recibe los datos de la empresa (nombre, CIF, dirección) o valida si el usuario es autónomo (`isFreelance`). Si es autónomo, auto-asigna su nombre y NIF personal. Si la empresa no existe, la crea y asigna al usuario como 'admin'.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CompanyData'
 *     responses:
 *       200:
 *         description: Compañía creada y vinculada al usuario exitosamente.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 user:
 *                   type: object
 *                   description: Datos completos del usuario (modelo User)
 *       400:
 *         description: El perfil personal está incompleto (faltan datos personales para poder operar como autónomo).
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       409:
 *         description: Ya existe una empresa registrada con ese CIF/NIF en el sistema.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno del servidor.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.patch('/company', validate(companyDataSchema), authMiddleware, checkVerified, companyOnboarding)

/**
 * @openapi
 * /api/user/logo:
 *   patch:
 *     summary: Subir logo de la empresa
 *     description: Requiere token JWT y usuario verificado. Utiliza multer para la subida local de un archivo de imagen (máximo 5MB). El archivo se almacena en la ruta `uploads/` y se guarda la referencia en el campo `logo` de la compañía del usuario.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               logo:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Logo actualizado correctamente.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 company:
 *                   type: object
 *                   description: Datos completos de la compañía (modelo Company)
 *       400:
 *         description: No se ha subido ningún archivo o el formato no es válido.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: El usuario autenticado no tiene una compañía asignada aún.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno procesando la subida.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.patch('/logo', authMiddleware, checkVerified, localPhotoUploadMiddleware.single('logo'), validateFile(imageFileSchema), uploadCompanyLogo)

/**
 * @openapi
 * /api/user/:
 *   get:
 *     summary: Obtener datos del usuario autenticado
 *     description: Requiere validación de JWT y status 'verified'. Devuelve la información completa del usuario actual y adjunta también el objeto `Company` poblado, así como campos virtuales (ej. fullName).
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Datos recuperados.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 user:
 *                   type: object
 *                   description: Datos completos del usuario (modelo User)
 *       500:
 *         description: Error interno del servidor.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/', authMiddleware, checkVerified, getUserData)

/**
 * @openapi
 * /api/user/refresh:
 *   post:
 *     summary: Refrescar el token de acceso
 *     description: Recibe el refresh token y verifica su validez. Si es correcto, devuelve un nuevo token de acceso JWT.
 *     tags: [Users]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RefreshToken'
 *     responses:
 *       200:
 *         description: Nuevo access token generado.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 token:
 *                   type: string
 *       401:
 *         description: El refresh token enviado es inválido o ya ha expirado.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno del servidor.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/refresh', validate(refreshTokenSchema), refreshAccessToken)

/**
 * @openapi
 * /api/user/logout:
 *   post:
 *     summary: Cerrar sesión global
 *     description: Requiere token JWT validado. Invalida todas las sesiones activas del usuario autenticado eliminando sus refresh tokens de la base de datos.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Logout global realizado exitosamente.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Logout global exitoso
 *       500:
 *         description: Error interno del servidor.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/logout', validate(logoutSchema), authMiddleware, logoutUser)

/**
 * @openapi
 * /api/user/:
 *   delete:
 *     summary: Eliminar cuenta de usuario
 *     description: Requiere token JWT. Elimina al usuario actual; usando el query param `soft=true` se realiza un borrado lógico, de lo contrario un borrado duro físico.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: soft
 *         schema:
 *           type: boolean
 *         description: Si es true, se realiza un borrado lógico en la BD.
 *     responses:
 *       200:
 *         description: Usuario eliminado correctamente.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: User soft deleted successfully
 *                 soft:
 *                   type: boolean
 *       404:
 *         description: Usuario no encontrado para eliminar.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno del servidor.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.delete('/', validate(deleteUserSchema), authMiddleware, deleteUser)

/**
 * @openapi
 * /api/user/password:
 *   put:
 *     summary: Cambiar contraseña
 *     description: Requiere token JWT. Valida que la nueva contraseña cumpla los requisitos y sea distinta de la actual.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/NewPassword'
 *     responses:
 *       200:
 *         description: Contraseña cambiada de forma exitosa.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Password changed successfully
 *       401:
 *         description: La contraseña actual introducida no es válida.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Usuario no encontrado.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno procesando el cambio.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put('/password', validate(newPasswordSchema), authMiddleware, changePassword)

/**
 * @openapi
 * /api/user/invite:
 *   post:
 *     summary: Invitar a compañeros a la empresa
 *     description: Requiere token JWT y rol 'admin'. Crea un nuevo usuario y le asigna el mismo 'company' ObjectId del administrador.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/InviteUser'
 *     responses:
 *       201:
 *         description: Invitación completada.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Compañero/a invitado con éxito
 *                 user:
 *                   type: object
 *                   description: Datos completos del usuario (modelo User)
 *                 verificationCode:
 *                   type: string
 *                   description: Solo disponible en entorno de desarrollo.
 *       403:
 *         description: Operación denegada. Se requiere rol de 'admin'.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       409:
 *         description: El correo electrónico ya está registrado.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Error interno del servidor.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/invite', validate(inviteSchema), authMiddleware, checkVerified, checkRole(['admin']), inviteUser)


export default router;
