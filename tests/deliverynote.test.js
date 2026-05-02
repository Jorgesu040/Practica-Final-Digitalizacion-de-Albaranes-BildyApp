import request from 'supertest';
import app from '../src/app.js';
import { connectDB, dropDB, dropCollections } from './setup.js';
import {
    setupUserAndCompany,
    createTestClient,
    testCifs,
    createTestProject,
    createTestDeliveryNoteMaterial,
    createTestDeliveryNoteHours,
    setupUserWithRole
} from './helpers.js';
import path from 'path';
import { fileURLToPath } from 'url';
import DeliveryNote from '../src/models/deliveryNote.model.js';
import { jest } from '@jest/globals';
import mailService from '../src/services/mail.service.js';
import cloudinaryService from '../src/services/cloudinary.service.js';
import { PassThrough } from 'node:stream';

// Mocks globales para este test
mailService.sendEmail = jest.fn().mockResolvedValue(true);

cloudinaryService.uploadImage = jest.fn().mockResolvedValue({ 
    secure_url: 'https://cloudinary.com/test_signature.png', 
    public_id: 'test_signature_id' 
});

cloudinaryService.delete = jest.fn().mockResolvedValue(true);

cloudinaryService.getUploadStream = jest.fn().mockImplementation(() => {
    const uploadStream = new PassThrough();
    const uploadPromise = Promise.resolve({
        secure_url: 'https://cloudinary.com/test_pdf.pdf',
        public_id: 'test_pdf_id'
    });
    return { uploadStream, uploadPromise };
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const imagePath = path.join(__dirname, 'mockResources', 'imagenFirma.png');

beforeAll(async () => {
    await connectDB();
}, 30000);

afterAll(async () => {
    await dropDB();
}, 30000);

afterEach(async () => {
    await dropCollections();
}, 30000);

describe('Delivery Note Endpoints', () => {
    let testUser, testCompany, authHeader;
    let testClient, testProject;

    beforeEach(async () => {
        const setup = await setupUserAndCompany({ email: 'main@delivery.com', nif: '00000000T', company: { cif: testCifs[0] } });
        testUser = setup.user;
        testCompany = setup.company;
        authHeader = setup.authHeader;

        testClient = await createTestClient(testUser._id, testCompany._id, { cif: testCifs[1] });
        testProject = await createTestProject(testUser._id, testCompany._id, testClient._id, { name: 'Main Project', projectCode: 'MAIN-01' });
    });

    describe('1. Creación de Albaranes (POST /api/deliverynote)', () => {
        describe('Happy Path', () => {
            it('Creación exitosa - Formato Material', async () => {
                const res = await request(app)
                    .post('/api/deliverynote')
                    .set(authHeader)
                    .send({
                        project: testProject._id,
                        workDate: new Date().toISOString(),
                        description: 'Entrega de materiales',
                        format: 'material',
                        material: 'Ladrillos',
                        quantity: 500,
                        unit: 'Unidades'
                    });

                expect(res.statusCode).toBe(201);
                expect(res.body.deliveryNote.format).toBe('material');
                expect(res.body.deliveryNote.material).toBe('Ladrillos');
            });

            it('Creación exitosa - Formato Horas', async () => {
                const res = await request(app)
                    .post('/api/deliverynote')
                    .set(authHeader)
                    .send({
                        project: testProject._id,
                        workDate: new Date().toISOString(),
                        description: 'Jornada laboral',
                        format: 'hours',
                        hours: 8,
                        workers: [
                            { name: 'Pepe', hours: 4 },
                            { name: 'Juan', hours: 4 }
                        ]
                    });

                expect(res.statusCode).toBe(201);
                expect(res.body.deliveryNote.format).toBe('hours');
                expect(res.body.deliveryNote.workers.length).toBe(2);
            });

            it('Autorelleno de campos (client, user, company)', async () => {
                const res = await request(app)
                    .post('/api/deliverynote')
                    .set(authHeader)
                    .send({
                        project: testProject._id,
                        workDate: new Date().toISOString(),
                        description: 'Autorelleno',
                        format: 'material',
                        material: 'Arena',
                        quantity: 100,
                        unit: 'kg'
                    });

                expect(res.statusCode).toBe(201);
                expect(res.body.deliveryNote.client).toBe(testClient._id.toString());
                expect(res.body.deliveryNote.user).toBe(testUser._id.toString());
                expect(res.body.deliveryNote.company).toBe(testCompany._id.toString());
            });
        });

        describe('Unhappy Path', () => {
            it('Proyecto inexistente (404)', async () => {
                const res = await request(app)
                    .post('/api/deliverynote')
                    .set(authHeader)
                    .send({
                        project: '000000000000000000000000',
                        workDate: new Date().toISOString(),
                        description: 'Desc',
                        format: 'material',
                        material: 'Arena',
                        quantity: 100,
                        unit: 'kg'
                    });
                expect(res.statusCode).toBe(404);
                expect(res.body.code).toBe('PROJECT_NOT_FOUND');
            });

            it('Proyecto de otra empresa (404)', async () => {
                const other = await setupUserAndCompany({ email: 'other@delivery.com', company: { cif: testCifs[2] } });
                const otherClient = await createTestClient(other.user._id, other.company._id, { cif: testCifs[3] });
                const otherProject = await createTestProject(other.user._id, other.company._id, otherClient._id, { projectCode: 'OTH-01' });

                const res = await request(app)
                    .post('/api/deliverynote')
                    .set(authHeader)
                    .send({
                        project: otherProject._id,
                        workDate: new Date().toISOString(),
                        description: 'Desc',
                        format: 'material',
                        material: 'Arena',
                        quantity: 100,
                        unit: 'kg'
                    });
                expect(res.statusCode).toBe(404);
            });

            it('Formato inválido (400)', async () => {
                const res = await request(app)
                    .post('/api/deliverynote')
                    .set(authHeader)
                    .send({
                        project: testProject._id,
                        workDate: new Date().toISOString(),
                        description: 'Desc',
                        format: 'invalid_format'
                    });
                expect(res.statusCode).toBe(400);
            });

            it('Material incompleto (400)', async () => {
                const res = await request(app)
                    .post('/api/deliverynote')
                    .set(authHeader)
                    .send({
                        project: testProject._id,
                        workDate: new Date().toISOString(),
                        description: 'Desc',
                        format: 'material',
                        material: 'Arena' // falta quantity y unit
                    });
                expect(res.statusCode).toBe(400);
            });

            it('Horas incompleto (400)', async () => {
                const res = await request(app)
                    .post('/api/deliverynote')
                    .set(authHeader)
                    .send({
                        project: testProject._id,
                        workDate: new Date().toISOString(),
                        description: 'Desc',
                        format: 'hours' // falta hours y workers
                    });
                expect(res.statusCode).toBe(400);
            });

            it('Valores negativos (400)', async () => {
                const res = await request(app)
                    .post('/api/deliverynote')
                    .set(authHeader)
                    .send({
                        project: testProject._id,
                        workDate: new Date().toISOString(),
                        description: 'Desc',
                        format: 'material',
                        material: 'Arena',
                        quantity: -5,
                        unit: 'kg'
                    });
                expect(res.statusCode).toBe(400);
            });

            it('Tipos de datos incorrectos (400)', async () => {
                const res = await request(app)
                    .post('/api/deliverynote')
                    .set(authHeader)
                    .send({
                        project: testProject._id,
                        workDate: 'no_es_fecha',
                        description: 'Desc',
                        format: 'material',
                        material: 'Arena',
                        quantity: 100,
                        unit: 'kg'
                    });
                expect(res.statusCode).toBe(400);
            });
        });
    });

    describe('2. Listado y Filtrado (GET /api/deliverynote)', () => {
        let dnMaterial, dnHours;

        beforeEach(async () => {
            dnMaterial = await createTestDeliveryNoteMaterial(testUser._id, testCompany._id, testClient._id, testProject._id);
            dnHours = await createTestDeliveryNoteHours(testUser._id, testCompany._id, testClient._id, testProject._id, {
                workDate: new Date(Date.now() - 86400000) // Ayer
            });
            await createTestDeliveryNoteMaterial(testUser._id, testCompany._id, testClient._id, testProject._id, { signed: true });
        });

        describe('Happy Path', () => {
            it('Listado general', async () => {
                const res = await request(app).get('/api/deliverynote').set(authHeader);
                expect(res.statusCode).toBe(200);
                expect(res.body.deliveryNotes.length).toBe(3);
                expect(res.body.totalItem).toBe(3);
            });

            it('Obtener por ID', async () => {
                const res = await request(app).get(`/api/deliverynote/${dnMaterial._id}`).set(authHeader);
                expect(res.statusCode).toBe(200);
                expect(res.body._id).toBe(dnMaterial._id.toString());
                expect(res.body.project).toBeDefined();
            });

            it('Filtrado por proyecto', async () => {
                const res = await request(app).get(`/api/deliverynote?project=${testProject._id}`).set(authHeader);
                expect(res.statusCode).toBe(200);
                expect(res.body.totalItem).toBe(3);
            });

            it('Filtrado por cliente', async () => {
                const res = await request(app).get(`/api/deliverynote?client=${testClient._id}`).set(authHeader);
                expect(res.statusCode).toBe(200);
                expect(res.body.totalItem).toBe(3);
            });

            it('Filtrado por formato', async () => {
                const res = await request(app).get('/api/deliverynote?format=hours').set(authHeader);
                expect(res.statusCode).toBe(200);
                expect(res.body.totalItem).toBe(1);
            });

            it('Filtrado por estado de firma', async () => {
                const res = await request(app).get('/api/deliverynote?signed=true').set(authHeader);
                expect(res.statusCode).toBe(200);
                expect(res.body.totalItem).toBe(1);
            });

            it('Rango de fechas', async () => {
                const yesterday = new Date(Date.now() - 2 * 86400000).toISOString();
                const tomorrow = new Date(Date.now() + 86400000).toISOString();
                const res = await request(app).get(`/api/deliverynote?from=${yesterday}&to=${tomorrow}`).set(authHeader);
                expect(res.statusCode).toBe(200);
                expect(res.body.totalItem).toBe(3);
            });

            it('Paginación', async () => {
                const res = await request(app).get('/api/deliverynote?page=1&limit=2').set(authHeader);
                expect(res.statusCode).toBe(200);
                expect(res.body.deliveryNotes.length).toBe(2);
                expect(res.body.totalPages).toBe(2);
                expect(res.body.currentPage).toBe(1);
            });

            it('Ordenación (sort)', async () => {
                // El beforeEach crea 3: uno de hoy (unsigned), uno de ayer (hours), uno de hoy (signed)
                // Por defecto es -workDate (descendente)
                const resDesc = await request(app).get('/api/deliverynote?sort=-workDate').set(authHeader);
                expect(resDesc.statusCode).toBe(200);
                const dates = resDesc.body.deliveryNotes.map(dn => new Date(dn.workDate).getTime());
                expect(dates[0]).toBeGreaterThanOrEqual(dates[1]);
                expect(dates[1]).toBeGreaterThanOrEqual(dates[2]);

                const resAsc = await request(app).get('/api/deliverynote?sort=workDate').set(authHeader);
                expect(resAsc.statusCode).toBe(200);
                const datesAsc = resAsc.body.deliveryNotes.map(dn => new Date(dn.workDate).getTime());
                expect(datesAsc[0]).toBeLessThanOrEqual(datesAsc[1]);
                expect(datesAsc[1]).toBeLessThanOrEqual(datesAsc[2]);
            });
        });

        describe('Unhappy Path / Edge Cases', () => {
            it('Rango de fechas invertido (400)', async () => {
                const res = await request(app).get('/api/deliverynote?from=2030-01-01&to=2020-01-01').set(authHeader);
                expect(res.statusCode).toBe(400);
            });

            it('Rango de fechas incompleto (400)', async () => {
                const res = await request(app).get('/api/deliverynote?from=2020-01-01').set(authHeader);
                expect(res.statusCode).toBe(400);
            });

            it('Empresa aislada (0 resultados)', async () => {
                const other = await setupUserAndCompany({ email: 'other@delivery.com', company: { cif: testCifs[2] } });
                const res = await request(app).get('/api/deliverynote').set(other.authHeader);
                expect(res.statusCode).toBe(200);
                expect(res.body.totalItem).toBe(0);
            });

            it('ID inexistente (404)', async () => {
                const res = await request(app).get('/api/deliverynote/000000000000000000000000').set(authHeader);
                expect(res.statusCode).toBe(404);
            });

            it('Acceso por ID a otra empresa (404)', async () => {
                const other = await setupUserAndCompany({ email: 'other@delivery.com', company: { cif: testCifs[2] } });
                const res = await request(app).get(`/api/deliverynote/${dnMaterial._id}`).set(other.authHeader);
                expect(res.statusCode).toBe(404);
            });
        });
    });

    describe('4. Firma de Albaranes (PATCH /api/deliverynote/:id/sign)', () => {
        let unsignedDn;

        beforeEach(async () => {
            unsignedDn = await createTestDeliveryNoteMaterial(testUser._id, testCompany._id, testClient._id, testProject._id);
        });

        describe('Happy Path (Upload real)', () => {
            it('Firma exitosa', async () => {
                const res = await request(app)
                    .patch(`/api/deliverynote/${unsignedDn._id}/sign`)
                    .set(authHeader)
                    .attach('signatureImg', imagePath);

                expect(res.statusCode).toBe(200);
                expect(res.body.deliveryNote.signed).toBe(true);
                expect(res.body.deliveryNote.pdfUrl).toBeDefined();
                expect(res.body.deliveryNote.signatureUrl).toBeDefined();
            }, 10000);

            it('Admin firmando por Guest', async () => {
                const guest = await setupUserWithRole('guest', { email: 'guest@delivery.com', user: { company: testCompany._id } });
                const guestDn = await createTestDeliveryNoteMaterial(guest.user._id, testCompany._id, testClient._id, testProject._id);

                const res = await request(app)
                    .patch(`/api/deliverynote/${guestDn._id}/sign`)
                    .set(authHeader)
                    .attach('signatureImg', imagePath);

                expect(res.statusCode).toBe(200);
                expect(res.body.deliveryNote.signed).toBe(true);
            }, 10000);
        });

        describe('Unhappy Path', () => {
            it('Firma duplicada (409)', async () => {
                unsignedDn.signed = true;
                await unsignedDn.save();

                const res = await request(app)
                    .patch(`/api/deliverynote/${unsignedDn._id}/sign`)
                    .set(authHeader)
                    .attach('signatureImg', imagePath);

                expect(res.statusCode).toBe(409);
                expect(res.body.code).toBe('DELIVERY_NOTE_SIGNED');
            });

            it('Firma sin imagen (400)', async () => {
                const res = await request(app)
                    .patch(`/api/deliverynote/${unsignedDn._id}/sign`)
                    .set(authHeader);

                expect(res.statusCode).toBe(400);
            });

            it('Usuario de otra empresa (404)', async () => {
                const other = await setupUserAndCompany({ email: 'other@delivery.com', company: { cif: testCifs[2] } });
                const res = await request(app)
                    .patch(`/api/deliverynote/${unsignedDn._id}/sign`)
                    .set(other.authHeader)
                    .attach('signatureImg', imagePath);

                expect(res.statusCode).toBe(404);
            });

            it('Guest intenta firmar albarán de otro usuario (401)', async () => {
                const guest = await setupUserWithRole('guest', { email: 'guest2@delivery.com', user: { company: testCompany._id } });

                const res = await request(app)
                    .patch(`/api/deliverynote/${unsignedDn._id}/sign`)
                    .set(guest.authHeader)
                    .attach('signatureImg', imagePath);

                expect(res.statusCode).toBe(401);
            });

            it('Guest A no puede firmar albaran de Guest B (401)', async () => {
                const guestA = await setupUserWithRole('guest', { email: 'guestA@delivery.com', user: { company: testCompany._id } });
                const guestB = await setupUserWithRole('guest', { email: 'guestB@delivery.com', user: { company: testCompany._id } });
                const dnB = await createTestDeliveryNoteMaterial(guestB.user._id, testCompany._id, testClient._id, testProject._id);

                const res = await request(app)
                    .patch(`/api/deliverynote/${dnB._id}/sign`)
                    .set(guestA.authHeader)
                    .attach('signatureImg', imagePath);

                expect(res.statusCode).toBe(401);
            });
        });
    });

    describe('3. Descarga de PDF (GET /api/deliverynote/pdf/:id)', () => {
        let unsignedDn, signedDn;

        beforeEach(async () => {
            unsignedDn = await createTestDeliveryNoteMaterial(testUser._id, testCompany._id, testClient._id, testProject._id);
            signedDn = await createTestDeliveryNoteMaterial(testUser._id, testCompany._id, testClient._id, testProject._id);
        });

        describe('Happy Path', () => {
            it('Generación al vuelo (No firmado)', async () => {
                const res = await request(app)
                    .get(`/api/deliverynote/pdf/${unsignedDn._id}`)
                    .set(authHeader);

                expect(res.statusCode).toBe(200);
                expect(res.headers['content-type']).toBe('application/pdf');
            });

            it('Descarga desde Cloudinary (Firmado)', async () => {
                signedDn.signed = true;
                signedDn.pdfUrl = 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf';
                signedDn.pdfPublicId = 'dummy_id';
                await signedDn.save();

                const res = await request(app)
                    .get(`/api/deliverynote/pdf/${signedDn._id}`)
                    .set(authHeader);

                expect(res.statusCode).toBe(200);
                expect(res.headers['content-type']).toBe('application/pdf');
            });

            it('Admin puede descargar PDF de Guest', async () => {
                const guest = await setupUserWithRole('guest', { email: 'guest3@delivery.com', user: { company: testCompany._id } });
                const guestDn = await createTestDeliveryNoteMaterial(guest.user._id, testCompany._id, testClient._id, testProject._id);

                const res = await request(app)
                    .get(`/api/deliverynote/pdf/${guestDn._id}`)
                    .set(authHeader);

                expect(res.statusCode).toBe(200);
            });
        });

        describe('Unhappy Path', () => {
            it('Guest no puede descargar PDF de Admin (401)', async () => {
                const guest = await setupUserWithRole('guest', { email: 'guest4@delivery.com', user: { company: testCompany._id } });

                const res = await request(app)
                    .get(`/api/deliverynote/pdf/${unsignedDn._id}`)
                    .set(guest.authHeader);

                expect(res.statusCode).toBe(401);
            });

            it('Albarán inexistente (404)', async () => {
                const res = await request(app)
                    .get('/api/deliverynote/pdf/000000000000000000000000')
                    .set(authHeader);
                expect(res.statusCode).toBe(404);
            });

            it('Acceso entre empresas (404)', async () => {
                const other = await setupUserAndCompany({ email: 'other@delivery.com', company: { cif: testCifs[2] } });
                const res = await request(app)
                    .get(`/api/deliverynote/pdf/${unsignedDn._id}`)
                    .set(other.authHeader);

                expect(res.statusCode).toBe(404);
            });

            it('Guest A no puede descargar PDF de Guest B (401)', async () => {
                const guestA = await setupUserWithRole('guest', { email: 'guestA_pdf@delivery.com', user: { company: testCompany._id } });
                const guestB = await setupUserWithRole('guest', { email: 'guestB_pdf@delivery.com', user: { company: testCompany._id } });
                const dnB = await createTestDeliveryNoteMaterial(guestB.user._id, testCompany._id, testClient._id, testProject._id);

                const res = await request(app)
                    .get(`/api/deliverynote/pdf/${dnB._id}`)
                    .set(guestA.authHeader);

                expect(res.statusCode).toBe(401);
            });
        });
    });

    describe('5. Borrado de Albaranes (DELETE /api/deliverynote/:id)', () => {
        let unsignedDn, signedDn;

        beforeEach(async () => {
            unsignedDn = await createTestDeliveryNoteMaterial(testUser._id, testCompany._id, testClient._id, testProject._id);
            signedDn = await createTestDeliveryNoteMaterial(testUser._id, testCompany._id, testClient._id, testProject._id, { signed: true });
        });

        describe('Happy Path', () => {
            it('Borrado por propietario', async () => {
                const res = await request(app)
                    .delete(`/api/deliverynote/${unsignedDn._id}`)
                    .set(authHeader);

                expect(res.statusCode).toBe(200);
                expect(await DeliveryNote.findById(unsignedDn._id)).toBeNull();
            });

            it('Admin borra albarán de Guest', async () => {
                const guest = await setupUserWithRole('guest', { email: 'guest5@delivery.com', user: { company: testCompany._id } });
                const guestDn = await createTestDeliveryNoteMaterial(guest.user._id, testCompany._id, testClient._id, testProject._id);

                const res = await request(app)
                    .delete(`/api/deliverynote/${guestDn._id}`)
                    .set(authHeader);

                expect(res.statusCode).toBe(200);
            });
        });

        describe('Unhappy Path / Edge Cases', () => {
            it('Albarán firmado (409)', async () => {
                const res = await request(app)
                    .delete(`/api/deliverynote/${signedDn._id}`)
                    .set(authHeader);

                expect(res.statusCode).toBe(409);
                expect(res.body.code).toBe('DELIVERY_NOTE_SIGNED');
            });

            it('Guest no puede borrar albarán de Admin (401)', async () => {
                const guest = await setupUserWithRole('guest', { email: 'guest6@delivery.com', user: { company: testCompany._id } });

                const res = await request(app)
                    .delete(`/api/deliverynote/${unsignedDn._id}`)
                    .set(guest.authHeader);

                expect(res.statusCode).toBe(401);
            });

            it('Albarán inexistente (404)', async () => {
                const res = await request(app)
                    .delete('/api/deliverynote/000000000000000000000000')
                    .set(authHeader);

                expect(res.statusCode).toBe(404);
            });

            it('Acceso entre empresas (404)', async () => {
                const other = await setupUserAndCompany({ email: 'other@delivery.com', company: { cif: testCifs[2] } });
                const res = await request(app)
                    .delete(`/api/deliverynote/${unsignedDn._id}`)
                    .set(other.authHeader);

                expect(res.statusCode).toBe(404);
            });

            it('Guest A no puede borrar albaran de Guest B (401)', async () => {
                const guestA = await setupUserWithRole('guest', { email: 'guestA_del@delivery.com', user: { company: testCompany._id } });
                const guestB = await setupUserWithRole('guest', { email: 'guestB_del@delivery.com', user: { company: testCompany._id } });
                const dnB = await createTestDeliveryNoteMaterial(guestB.user._id, testCompany._id, testClient._id, testProject._id);

                const res = await request(app)
                    .delete(`/api/deliverynote/${dnB._id}`)
                    .set(guestA.authHeader);

                expect(res.statusCode).toBe(401);
            });
        });
    });
});
