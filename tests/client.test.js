import request from 'supertest';
import app from '../src/app.js';
import { connectDB, dropDB, dropCollections } from './setup.js';
import { setupUserAndCompany, createTestClient, dummyAddress, testCifs, testNifs } from './helpers.js';
import Client from '../src/models/client.model.js';

beforeAll(async () => {
    await connectDB();
});

afterAll(async () => {
    await dropDB();
});


describe('Client Endpoints', () => {
    let testUser, testCompany, token, authHeader;

    beforeEach(async () => {
        const setup = await setupUserAndCompany();
        testUser = setup.user;
        testCompany = setup.company;
        token = setup.token;
        authHeader = setup.authHeader;
    });

    afterEach(async () => {
        await dropCollections();
    });

    describe('1. Crear Cliente (POST /api/client)', () => {
        describe('Happy Path', () => {
            it('Registro mínimo', async () => {
                const res = await request(app)
                    .post('/api/client')
                    .set(authHeader)
                    .send({
                        name: 'Cliente Mínimo',
                        cif: testCifs[1],
                    });

                expect(res.status).toBe(201);
                expect(res.body.message).toBe('Cliente creado correctamente');
                expect(res.body.client).toHaveProperty('_id');
                expect(res.body.client.name).toBe('Cliente Mínimo');
                expect(res.body.client.user.toString()).toBe(testUser._id.toString());
                expect(res.body.client.company.toString()).toBe(testCompany._id.toString());
            });

            it('Registro completo', async () => {
                const res = await request(app)
                    .post('/api/client')
                    .set(authHeader)
                    .send({
                        name: 'Cliente Completo',
                        cif: testCifs[1],
                        email: 'contacto@cliente.com',
                        phone: '600123456',
                        address: dummyAddress
                    });

                expect(res.status).toBe(201);
                expect(res.body.client.address).toMatchObject(dummyAddress);
                expect(res.body.client.email).toBe('contacto@cliente.com');
                expect(res.body.client.phone).toBe('600123456');
            });

            it('Registro con NIF', async () => {
                const res = await request(app)
                    .post('/api/client')
                    .set(authHeader)
                    .send({
                        name: 'Cliente Autónomo',
                        cif: testNifs[0],
                        email: 'autonomo@cliente.com',
                        address: dummyAddress
                    });

                expect(res.status).toBe(201);
                expect(res.body.client.cif).toBe(testNifs[0]);
            });

        });

        describe('Unhappy Paths (Validación)', () => {
            it('Nombre muy corto', async () => {
                const res = await request(app)
                    .post('/api/client')
                    .set(authHeader)
                    .send({
                        name: '', // Inválido
                        cif: testCifs[1],
                        address: dummyAddress
                    });

                expect(res.status).toBe(400);
            });

            it('CIF/NIF inválido', async () => {
                const res = await request(app)
                    .post('/api/client')
                    .set(authHeader)
                    .send({
                        name: 'Test CIF/NIF',
                        cif: '123', // Inválido
                        address: dummyAddress
                    });

                expect(res.status).toBe(400);
            });

            it('Email inválido', async () => {
                const res = await request(app)
                    .post('/api/client')
                    .set(authHeader)
                    .send({
                        name: 'Test Email',
                        cif: testCifs[1],
                        email: 'correo-no-valido',
                        address: dummyAddress
                    });

                expect(res.status).toBe(400);
            });

            it('Dirección incompleta', async () => {
                const incompleteAddress = { ...dummyAddress };
                delete incompleteAddress.city;

                const res = await request(app)
                    .post('/api/client')
                    .set(authHeader)
                    .send({
                        name: 'Test Dir',
                        cif: testCifs[1],
                        address: incompleteAddress
                    });

                expect(res.status).toBe(400);
            });

        });

        describe('Conflictos y Edge Cases', () => {
            it('CIF duplicado activo', async () => {
                await createTestClient(testUser._id, testCompany._id, { cif: testCifs[1] });

                const res = await request(app)
                    .post('/api/client')
                    .set(authHeader)
                    .send({
                        name: 'Otro Cliente',
                        cif: testCifs[1],
                        address: dummyAddress
                    });


                expect(res.status).toBe(409);
                expect(res.body.code).toBe('CLIENT_CIF_ALREADY_EXISTS');
            });
            it('CIF/NIF duplicado archivado', async () => {
                const client = await createTestClient(testUser._id, testCompany._id, { cif: testCifs[1] });
                // Lo archivamos manualmente
                await Client.softDeleteById(client._id);

                const res = await request(app)
                    .post('/api/client')
                    .set(authHeader)
                    .send({
                        name: 'Cliente Nuevo',
                        cif: testCifs[1],
                        address: dummyAddress
                    });

                expect(res.status).toBe(409);
                expect(res.body.code).toBe('CLIENT_CIF_ARCHIVED');
            });
        });
    });

    describe('2. Actualizar Cliente (PUT /api/client/:id)', () => {
        let client;
        beforeEach(async () => {
            client = await createTestClient(testUser._id, testCompany._id, { cif: testCifs[1] });
        });

        describe('Happy Path', () => {
            it('Actualización parcial', async () => {
                const res = await request(app)
                    .put(`/api/client/${client._id}`)
                    .set(authHeader)
                    .send({
                        name: 'Nombre Actualizado'
                    });

                expect(res.status).toBe(200);
                expect(res.body.client.name).toBe('Nombre Actualizado');
            });

            it('Actualización completa', async () => {
                const res = await request(app)
                    .put(`/api/client/${client._id}`)
                    .set(authHeader)
                    .send({
                        name: 'Cliente Completo',
                        email: 'cliente.completo@example.com',
                        address: dummyAddress
                    });

                expect(res.status).toBe(200);
                expect(res.body.client.name).toBe('Cliente Completo');
                expect(res.body.client.email).toBe('cliente.completo@example.com');
                expect(res.body.client.address).toMatchObject(dummyAddress);
            });
        });

        describe('Unhappy Paths', () => {
            it('ID inexistente', async () => {
                const fakeId = 'invalid_id';
                const res = await request(app)
                    .put(`/api/client/${fakeId}`)
                    .set(authHeader)
                    .send({ name: 'Test' });

                expect(res.status).toBe(400);
                expect(res.body.error).toBe(true);
                expect(res.body.message).toBe('Error de validación');
            });

            it('ID no encontrado', async () => {
                const fakeId = '000000000000000000000000';
                const res = await request(app)
                    .put(`/api/client/${fakeId}`)
                    .set(authHeader)
                    .send({ name: 'Test' });

                expect(res.status).toBe(404);
                expect(res.body.code).toBe('CLIENT_NOT_FOUND');
            });

            it('Body vacío', async () => {
                const res = await request(app)
                    .put(`/api/client/${client._id}`)
                    .set(authHeader)
                    .send({});

                // Depende de cómo esté tu validador, si requiere al menos un campo o si simplemente no hace nada
                expect([200, 400]).toContain(res.status);
            });
        });
    });

    describe('3. Listar Clientes (GET /api/client)', () => {
        const numberOfClients = testCifs.length; // Para probar paginación y filtros
        let defualtLimitNum = 10;
        let defaultPage = 1;
        let totalPages = Math.ceil(numberOfClients / defualtLimitNum);

        beforeEach(async () => {
            for (let i = 0; i < numberOfClients; i++) {
                await createTestClient(testUser._id, testCompany._id, {
                    name: `${i % 2 === 0 ? 'Cliente' : 'Empresa'} ${String.fromCharCode(65 + i)}`,
                    cif: testCifs[i]
                });
            }
        });

        describe('Happy Path', () => {
            it('Listado simple', async () => {
                const res = await request(app)
                    .get('/api/client')
                    .set(authHeader);

                expect(res.status).toBe(200);
                expect(res.body.currentPage).toBe(defaultPage);
                expect(res.body.totalPages).toBe(totalPages);
                expect(res.body.totalItem).toBe(numberOfClients);
                expect(res.body.clients.length).toBeLessThanOrEqual(defualtLimitNum);
            });

            it('Paginación', async () => {
                const res = await request(app)
                    .get('/api/client?page=2&limit=2')
                    .set(authHeader);

                expect(res.status).toBe(200);
                expect(res.body.currentPage).toBe(2);
                expect(res.body.totalPages).toBe(Math.ceil(numberOfClients / 2));
                expect(res.body.totalItem).toBe(numberOfClients);
                expect(res.body.clients.length).toBe(2);
            });

            it('Filtro por nombre unico', async () => {
                const res = await request(app)
                    .get('/api/client?name=Cliente A')
                    .set(authHeader);

                expect(res.status).toBe(200);
                expect(res.body.totalItem).toBe(1);
                expect(res.body.clients[0].name).toBe('Cliente A');
            });

            it('Filtro por nombre parcial', async () => {
                const res = await request(app)
                    .get('/api/client?name=Empresa')
                    .set(authHeader);

                expect(res.status).toBe(200);
                expect(res.body.totalItem).toBe(Math.floor(numberOfClients / 2));
                res.body.clients.forEach(client => {
                    expect(client.name).toContain('Empresa');
                });


            });

            it('Ordenación', async () => {
                const res = await request(app)
                    .get('/api/client?sort=-createdAt')
                    .set(authHeader);

                expect(res.status).toBe(200);
                expect(res.body.clients[0].name).toBe('Cliente M'); // El ultimo creado
            });
        });

        describe('Unhappy Paths', () => {
            it('Página negativa', async () => {
                const res = await request(app)
                    .get('/api/client?page=-1')
                    .set(authHeader);

                expect(res.status).toBe(400);
                expect(res.body.error).toBe(true);
                expect(res.body.message).toBe('Error de validación');
            });

            it('Sort inválido', async () => {
                const res = await request(app)
                    .get('/api/client?sort=bababui')
                    .set(authHeader);

                expect(res.status).toBe(400);
                expect(res.body.error).toBe(true);
                expect(res.body.message).toBe('Error de validación');
            });

        });
    });

    describe('4. Obtener por ID (GET /api/client/:id)', () => {
        let client;
        beforeEach(async () => {
            client = await createTestClient(testUser._id, testCompany._id, { cif: testCifs[1] });
        });

        describe('Happy Path', () => {
            it('ID válido', async () => {
                const res = await request(app)
                    .get(`/api/client/${client._id}`)
                    .set(authHeader);

                expect(res.status).toBe(200);
                expect(res.body._id).toBe(client._id.toString());
            });
        });

        describe('Unhappy Paths', () => {
            it('ID no encontrado', async () => {
                const fakeId = '000000000000000000000000';
                const res = await request(app)
                    .get(`/api/client/${fakeId}`)
                    .set(authHeader);

                expect(res.status).toBe(404);
            });
        });
    });

    describe('5. Archivar y Eliminar (DELETE /api/client/:id)', () => {
        let client;
        beforeEach(async () => {
            client = await createTestClient(testUser._id, testCompany._id, { cif: testCifs[1] });
        });

        describe('Happy Path (Archivado / Soft Delete)', () => {
            it('Archivar cliente', async () => {
                const res = await request(app)
                    .delete(`/api/client/${client._id}?soft=true`)
                    .set(authHeader);

                expect(res.status).toBe(200);
                expect(res.body.message).toBe('Cliente archivado correctamente');
                expect(res.body.soft).toBe(true);

                // Verificar que no sale en el get normal
                const getRes = await request(app)
                    .get(`/api/client/${client._id}`)
                    .set(authHeader);

                // Buscamos el cliente directamente 
                const [archivedClient] = await Client.findDeleted({ _id: client._id });
                expect(archivedClient).toBeTruthy();
                expect(archivedClient.deleted).toBe(true);
                expect(getRes.status).toBe(404); // Ya no se encuentra porque está borrado lógicamente
            });
        });

        describe('Happy Path (Eliminación Permanente / Hard Delete)', () => {
            it('Borrar definitivo', async () => {
                const res = await request(app)
                    .delete(`/api/client/${client._id}`)
                    .set(authHeader);

                expect(res.status).toBe(200);
                expect(res.body.message).toBe('Cliente eliminado correctamente');
                expect(res.body.soft).toBeFalsy();

                // Comprobar en base de datos si existe o está nulo
                const exists = await Client.findWithDeleted({ _id: client._id });

                expect(exists).toHaveLength(0); // Debería ser vacio porque se borro permanentemente
            });
        });

        describe('Unhappy Paths', () => {
            it('ID no encontrado', async () => {
                const fakeId = '000000000000000000000000';
                const res = await request(app)
                    .delete(`/api/client/${fakeId}`)
                    .set(authHeader);

                expect(res.status).toBe(404);
            });
        });
    });

    describe('6. Restaurar Cliente (PATCH /api/client/:id/restore)', () => {
        let client;
        beforeEach(async () => {
            client = await createTestClient(testUser._id, testCompany._id, { cif: testCifs[1] });
            // Lo archivamos manualmente
            await Client.softDeleteById(client._id);
        });

        describe('Happy Path', () => {
            it('Restaurar archivado', async () => {
                const res = await request(app)
                    .patch(`/api/client/${client._id}/restore`)
                    .set(authHeader);

                expect(res.status).toBe(200);

                // Comprobamos que vuelve a aparecer en la búsqueda normal
                const getRes = await request(app)
                    .get(`/api/client/${client._id}`)
                    .set(authHeader);
                expect(getRes.status).toBe(200);
            });
        });

        describe('Unhappy Paths', () => {
            it('ID no encontrado', async () => {
                const fakeId = '000000000000000000000000';
                const res = await request(app)
                    .patch(`/api/client/${fakeId}/restore`)
                    .set(authHeader);

                expect(res.status).toBe(404);
                expect(res.body.code).toBe('CLIENT_NOT_FOUND_OR_NOT_ARCHIVED');
            });
        });
    });

    describe('7. Clientes Archivados (GET /api/client/archived)', () => {
        let client;
        beforeEach(async () => {
            client = await createTestClient(testUser._id, testCompany._id, { cif: testCifs[1] });
            await createTestClient(testUser._id, testCompany._id, { cif: testCifs[2] });
            // Lo archivamos
            await Client.softDeleteById(client._id);
        });

        describe('Happy Path', () => {
            it('Listar archivados', async () => {
                const res = await request(app)
                    .get('/api/client/archived')
                    .set(authHeader);

                expect(res.status).toBe(200);
                expect(res.body.clients.length).toBe(1);
                expect(res.body.totalItem).toBe(1);
                expect(res.body.totalPages).toBe(1);
                expect(res.body.currentPage).toBe(1);
                expect(res.body.clients[0]._id).toBe(client._id.toString());
            });
        });
    });

});
