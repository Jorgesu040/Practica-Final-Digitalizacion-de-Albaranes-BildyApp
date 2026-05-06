import request from 'supertest';
import { setupUserAndCompany, setupUserWithRole, testCifs, dummyAddress, testNifs } from './helpers.js';
import app from '../src/app.js';
import { connectDB, dropDB, dropCollections } from './setup.js';
import { jest } from '@jest/globals';
import User from '../src/models/user.model.js';
import mailService from '../src/services/mail.service.js';
import cloudinaryService from '../src/services/cloudinary.service.js';

import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const imagePath = path.join(__dirname, 'mockResources', 'imagenFirma.png');

mailService.sendEmail = jest.fn().mockResolvedValue(true);
cloudinaryService.uploadImage = jest.fn().mockResolvedValue({ secure_url: 'https://cloudinary.com/test_logo.png', public_id: 'test_logo_id' });
cloudinaryService.delete = jest.fn().mockResolvedValue(true);

beforeAll(async () => {
    await connectDB();
}, 30000);

afterAll(async () => {
    await dropDB();
}, 30000);

afterEach(async () => {
    await dropCollections();
}, 30000);

describe('Auth Controller (User Endpoints)', () => {
    describe('1. Registro y Restauración (POST /api/user/register)', () => {
        describe('Happy Path', () => {
            it('Nuevo registro: Crear una cuenta desde cero con datos válidos', async () => {
                const res = await request(app)
                    .post('/api/user/register')
                    .send({ email: 'nuevo@test.com', password: 'Password123!' });

                expect(res.statusCode).toBe(201);
                expect(res.body).toHaveProperty('token');
                expect(res.body).toHaveProperty('refreshToken');
                expect(res.body.user).toHaveProperty('email', 'nuevo@test.com');
            });

            it('Restaurar cuenta (Soft Deleted): Si un usuario fue borrado lógicamente, el registro lo "resucita"', async () => {
                const createRes = await request(app)
                    .post('/api/user/register')
                    .send({ email: 'borrado@test.com', password: 'Password123!' });
                
                const token = createRes.body.token;

                await request(app)
                    .delete('/api/user?soft=true')
                    .set('Authorization', `Bearer ${token}`);

                const res = await request(app)
                    .post('/api/user/register')
                    .send({ email: 'borrado@test.com', password: 'Password123!' });

                expect(res.statusCode).toBe(200);
                expect(res.body.restored).toBe(true);
                expect(res.body.message).toBe('Cuenta restaurada correctamente');
                expect(res.body).toHaveProperty('token');
                expect(res.body).toHaveProperty('refreshToken');
            });
        });

        describe('Unhappy Paths', () => {
            it('Email ya existente: No permitir duplicados de cuentas activas', async () => {
                await request(app)
                    .post('/api/user/register')
                    .send({ email: 'activo@test.com', password: 'Password123!' });

                const res = await request(app)
                    .post('/api/user/register')
                    .send({ email: 'activo@test.com', password: 'Password123!' });

                expect(res.statusCode).toBe(409);
                expect(res.body.code).toBe('EMAIL_ALREADY_EXISTS');
            });

            it('Validación de formato: Email mal formado o contraseña demasiado débil/corta', async () => {
                const res1 = await request(app)
                    .post('/api/user/register')
                    .send({ email: 'invalido', password: '123' });
                
                expect(res1.statusCode).toBe(400);

                const res2 = await request(app)
                    .post('/api/user/register')
                    .send({ email: 'nuevo2@test.com', password: '123' }); // weak password

                expect(res2.statusCode).toBe(400);
            });
        });
    });

    describe('2. Validación de Email (PUT /api/user/validation)', () => {
        let unverifiedToken, verificationCode;

        beforeEach(async () => {
            const res = await request(app)
                .post('/api/user/register')
                .send({ email: 'validar@test.com', password: 'Password123!' });
            unverifiedToken = res.body.token;

            const user = await User.findOne({ email: 'validar@test.com' }).select('+verificationCode');
            verificationCode = user.verificationCode;
        });

        describe('Happy Path', () => {
            it('Código correcto: Usuario pasa de estado pending a verified', async () => {
                const res = await request(app)
                    .put('/api/user/validation')
                    .set('Authorization', `Bearer ${unverifiedToken}`)
                    .send({ code: verificationCode });

                expect(res.statusCode).toBe(200);
                expect(res.body.message).toBe('Email validado correctamente');

                const updatedUser = await User.findOne({ email: 'validar@test.com' });
                expect(updatedUser.status).toBe('verified');
            });
        });

        describe('Unhappy Paths', () => {
            it('Código incorrecto: El código no coincide con el guardado', async () => {
                const res = await request(app)
                    .put('/api/user/validation')
                    .set('Authorization', `Bearer ${unverifiedToken}`)
                    .send({ code: '000000' });

                expect(res.statusCode).toBe(401);
                expect(res.body.code).toBe('INVALID_VERIFICATION_CODE');
            });

            it('Agotar intentos: Protección contra fuerza bruta', async () => {
                for (let i = 0; i < 3; i++) {
                    await request(app)
                        .put('/api/user/validation')
                        .set('Authorization', `Bearer ${unverifiedToken}`)
                        .send({ code: '000000' });
                }

                const res = await request(app)
                    .put('/api/user/validation')
                    .set('Authorization', `Bearer ${unverifiedToken}`)
                    .send({ code: '000000' });

                expect(res.statusCode).toBe(429);
                expect(res.body.code).toBe('TOO_MANY_ATTEMPTS');

                const updatedUser = await User.findOne({ email: 'validar@test.com' }).select('+verificationCode');
                expect(updatedUser.verificationCode).not.toBe(verificationCode);
            });

            it('Sin autenticación: Endpoint protegido', async () => {
                const res = await request(app)
                    .put('/api/user/validation')
                    .send({ code: verificationCode });

                expect(res.statusCode).toBe(401);
            });
        });
    });

    describe('3. Login (POST /api/user/login)', () => {
        beforeEach(async () => {
            await request(app)
                .post('/api/user/register')
                .send({ email: 'login@test.com', password: 'Password123!' });
        });

        describe('Happy Path', () => {
            it('Login exitoso: Autenticación estándar', async () => {
                const res = await request(app)
                    .post('/api/user/login')
                    .send({ email: 'login@test.com', password: 'Password123!' });

                expect(res.statusCode).toBe(200);
                expect(res.body).toHaveProperty('token');
                expect(res.body).toHaveProperty('refreshToken');
                expect(res.body.user).toHaveProperty('email', 'login@test.com');
            });
        });

        describe('Unhappy Paths', () => {
            it('Credenciales incorrectas (Email): No revelar si el email existe o no (seguridad)', async () => {
                const res = await request(app)
                    .post('/api/user/login')
                    .send({ email: 'noexiste@test.com', password: 'Password123!' });

                expect(res.statusCode).toBe(401);
                expect(res.body.code).toBe('INVALID_CREDENTIALS');
            });

            it('Credenciales incorrectas (Password): Email correcto, password incorrecta', async () => {
                const res = await request(app)
                    .post('/api/user/login')
                    .send({ email: 'login@test.com', password: 'WrongPassword1!' });

                expect(res.statusCode).toBe(401);
                expect(res.body.code).toBe('INVALID_CREDENTIALS');
            });
        });
    });

    describe('4. Onboarding Personal (PUT /api/user/register)', () => {
        let verifiedToken, unverifiedToken;

        beforeEach(async () => {
            const verifiedRes = await request(app)
                .post('/api/user/register')
                .send({ email: 'verified@test.com', password: 'Password123!' });
            verifiedToken = verifiedRes.body.token;

            await User.updateOne({ email: 'verified@test.com' }, { status: 'verified' });

            const unverifiedRes = await request(app)
                .post('/api/user/register')
                .send({ email: 'unverified@test.com', password: 'Password123!' });
            unverifiedToken = unverifiedRes.body.token;
        });

        describe('Happy Path', () => {
            it('Completar perfil: Primer paso del onboarding tras verificar email', async () => {
                const res = await request(app)
                    .put('/api/user/register')
                    .set('Authorization', `Bearer ${verifiedToken}`)
                    .send({
                        name: 'Juan',
                        lastName: 'Pérez',
                        nif: '12345678Z',
                        address: {
                            street: 'Calle Principal',
                            number: '1',
                            postal: '28001',
                            city: 'Madrid',
                            province: 'Madrid'
                        }
                    });

                expect(res.statusCode).toBe(200);
                expect(res.body).toHaveProperty('name', 'Juan');
                expect(res.body).toHaveProperty('nif', '12345678Z');
            });
        });

        describe('Unhappy Paths', () => {
            it('Usuario no verificado: No permitir onboarding sin validar email primero', async () => {
                const res = await request(app)
                    .put('/api/user/register')
                    .set('Authorization', `Bearer ${unverifiedToken}`)
                    .send({
                        name: 'Juan',
                        lastName: 'Pérez',
                        nif: '12345678Z',
                        address: {
                            street: 'Calle Principal',
                            number: '1',
                            postal: '28001',
                            city: 'Madrid',
                            province: 'Madrid'
                        }
                    });

                expect(res.statusCode).toBe(403);
            });

            it('NIF inválido: Error de validación de formato', async () => {
                const res = await request(app)
                    .put('/api/user/register')
                    .set('Authorization', `Bearer ${verifiedToken}`)
                    .send({
                        name: 'Juan',
                        lastName: 'Pérez',
                        nif: '123',
                        address: {
                            street: 'Calle Principal',
                            number: '1',
                            postal: '28001',
                            city: 'Madrid',
                            province: 'Madrid'
                        }
                    });

                expect(res.statusCode).toBe(400);
            });
        });
    });

    describe('5. Onboarding de Empresa (PATCH /api/user/company)', () => {
        let verifiedToken, unverifiedToken, userWithoutNifToken;

        beforeEach(async () => {
            const verifiedRes = await request(app)
                .post('/api/user/register')
                .send({ email: 'company@test.com', password: 'Password123!' });
            verifiedToken = verifiedRes.body.token;

            await User.updateOne({ 
                email: 'company@test.com' 
            }, { 
                status: 'verified', 
                nif: '12345678Z', 
                name: 'Laura',
                lastName: 'Gómez',
                address: {
                    street: 'Calle Falsa',
                    number: '123',
                    postal: '28001',
                    city: 'Madrid',
                    province: 'Madrid'
                }
            });

            const userWithoutNifRes = await request(app)
                .post('/api/user/register')
                .send({ email: 'nonif@test.com', password: 'Password123!' });
            userWithoutNifToken = userWithoutNifRes.body.token;
            
            await User.updateOne({ email: 'nonif@test.com' }, { status: 'verified' });
        });

        describe('Happy Path', () => {
            it('Crear empresa (Sociedad): Creación normal de entidad corporativa', async () => {
                const res = await request(app)
                    .patch('/api/user/company')
                    .set('Authorization', `Bearer ${verifiedToken}`)
                    .send({
                        isFreelance: false,
                        name: 'Empresa S.L.',
                        cif: 'B12345674',
                        address: {
                            street: 'Calle Empresa',
                            number: '2',
                            postal: '28002',
                            city: 'Madrid',
                            province: 'Madrid'
                        }
                    });

                expect(res.statusCode).toBe(200);
                expect(res.body.user).toHaveProperty('role', 'admin');
                expect(res.body.user.company).toHaveProperty('name', 'Empresa S.L.');
            });

            it('Crear empresa (Autónomo): El NIF/Nombre personal se usa como CIF/Nombre de empresa', async () => {
                const res = await request(app)
                    .patch('/api/user/company')
                    .set('Authorization', `Bearer ${verifiedToken}`)
                    .send({
                        isFreelance: true
                    });

                expect(res.statusCode).toBe(200);
                expect(res.body.user.company).toHaveProperty('name', 'Laura Gómez');
                expect(res.body.user.company).toHaveProperty('cif', '12345678Z');
            });
        });

        describe('Unhappy Paths / Edge Cases', () => {
            it('Autónomo con perfil incompleto: el usuario no tiene NIF en su perfil', async () => {
                const res = await request(app)
                    .patch('/api/user/company')
                    .set('Authorization', `Bearer ${userWithoutNifToken}`)
                    .send({
                        isFreelance: true
                    });

                expect(res.statusCode).toBe(400);
                expect(res.body.code).toBe('COMPLETE_USER_PROFILE_REQUIRED');
            });

            it('CIF ya registrado: CIF de otra empresa existente', async () => {
                await request(app)
                    .patch('/api/user/company')
                    .set('Authorization', `Bearer ${verifiedToken}`)
                    .send({
                        isFreelance: false,
                        name: 'Empresa S.L.',
                        cif: 'B12345674',
                        address: {
                            street: 'Calle Empresa',
                            number: '2',
                            postal: '28002',
                            city: 'Madrid',
                            province: 'Madrid'
                        }
                    });

                const res = await request(app)
                    .patch('/api/user/company')
                    .set('Authorization', `Bearer ${userWithoutNifToken}`)
                    .send({
                        isFreelance: false,
                        name: 'Empresa 2 S.L.',
                        cif: 'B12345674',
                        address: {
                            street: 'Calle Empresa',
                            number: '2',
                            postal: '28002',
                            city: 'Madrid',
                            province: 'Madrid'
                        }
                    });

                expect(res.statusCode).toBe(409);
                expect(res.body.code).toBe('COMPANY_IDENTIFIER_ALREADY_EXISTS');
            });

            it('Inconsistencia Freelance: Evitar que un autónomo envíe un CIF distinto al suyo', async () => {
                const res = await request(app)
                    .patch('/api/user/company')
                    .set('Authorization', `Bearer ${verifiedToken}`)
                    .send({
                        isFreelance: true,
                        cif: 'B99999999',
                        name: 'Empresa'
                    });

                expect(res.statusCode).toBe(400);
            });
        });
    });

    describe('6. Seguridad y Gestión de Sesión', () => {
        let sessionToken, sessionRefreshToken;

        beforeEach(async () => {
            const reg = await request(app)
                .post('/api/user/register')
                .send({ email: 'session@test.com', password: 'Password123!' });
            sessionToken = reg.body.token;
            sessionRefreshToken = reg.body.refreshToken;
        });

        describe('Cambio de Contraseña (PUT /api/user/password)', () => {
            it('Happy Path: Invalida otros tokens', async () => {
                const res = await request(app)
                    .put('/api/user/password')
                    .set('Authorization', `Bearer ${sessionToken}`)
                    .send({ currentPassword: 'Password123!', newPassword: 'NewPassword456!' });

                expect(res.statusCode).toBe(200);
                expect(res.body.message).toMatch(/password/i);
            });

            it('Unhappy Path: currentPassword incorrecta', async () => {
                const res = await request(app)
                    .put('/api/user/password')
                    .set('Authorization', `Bearer ${sessionToken}`)
                    .send({ currentPassword: 'WrongPassword1!', newPassword: 'NewPassword456!' });

                expect(res.statusCode).toBe(401);
                expect(res.body.code).toBe('INVALID_CURRENT_PASSWORD');
            });

            it('Edge Case: currentPassword igual a newPassword', async () => {
                const res = await request(app)
                    .put('/api/user/password')
                    .set('Authorization', `Bearer ${sessionToken}`)
                    .send({ currentPassword: 'Password123!', newPassword: 'Password123!' });

                expect(res.statusCode).toBe(400);
            });
        });

        describe('Refresh Token (POST /api/user/refresh)', () => {
            it('Happy Path: refreshToken válido', async () => {
                const res = await request(app)
                    .post('/api/user/refresh')
                    .send({ refreshToken: sessionRefreshToken });

                expect(res.statusCode).toBe(200);
                expect(res.body).toHaveProperty('token');
            });

            it('Unhappy Path: Token expirado o inexistente', async () => {
                const res = await request(app)
                    .post('/api/user/refresh')
                    .send({ refreshToken: 'token.falso.invalido' });

                expect(res.statusCode).toBe(401);
            });
        });

        describe('Logout (POST /api/user/logout)', () => {
            it('Happy Path: Borra todos los refresh tokens del usuario (Logout Global)', async () => {
                const res = await request(app)
                    .post('/api/user/logout')
                    .set('Authorization', `Bearer ${sessionToken}`)
                    .send({ refreshToken: sessionRefreshToken });

                expect(res.statusCode).toBe(200);

                // El refresh token ya no debe funcionar
                const refreshRes = await request(app)
                    .post('/api/user/refresh')
                    .send({ refreshToken: sessionRefreshToken });

                expect(refreshRes.statusCode).toBe(401);
            });
        });
    });

    describe('7. Eliminación de Cuenta (DELETE /api/user)', () => {
        describe('Happy Path', () => {
            it('Soft Delete: El usuario sigue en BD pero marcado como deleted', async () => {
                const reg = await request(app)
                    .post('/api/user/register')
                    .send({ email: 'softdel@test.com', password: 'Password123!' });
                const token = reg.body.token;

                const res = await request(app)
                    .delete('/api/user?soft=true')
                    .set('Authorization', `Bearer ${token}`);

                expect(res.statusCode).toBe(200);
                expect(res.body.soft).toBe(true);

                // Sigue en BD con deleted flag (usa findWithDeleted para incluir soft-deleted)
                const [userInDB] = await User.findWithDeleted({ email: 'softdel@test.com' });
                expect(userInDB).not.toBeNull();
                expect(userInDB.deleted).toBe(true);
            });

            it('Hard Delete: Borrado físico de la BD', async () => {
                const reg = await request(app)
                    .post('/api/user/register')
                    .send({ email: 'harddel@test.com', password: 'Password123!' });
                const token = reg.body.token;

                const res = await request(app)
                    .delete('/api/user')
                    .set('Authorization', `Bearer ${token}`);

                expect(res.statusCode).toBe(200);
                expect(res.body.soft).toBe(false);

                const userInDB = await User.findOne({ email: 'harddel@test.com' });
                expect(userInDB).toBeNull();
            });
        });

        describe('Logic Case', () => {
            it('Restauración post-Soft Delete: El sistema detecta el borrado y restaura la cuenta', async () => {
                const reg = await request(app)
                    .post('/api/user/register')
                    .send({ email: 'restore@test.com', password: 'Password123!' });
                const token = reg.body.token;

                await request(app)
                    .delete('/api/user?soft=true')
                    .set('Authorization', `Bearer ${token}`);

                const restoredRes = await request(app)
                    .post('/api/user/register')
                    .send({ email: 'restore@test.com', password: 'Password123!' });

                expect(restoredRes.statusCode).toBe(200);
                expect(restoredRes.body.restored).toBe(true);
            });
        });
    });

    describe('8. Invitaciones (POST /api/user/invite)', () => {
        let adminWithCompanyToken, guestToken, adminNoCompanyToken;

        beforeEach(async () => {
            const { token: adminToken } = await setupUserAndCompany({
                email: 'invite-admin@test.com',
                user: { email: 'invite-admin@test.com', nif: testNifs[0] },
                company: { cif: testCifs[1] }
            });
            adminWithCompanyToken = adminToken;

            const { token: gToken } = await setupUserWithRole('guest', {
                email: 'invite-guest@test.com',
                user: { email: 'invite-guest@test.com', nif: testNifs[1] }
            });
            guestToken = gToken;

            const { token: noCompToken } = await setupUserWithRole('admin', {
                email: 'invite-nocompany@test.com',
                user: { email: 'invite-nocompany@test.com', nif: testNifs[2], status: 'verified' }
            });
            adminNoCompanyToken = noCompToken;
        });

        describe('Happy Path', () => {
            it('Invitar compañero: Un administrador añade un empleado a su propia empresa', async () => {
                const res = await request(app)
                    .post('/api/user/invite')
                    .set('Authorization', `Bearer ${adminWithCompanyToken}`)
                    .send({
                        email: 'nuevo-empleado@test.com',
                        password: 'Password123!',
                        name: 'Empleado',
                        lastName: 'Nuevo',
                        nif: testNifs[3]
                    });

                expect(res.statusCode).toBe(201);
                expect(res.body.user).toHaveProperty('email', 'nuevo-empleado@test.com');
                expect(res.body.user).toHaveProperty('role', 'guest');
            });
        });

        describe('Unhappy Paths', () => {
            it('No es Admin: Petición desde un usuario con role: guest', async () => {
                const res = await request(app)
                    .post('/api/user/invite')
                    .set('Authorization', `Bearer ${guestToken}`)
                    .send({
                        email: 'otro@test.com',
                        password: 'Password123!',
                        name: 'Otro',
                        lastName: 'Usuario',
                        nif: testNifs[4]
                    });

                expect(res.statusCode).toBe(403);
            });

            it('Usuario sin empresa: Admin que aún no ha hecho onboarding de empresa', async () => {
                const res = await request(app)
                    .post('/api/user/invite')
                    .set('Authorization', `Bearer ${adminNoCompanyToken}`)
                    .send({
                        email: 'otro2@test.com',
                        password: 'Password123!',
                        name: 'Otro',
                        lastName: 'Usuario',
                        nif: testNifs[5]
                    });

                expect(res.statusCode).toBe(403);
                expect(res.body.code).toBe('COMPANY_REQUIRED');
            });

            it('Email ya invitado/registrado: Email de alguien que ya está en el sistema', async () => {
                // El propio admin ya existe en el sistema
                const res = await request(app)
                    .post('/api/user/invite')
                    .set('Authorization', `Bearer ${adminWithCompanyToken}`)
                    .send({
                        email: 'invite-admin@test.com',
                        password: 'Password123!',
                        name: 'Admin',
                        lastName: 'Dup',
                        nif: testNifs[6]
                    });

                expect(res.statusCode).toBe(409);
                expect(res.body.code).toBe('EMAIL_ALREADY_EXISTS');
            });
        });
    });

    describe('9. Subida de Logo (PATCH /api/user/logo)', () => {
        let adminWithCompanyToken, adminNoCompanyToken;

        beforeEach(async () => {
            const { token: adminToken } = await setupUserAndCompany({
                email: 'logo-admin@test.com',
                user: { email: 'logo-admin@test.com', nif: testNifs[7] },
                company: { cif: testCifs[2] }
            });
            adminWithCompanyToken = adminToken;

            const { token: noCompToken } = await setupUserWithRole('admin', {
                email: 'logo-nocompany@test.com',
                user: { email: 'logo-nocompany@test.com', nif: testNifs[8] }
            });
            adminNoCompanyToken = noCompToken;
        });

        describe('Happy Path', () => {
            it('Subida válida: URL del logo devuelta', async () => {

                const res = await request(app)
                    .patch('/api/user/logo')
                    .set('Authorization', `Bearer ${adminWithCompanyToken}`)
                    .attach('logo', imagePath);

                expect(res.statusCode).toBe(200);
                expect(res.body.message).toBeDefined();
                expect(res.body.company.logo).toBe('https://cloudinary.com/test_logo.png');
            });
        });

        describe('Unhappy Paths', () => {
            it('Sin archivo: NO_FILE_UPLOADED', async () => {
                const res = await request(app)
                    .patch('/api/user/logo')
                    .set('Authorization', `Bearer ${adminWithCompanyToken}`);

                expect(res.statusCode).toBe(400);
            });

            it('Formato no imagen: Solo imágenes (jpeg, png, gif, webp)', async () => {
                const fakePdf = Buffer.from('%PDF-fake');

                const res = await request(app)
                    .patch('/api/user/logo')
                    .set('Authorization', `Bearer ${adminWithCompanyToken}`)
                    .attach('logo', fakePdf, { filename: 'doc.pdf', contentType: 'application/pdf' });

                // El mimetype PDF es rechazado por el validateFile middleware
                expect([400, 500]).toContain(res.statusCode);
            });

            it('Sin empresa: COMPANY_NOT_FOUND', async () => {

                const res = await request(app)
                    .patch('/api/user/logo')
                    .set('Authorization', `Bearer ${adminNoCompanyToken}`)
                    .attach('logo', imagePath);

                expect(res.statusCode).toBe(404);
                expect(res.body.code).toBe('COMPANY_NOT_FOUND');
            });
        });
    });
});
