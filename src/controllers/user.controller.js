import User from "../models/user.model.js"
import Company from "../models/company.model.js"
import RefreshToken from "../models/refreshToken.model.js"

import {
    generateAccessToken,
    generateRefreshToken,
    getRefreshTokenExpiry
} from "../utils/handleJwt.js"
import {
    deleteUserByMode,
    generateVerificationCode,
    restoreDeletedUserAndIssueSession
} from "../utils/userAccountUtils.js"

import { compare, encrypt } from "../utils/handlePassword.js"
import { AppError } from "../utils/AppError.js"
import notificationEmitter from "../services/notification.service.js"
import mailService from "../services/mail.service.js"
import cloudinaryService from "../services/cloudinary.service.js";
import imageService from "../services/image.service.js";


// POST /api/user/register
export const registerUser = async (req, res) => {

    const { email, password } = req.body
    const isDevelopment = process.env.NODE_ENV === 'development'

    const existingUser = await User.findOne({ email: email }).setOptions({ withDeleted: true })

    if (existingUser && !existingUser.deleted) {
        throw AppError.conflict('EMAIL_ALREADY_EXISTS', 'EMAIL_ALREADY_EXISTS')
    }

    // Si el usuario existía eliminado lógicamente, lo restauramos en lugar de crear duplicado
    if (existingUser?.deleted) {
        const {
            accessToken,
            refreshToken,
            restoredUser
        } = await restoreDeletedUserAndIssueSession({
            existingUser,
            plainPassword: password,
            ipAddress: req.ip
        })

        const restoredVerificationCode = restoredUser.verificationCode
        restoredUser.set('verificationCode', undefined, { strict: false })

        notificationEmitter.emit('user:registered', {
            id: restoredUser._id,
            email: restoredUser.email
        })

        const restoredResponse = {
            message: 'Cuenta restaurada correctamente',
            notice: 'Tu cuenta estaba eliminada lógicamente y ha sido restaurada. No hace falta hacer Onboarding si ya lo has hecho, pero si verificar el email con el código de verificación',
            restored: true,
            token: accessToken,
            refreshToken,
            user: {
                email: restoredUser.email,
                status: restoredUser.status,
                role: restoredUser.role
            }
        }

        if (isDevelopment) {
            restoredResponse.verificationCode = restoredVerificationCode
        }

        return res.status(200).json(restoredResponse)
    }

    const encryptedPassword = await encrypt(password)

    const verificationCode = generateVerificationCode()

    const body = {
        ...req.body,
        password: encryptedPassword,
        verificationCode,
        verificationAttempts: 3
    }
    const dataUser = await User.create(body)

    const accessToken = generateAccessToken(dataUser)
    const refreshToken = generateRefreshToken(dataUser)

    // Guardamos el Refresh Token en la base de datos
    await RefreshToken.create({
        userRef: dataUser._id,
        token: refreshToken,
        expiresAt: getRefreshTokenExpiry(),
        createdByIp: req.ip
    })

    dataUser.set('password', undefined, { strict: false })
    dataUser.set('verificationCode', undefined, { strict: false })

    const responseData = {
        token: accessToken,
        refreshToken: refreshToken,
        user: {
            email: dataUser.email,
            status: dataUser.status,
            role: dataUser.role
        }
    }

    if (isDevelopment) {
        responseData.verificationCode = verificationCode
    }

    // Enviar email de bienvenida con código de verificación
    try {
        await mailService.sendEmail(
            dataUser.email,
            'Bienvenido a BildyApp - Verifica tu cuenta',
            `Tu código de verificación es: ${verificationCode}. Úsalo para activar tu cuenta.`
        );
    } catch (error) {
        throw AppError.email('No se pudo enviar el correo de verificación. Por favor, contacta con soporte.', 'REGISTRATION_EMAIL_FAILED');
    }

    notificationEmitter.emit('user:registered', {
        id: dataUser._id,
        email: dataUser.email
    })

    res.status(201).json(responseData)
}


// Esta ruta ya devuelve un token de 
// POST /api/user/validation
export const validateEmail = async (req, res) => {

    const { code } = req.body;
    const authenticatedUser = req.user;
    const retrievedUser = await User.findById(authenticatedUser._id).select('+verificationCode +verificationAttempts email')

    if (!retrievedUser) {
        throw AppError.notFound('USER_NOT_FOUND', 'USER_NOT_FOUND')
    }

    if (retrievedUser.verificationAttempts <= 0) {
        // Si intentos es igual a 0, crear un nuevo código de verificación
        const newVerificationCode = generateVerificationCode();
        await User.findByIdAndUpdate(authenticatedUser._id, {
            verificationCode: newVerificationCode,
            verificationAttempts: 3
        })
        throw AppError.tooManyRequests('Demasiados intentos fallidos. Se ha generado un nuevo código de verificación.', 'TOO_MANY_ATTEMPTS')
    }

    if (String(retrievedUser.verificationCode) !== String(code)) {
        await User.findByIdAndUpdate(authenticatedUser._id, { $inc: { verificationAttempts: -1 } })
        throw AppError.unauthorized('Código de verificación incorrecto', 'INVALID_VERIFICATION_CODE')
    }

    // A partir de aquí el usuario ha introducido un valor correcto
    await User.findByIdAndUpdate(authenticatedUser._id, { status: 'verified' })

    notificationEmitter.emit('user:verified', {
        id: retrievedUser._id,
        email: retrievedUser.email
    })

    return res.status(200).json({ message: 'Email validado correctamente' })
}


// POST /api/user/login
export const loginUser = async (req, res) => {

    const { email, password } = req.body

    const user = await User.findOne({ email: email }).select('+password')

    // Para evitar enumerar emails registrados, el mensaje de error es el mismo tanto si no existe el email como si la contraseña es incorrecta
    if (!user) {
        throw AppError.unauthorized('INVALID_CREDENTIALS', 'INVALID_CREDENTIALS')
    }

    const check = await compare(password, user.password)

    if (!check) {
        throw AppError.unauthorized('INVALID_CREDENTIALS', 'INVALID_CREDENTIALS')
    }

    const accessToken = generateAccessToken(user)
    const refreshToken = generateRefreshToken(user)

    await RefreshToken.create({
        userRef: user._id,
        token: refreshToken,
        expiresAt: getRefreshTokenExpiry(),
        createdByIp: req.ip
    })

    user.set('password', undefined, { strict: false })

    // Enviar notificación de inicio de sesión por correo (No bloqueante)
    try {
        await mailService.sendEmail(
            user.email,
            'Nuevo inicio de sesión en BildyApp',
            `Hola, has iniciado sesión en BildyApp desde la IP: ${req.ip}. Si no has sido tú, cambia tu contraseña inmediatamente.`
        );
    } catch (error) {
        console.error('Non-blocking email error (Login):', error.message);
    }

    const responseData = {
        token: accessToken,
        refreshToken: refreshToken,
        user: {
            email: user.email,
            status: user.status,
            role: user.role,
            company: user.company ?? null
        }
    }

    res.status(200).json(responseData)
}


// PUT /api/user/register

export const userOnboarding = async (req, res) => {

    const { name, lastName, nif, address } = req.body
    const authenticatedUser = req.user;

    const user = await User.findById(authenticatedUser._id)

    if (!user) {
        throw AppError.notFound('USER_NOT_FOUND', 'USER_NOT_FOUND')
    }

    user.set({ name, lastName, nif, address })

    await user.save()

    res.status(200).json(user)
}


// PUT /api/user/register
export const companyOnboarding = async (req, res) => {
    const {
        isFreelance,
        cif,
        name,
        address
    } = req.body

    const user = req.user;

    const retrievedUser = await User.findById(user._id)

    if (!retrievedUser) {
        throw AppError.notFound('USER_NOT_FOUND', 'USER_NOT_FOUND')
    }

    if (isFreelance) {
        const hasAddress = Boolean(
            retrievedUser.address?.street &&
            retrievedUser.address?.number &&
            retrievedUser.address?.postal &&
            retrievedUser.address?.city &&
            retrievedUser.address?.province
        )

        if (!retrievedUser.nif || !retrievedUser.name || !retrievedUser.lastName || !hasAddress) {
            throw AppError.badRequest(
                'Para crear empresa como autónomo debes completar nombre, apellidos, NIF y dirección en el onboarding personal',
                'COMPLETE_USER_PROFILE_REQUIRED'
            )
        }
    }

    // Garantizamos consistencia de datos: los autónomos usan su NIF y datos personales obligatoriamente
    const companyPayload = isFreelance
        ? {
            cif: retrievedUser.nif,
            name: retrievedUser.fullName,
            address: retrievedUser.address,
            isFreelance: true
        }
        : {
            cif: cif,
            name: name,
            address: address,
            isFreelance: false
        }

    const existingCompany = await Company.findOne({ cif: companyPayload.cif })

    if (existingCompany) {
        const companyIdentifier = isFreelance ? 'NIF' : 'CIF'
        throw AppError.conflict(
            `Ya existe una empresa con ese ${companyIdentifier}. Pide al administrador que te invite a la compañía existente`,
            'COMPANY_IDENTIFIER_ALREADY_EXISTS'
        )
    }

    const company = await Company.create({
        ...companyPayload,
        owner: retrievedUser._id
    })

    retrievedUser.set({
        company: company._id,
        role: 'admin'
    })

    await retrievedUser.save()

    // Devolvemos datos actualizados del usuario, incluyendo el nuevo campo 'company' poblado sin la contraseña
    await retrievedUser.populate('company')

    return res.status(200).json({ user: retrievedUser })
}


// PATCH /api/user/logo
export const uploadCompanyLogo = async (req, res) => {

    const user = req.user;

    // Multer debería haber añadiddo el campo a la request
    if (!req.file) {
        throw AppError.badRequest('NO_FILE_UPLOADED', 'NO_FILE_UPLOADED')
    }

    let cloudinaryImageResult;

    try {
        const retrievedUser = await User.findById(user._id)

        if (!retrievedUser?.company) {
            throw AppError.notFound('COMPANY_NOT_FOUND', 'COMPANY_NOT_FOUND')
        }

        const company = await Company.findById(retrievedUser.company);
        if (!company) {
            throw AppError.notFound('COMPANY_NOT_FOUND', 'COMPANY_NOT_FOUND')
        }

        // Optimizamos la imagen a WebP antes de subirla
        const optimizedBuffer = await imageService.optimizeToWebp(req.file.buffer);

        // Subimos a Cloudinary la nueva imagen optimizada
        cloudinaryImageResult = await cloudinaryService.uploadImage(optimizedBuffer, { folder: 'logos' });

        // Si existía un logo anterior en Cloudinary, lo borramos
        if (company.logoPublicId) {
            await cloudinaryService.delete(company.logoPublicId, 'image').catch(() => { }); // Ignoramos si el archivo viejo no existe o falla
        }

        const updatedCompany = await Company.findByIdAndUpdate(
            retrievedUser.company,
            { 
                logo: cloudinaryImageResult.secure_url,
                logoPublicId: cloudinaryImageResult.public_id
            },
            { returnDocument: 'after' }
        )

        res.status(200).json({
            message: `Logo subido correctamente en ${cloudinaryImageResult.secure_url}`,
            company: updatedCompany
        })
    } catch (err) {
        // En caso de fallo, limpiamos el archivo recién subido
        if (cloudinaryImageResult) {
            await cloudinaryService.delete(cloudinaryImageResult.public_id, 'image').catch(() => { });
        }
        if (err.isOperational) {
            throw err;
        }
        console.log(err)
        throw AppError.internal('ERR_UPLOADING_LOGO', 'ERR_UPLOADING_LOGO')
    }
}


// GET /api/user/
export const getUserData = async (req, res) => {

    const user = req.user;

    const retrievedUser = await User.findById(user._id).populate('company')

    return res.status(200).json({ user: retrievedUser })
}


// POST /api/user/refresh
export const refreshAccessToken = async (req, res) => {

    const { refreshToken } = req.body

    if (!refreshToken) {
        throw AppError.badRequest('REFRESH_TOKEN_REQUIRED', 'REFRESH_TOKEN_REQUIRED')
    }

    // Verificar que el refresh token existe en la base de datos
    const storedToken = await RefreshToken.findOne({ token: refreshToken }).populate('userRef')

    if (!storedToken?.isActive()) {
        throw AppError.unauthorized('INVALID_REFRESH_TOKEN', 'INVALID_REFRESH_TOKEN')
    }

    const user = storedToken.userRef;

    if (!user) {
        await RefreshToken.findByIdAndDelete(storedToken._id)
        throw AppError.unauthorized('INVALID_REFRESH_TOKEN', 'INVALID_REFRESH_TOKEN')
    }

    // Generar un nuevo access token
    const newAccessToken = generateAccessToken(user)

    return res.status(200).json({
        token: newAccessToken,
    })
}

// POST /api/user/logout
export const logoutUser = async (req, res) => {
    const userId = req.user._id;

    // Logout global: invalida todas las sesiones del usuario
    await RefreshToken.deleteMany({ userRef: userId })

    res.status(200).json({ message: 'Logout global exitoso' });
}


// DELETE /api/user
export const deleteUser = async (req, res) => {
    const user = req.user;
    const { soft: isSoftDelete } = req.query;
    
    const { deletedUser, soft } = await deleteUserByMode({
        userId: user._id,
        deletedBy: user.email || null,
        soft: isSoftDelete
    })

    if (!deletedUser) {
        throw AppError.notFound('USER_NOT_FOUND', 'USER_NOT_FOUND')
    }

    await RefreshToken.deleteMany({ userRef: user._id })

    notificationEmitter.emit('user:deleted', {
        id: user._id,
        email: user.email,
        mode: soft ? 'soft' : 'hard'
    })

    return res.status(200).json({
        message: soft ? 'User soft deleted successfully' : 'User deleted successfully',
        soft
    })
}


// PUT /api/user/password
export const changePassword = async (req, res) => {
    const user = req.user;
    const { currentPassword, newPassword } = req.body;

    const retrievedUser = await User.findById(user._id).select('+password')

    if (!retrievedUser) {
        throw AppError.notFound('USER_NOT_FOUND', 'USER_NOT_FOUND')
    }

    const check = await compare(currentPassword, retrievedUser.password)

    if (!check) {
        throw AppError.unauthorized('INVALID_CURRENT_PASSWORD', 'INVALID_CURRENT_PASSWORD')
    }

    const encryptedNewPassword = await encrypt(newPassword)

    retrievedUser.set({ password: encryptedNewPassword })

    await retrievedUser.save()
    await RefreshToken.deleteMany({ userRef: retrievedUser._id })

    res.status(200).json({ message: 'Password changed successfully' })
}


// POST /api/user/invite
export const inviteUser = async (req, res) => {
    const isDevelopment = process.env.NODE_ENV === 'development'

    // 1. Extraemos los datos del administrador y los campos a crear para el invitado
    const adminUser = req.user;
    // Como los usarios invitados se saltan el proceso de onboarding, el invitador debe proporcionar los datos mínimos necesarios para crear la cuenta, incluido un password temporal que luego el invitado podría   cambiar.
    const { email, password, name, lastName, nif } = req.body;

    // 2. Nos aseguramos de que quien invita está validado y pertenece a una compañía
    const retrievedAdmin = await User.findById(adminUser._id);

    if (!retrievedAdmin?.company) {
        throw AppError.forbidden('El usuario debe pertenecer a una compañía para poder invitar', 'COMPANY_REQUIRED');
    }

    // 3. Verificamos que el email del invitado no está registrado
    // Se asume que Zod ha normalizado a minúsculas, pero como buena práctica:
    const existingUser = await User.findOne({ email: email });

    if (existingUser) {
        throw AppError.conflict('El email a invitar ya está registrado', 'EMAIL_ALREADY_EXISTS');
    }

    // 4. Preparamos los datos base del invitado
    const encryptedPassword = await encrypt(password);
    const verificationCode = generateVerificationCode();

    // 5. Creamos el usuario en base de datos.
    // Se autoasigna el companyObjectId y el rol guest
    const guestUser = await User.create({
        email: email,
        password: encryptedPassword,
        name,
        lastName,
        nif,
        role: 'guest',
        company: retrievedAdmin.company,
        verificationCode,
        verificationAttempts: 3,
        status: 'pending' // Seguirá pendiente hasta que valide su correo
    });

    // 6. Emitimos el evento requerido mediante el NotificationService de Node
    notificationEmitter.emit('user:invited', {
        guestEmail: guestUser.email,
        companyId: retrievedAdmin.company
    });

    // Enviar email de invitación
    try {
        await mailService.sendEmail(
            guestUser.email,
            'Has sido invitado a BildyApp',
            `Has sido invitado a unirte a la empresa en BildyApp. Tu código de verificación es: ${verificationCode}. Usa la contraseña proporcionada por tu administrador para entrar.`
        );
    } catch (error) {
        throw AppError.email('No se pudo enviar el correo de invitación.', 'INVITATION_EMAIL_FAILED');
    }

    // 7. Retiramos la contraseña antes de mandarlo en la respuesta
    const inviteVerificationCode = guestUser.verificationCode;
    guestUser.set('password', undefined, { strict: false });
    guestUser.set('verificationCode', undefined, { strict: false });

    const inviteResponse = {
        message: 'Compañero/a invitado con éxito',
        user: guestUser
    };

    if (isDevelopment) {
        inviteResponse.verificationCode = inviteVerificationCode;
    }

    res.status(201).json(inviteResponse);
}
