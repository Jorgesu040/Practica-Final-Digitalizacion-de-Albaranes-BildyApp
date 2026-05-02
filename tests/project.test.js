import request from 'supertest';
import app from '../src/app.js';
import Project from '../src/models/project.model.js';
import { connectDB, dropDB, dropCollections } from './setup.js';
import { createTestClient, dummyAddress, createTestProject, testCifs, setupUserAndCompany } from './helpers.js';

beforeAll(async () => {
    await connectDB();
});

afterAll(async () => {
    await dropDB();
});


describe('Project Endpoints', () => {

    let testUser, testCompany, token, authHeader, testClient;

    beforeEach(async () => {
        const setup = await setupUserAndCompany();
        testUser = setup.user;
        testCompany = setup.company;
        token = setup.token;
        authHeader = setup.authHeader;
        testClient = await createTestClient(testUser._id, testCompany._id);
        });

    afterEach(async () => {
        await dropCollections();
    });

    describe('1. Crear Proyecto (POST /api/projects)', () => {
        describe('Happy Path', () => {

            it('Creación exitosa con campos mínimos', async () => {
                const res = await request(app)
                    .post('/api/project')
                    .set(authHeader)
                    .send({
                        client: testClient._id,
                        name: 'Test Project',
                        projectCode: 'TEST-001',
                    });

                expect(res.statusCode).toBe(201);
                expect(res.body.message).toBe('Proyecto creado correctamente');
                expect(res.body.project).toHaveProperty('_id');
                expect(res.body.project.client._id).toBe(testClient._id.toString()); 
                expect(res.body.project.name).toBe('Test Project');
                expect(res.body.project.projectCode).toBe('TEST-001');
                expect(res.body.project.user).toBe(testUser._id.toString());
                expect(res.body.project.company).toBe(testCompany._id.toString());
            });

            it('Creación exitosa con todos los campos', async () => {
                const res = await request(app)
                    .post('/api/project')
                    .set(authHeader)
                    .send({
                        client: testClient._id,
                        name: 'Test Project Completo',
                        projectCode: 'TEST-002',
                        address: dummyAddress,
                        email: 'emailcontacto@proyecto.com',
                        notes: 'Proyecto de prueba'
                    });

                expect(res.statusCode).toBe(201);
                expect(res.body.message).toBe('Proyecto creado correctamente');
                expect(res.body.project).toHaveProperty('_id');
                expect(res.body.project.client._id).toBe(testClient._id.toString());
                expect(res.body.project.name).toBe('Test Project Completo');
                expect(res.body.project.projectCode).toBe('TEST-002');
                expect(res.body.project.user).toBe(testUser._id.toString());
                expect(res.body.project.company).toBe(testCompany._id.toString());
                expect(res.body.project.address).toMatchObject(dummyAddress);
                expect(res.body.project.email).toBe('emailcontacto@proyecto.com');
                expect(res.body.project.notes).toBe('Proyecto de prueba');
            });
            
            // Mismo projectCode pero en empresa distinta, debe permitirse
            it('Unicidad de projectCode entre diferentes empresas', async () => {
                
                // Empresa y cliente B
                const otherSetup = await setupUserAndCompany({
                    email: 'other@bildy.com',
                    company: { cif: testCifs[1] }
                });
                const otherClient = await createTestClient(otherSetup.user._id, otherSetup.company._id, { cif: testCifs[2] });


                const firstRes = await request(app)
                    .post('/api/project')
                    .set(authHeader)
                    .send({ client: testClient._id, name: 'Proyecto A', projectCode: 'SHARED-001' });
                expect(firstRes.statusCode).toBe(201);

                // Ahora lo creamos en la segunda empresa con el mismo código → debe funcionar (409 solo aplica a la MISMA empresa)
                const res = await request(app)
                    .post('/api/project')
                    .set(otherSetup.authHeader)
                    .send({ client: otherClient._id, name: 'Proyecto B', projectCode: 'SHARED-001' });

                expect(res.statusCode).toBe(201);


            });
        });

        describe('Unhappy Paths (Validación)', () => {
            it('Campos obligatorios ausentes (sin client)', async () => {
                const res = await request(app)
                    .post('/api/project')
                    .set(authHeader)
                    .send({ name: 'Proyecto Sin Cliente', projectCode: 'P-001' });

                expect(res.statusCode).toBe(400);
                expect(res.body.error).toBe(true);
                expect(res.body.message).toBe('Error de validación');
            });

            it('Formato de Email inválido', async () => {
                const res = await request(app)
                    .post('/api/project')
                    .set(authHeader)
                    .send({
                        client: testClient._id,
                        name: 'Proyecto Email Mal',
                        projectCode: 'P-002',
                        email: 'esto-no-es-un-email'
                    });

                expect(res.statusCode).toBe(400);
                expect(res.body.error).toBe(true);
            });

            it('Formato de ID de Cliente inválido', async () => {
                const res = await request(app)
                    .post('/api/project')
                    .set(authHeader)
                    .send({
                        client: 'id-que-no-es-objectid',
                        name: 'Proyecto ID Mal',
                        projectCode: 'P-003'
                    });

                expect(res.statusCode).toBe(400);
                expect(res.body.error).toBe(true);
            });

            it('Dirección incompleta', async () => {
                const incompleteAddress = { ...dummyAddress };
                delete incompleteAddress.city;

                const res = await request(app)
                    .post('/api/project')
                    .set(authHeader)
                    .send({
                        client: testClient._id,
                        name: 'Proyecto Dir Mal',
                        projectCode: 'P-004',
                        address: incompleteAddress
                    });

                expect(res.statusCode).toBe(400);
                expect(res.body.error).toBe(true);
            });

            it('Nombre demasiado corto', async () => {
                const res = await request(app)
                    .post('/api/project')
                    .set(authHeader)
                    .send({
                        client: testClient._id,
                        name: 'A', // demasiado corto
                        projectCode: 'P-005'
                    });

                expect(res.statusCode).toBe(400);
                expect(res.body.error).toBe(true);
            });
        });

        describe('Unhappy Paths (Lógica de Negocio y Seguridad)', () => {
            it('Cliente pertenece a otra empresa', async () => {
                //Cliente en otra empresa
                const otherSetup = await setupUserAndCompany({
                    email: 'other2@bildy.com',
                    company: { cif: testCifs[1] }
                });
                const foreignClient = await createTestClient(otherSetup.user._id, otherSetup.company._id, { cif: testCifs[2] });

                const res = await request(app)
                    .post('/api/project')
                    .set(authHeader) // autenticados como testUser
                    .send({
                        client: foreignClient._id, // cliente de otra empresa
                        name: 'Proyecto Ajeno',
                        projectCode: 'P-AJENO'
                    });

                expect(res.statusCode).toBe(404);
                expect(res.body.code).toBe('CLIENT_NOT_FOUND');
            });

            it('Código de proyecto duplicado en la misma empresa', async () => {
                // Creamos el primero
                await request(app)
                    .post('/api/project')
                    .set(authHeader)
                    .send({ client: testClient._id, name: 'Proyecto Original', projectCode: 'DUP-001' });

                // Intentamos crear otro con el mismo código
                const res = await request(app)
                    .post('/api/project')
                    .set(authHeader)
                    .send({ client: testClient._id, name: 'Proyecto Duplicado', projectCode: 'DUP-001' });

                expect(res.statusCode).toBe(409);
                expect(res.body.code).toBe('PROJECT_CODE_ALREADY_EXISTS');
            });

            it('Código de proyecto duplicado con uno archivado', async () => {
                // Creamos y archivamos el primero
                const first = await request(app)
                    .post('/api/project')
                    .set(authHeader)
                    .send({ client: testClient._id, name: 'Proyecto Archivado', projectCode: 'ARC-001' });
                await Project.softDeleteById(first.body.project._id);

                // Intentamos crear otro con el mismo código
                const res = await request(app)
                    .post('/api/project')
                    .set(authHeader)
                    .send({ client: testClient._id, name: 'Proyecto Nuevo', projectCode: 'ARC-001' });

                expect(res.statusCode).toBe(409);
                expect(res.body.code).toBe('PROJECT_CODE_ARCHIVED');
            });
        });
    });

    describe('2. Actualizar Proyecto (PUT /api/project/:id)', () => {
        describe('Happy Path', () => {
            it('Actualización parcial exitosa', async () => {
                const project = await createTestProject(testUser._id, testCompany._id, testClient._id, { name: 'Viejo Nombre', projectCode: 'UPD-001' });
                
                const res = await request(app)
                    .put(`/api/project/${project._id}`)
                    .set(authHeader)
                    .send({ name: 'Nuevo Nombre' });

                expect(res.statusCode).toBe(200);
                expect(res.body.project.name).toBe('Nuevo Nombre');
                expect(res.body.project.projectCode).toBe('UPD-001'); // Intacto
            });

            it('Actualización de dirección y notas', async () => {
                const project = await createTestProject(testUser._id, testCompany._id, testClient._id, { name: 'Proj', projectCode: 'UPD-002' });
                
                const res = await request(app)
                    .put(`/api/project/${project._id}`)
                    .set(authHeader)
                    .send({ address: dummyAddress, notes: 'Nuevas notas' });

                expect(res.statusCode).toBe(200);
                expect(res.body.project.address).toMatchObject(dummyAddress);
                expect(res.body.project.notes).toBe('Nuevas notas');
            });
        });

        describe('Unhappy Paths', () => {
            it('Proyecto no encontrado o de otra empresa', async () => {
                const res = await request(app)
                    .put('/api/project/000000000000000000000000')
                    .set(authHeader)
                    .send({ name: 'Nuevo' });

                expect(res.statusCode).toBe(404);
            });

            it('Intento de actualizar campos protegidos', async () => {
                const project = await createTestProject(testUser._id, testCompany._id, testClient._id, { name: 'Proj', projectCode: 'UPD-003' });
                
                const res = await request(app)
                    .put(`/api/project/${project._id}`)
                    .set(authHeader)
                    .send({ projectCode: 'BABABUI', client: '000000000000000000000000' });

                expect(res.statusCode).toBe(200);
                expect(res.body.project.projectCode).toBe('UPD-003');
                expect(res.body.project.client.toString()).not.toBe('000000000000000000000000');
            });
        });
    });

    describe('3. Listar Proyectos (GET /api/project)', () => {
        const numberOfProjects = 10;
        let defaultLimitNum = 10;
        let defaultPage = 1;
        let totalPages = Math.ceil(numberOfProjects / defaultLimitNum);


        beforeEach(async () => {
            for (let i = 0; i < numberOfProjects; i++) {
                await createTestProject(testUser._id, testCompany._id, testClient._id, { name: `${i % 2 === 0 ? 'Proyecto' : 'Obra'} ${String.fromCharCode(65 + i)}`, projectCode: `P-${i.toString().padStart(3, '0')}` });
            }
        });

        describe('Happy Path', () => {
            it('Listado simple', async () => {
                const res = await request(app)
                    .get('/api/project')
                    .set(authHeader);

                expect(res.statusCode).toBe(200);
                expect(res.body.currentPage).toBe(defaultPage);
                expect(res.body.totalPages).toBe(totalPages);
                expect(res.body.totalItem).toBe(numberOfProjects);
                expect(res.body.projects.length).toBeLessThanOrEqual(defaultLimitNum);
            });

            it('Paginación', async () => {
                const res = await request(app)
                    .get('/api/project?page=2&limit=4')
                    .set(authHeader);

                expect(res.statusCode).toBe(200);
                expect(res.body.currentPage).toBe(2);
                expect(res.body.totalPages).toBe(Math.ceil(numberOfProjects / 4));
                expect(res.body.totalItem).toBe(numberOfProjects);
                expect(res.body.projects.length).toBe(4);
            });

            it('Filtro por nombre único', async () => {
                const res = await request(app)
                    .get('/api/project?name=Proyecto A')
                    .set(authHeader);

                expect(res.statusCode).toBe(200);
                expect(res.body.totalItem).toBe(1);
                expect(res.body.projects[0].name).toBe('Proyecto A');
            });

            it('Filtro por nombre parcial', async () => {
                const res = await request(app)
                    .get('/api/project?name=Obra')
                    .set(authHeader);

                expect(res.statusCode).toBe(200);
                expect(res.body.totalItem).toBe(Math.floor(numberOfProjects / 2));
                res.body.projects.forEach(project => {
                    expect(project.name).toContain('Obra');
                });
            });

            it('Filtro por cliente', async () => {
                const res = await request(app)
                    .get(`/api/project?client=${testClient._id}`)
                    .set(authHeader);

                expect(res.statusCode).toBe(200);
                expect(res.body.totalItem).toBe(numberOfProjects);
            });

            it('Ordenación', async () => {
                const res = await request(app)
                    .get('/api/project?sort=-createdAt')
                    .set(authHeader);

                expect(res.statusCode).toBe(200);
                expect(res.body.projects[0].name).toBe('Obra J'); // El último creado
            });
        });

        describe('Unhappy Paths', () => {
            it('Página negativa', async () => {
                const res = await request(app)
                    .get('/api/project?page=-1')
                    .set(authHeader);

                expect(res.statusCode).toBe(400);
                expect(res.body.error).toBe(true);
                expect(res.body.message).toBe('Error de validación');
            });

            it('Sort inválido', async () => {
                const res = await request(app)
                    .get('/api/project?sort=invalido')
                    .set(authHeader);

                expect(res.statusCode).toBe(400);
                expect(res.body.error).toBe(true);
                expect(res.body.message).toBe('Error de validación');
            });
        });
    });

    describe('4. Obtener Proyecto por ID (GET /api/project/:id)', () => {
        let projectRes;
        
        beforeEach(async () => {
            projectRes = await createTestProject(testUser._id, testCompany._id, testClient._id, { name: 'Proyecto GET ID', projectCode: 'GET-001' });
        });

        describe('Happy Path', () => {
            it('Obtener proyecto existente', async () => {
                const res = await request(app)
                    .get(`/api/project/${projectRes._id}`)
                    .set(authHeader);

                expect(res.statusCode).toBe(200);
                expect(res.body.name).toBe('Proyecto GET ID');
                expect(res.body.projectCode).toBe('GET-001');
                expect(res.body.client.toString()).toBe(testClient._id.toString());
            });
        });

        describe('Unhappy Paths', () => {
            it('ID no encontrado', async () => {
                const fakeId = '000000000000000000000000';
                const res = await request(app)
                    .get(`/api/project/${fakeId}`)
                    .set(authHeader);

                expect(res.statusCode).toBe(404);
                expect(res.body.code).toBe('PROJECT_NOT_FOUND');
            });

            it('Proyecto pertenece a otra empresa', async () => {
                const otherSetup = await setupUserAndCompany({ email: 'other@bildy.com', company: { cif: testCifs[1] } });
                const otherClient = await createTestClient(otherSetup.user._id, otherSetup.company._id, { cif: testCifs[2] });
                const otherProjectRes = await createTestProject(otherSetup.user._id, otherSetup.company._id, otherClient._id, { name: 'Otro', projectCode: 'GET-002' });

                const res = await request(app)
                    .get(`/api/project/${otherProjectRes._id}`)
                    .set(authHeader);

                expect(res.statusCode).toBe(404);
            });

            it('ID con formato inválido', async () => {
                const res = await request(app)
                    .get('/api/project/id_invalido')
                    .set(authHeader);

                expect(res.statusCode).toBe(400);
                expect(res.body.error).toBe(true);
            });
        });
    });

    describe('5. Eliminar Proyecto (DELETE /api/project/:id)', () => {
        describe('Happy Path', () => {
            it('Borrado lógico (Soft Delete)', async () => {
                const project = await createTestProject(testUser._id, testCompany._id, testClient._id, { name: 'Project', projectCode: 'DEL-1' });

                const res = await request(app)
                    .delete(`/api/project/${project._id}?soft=true`)
                    .set(authHeader);

                expect(res.statusCode).toBe(200);
                expect(res.body.soft).toBe(true);
                expect(res.body.message).toBe('Proyecto archivado correctamente');

                const getRes = await request(app).get(`/api/project/${project._id}`).set(authHeader);
                expect(getRes.statusCode).toBe(404);
            });

            it('Borrado físico (Hard Delete)', async () => {
                const project = await createTestProject(testUser._id, testCompany._id, testClient._id, { name: 'Project', projectCode: 'DEL-2' });

                const res = await request(app).delete(`/api/project/${project._id}`).set(authHeader);

                expect(res.statusCode).toBe(200);
                expect(res.body.message).toBe('Proyecto eliminado correctamente');
            });
        });

        describe('Unhappy Paths', () => {
            it('Eliminar proyecto ajeno', async () => {
                // Setup de usuario, empresa y proyecto distintos
                const otherSetup = await setupUserAndCompany({ email: 'other@bildy.com', company: { cif: testCifs[1] } });
                const otherClient = await createTestClient(otherSetup.user._id, otherSetup.company._id, { cif: testCifs[2] });
                const otherProjectRes = await createTestProject(otherSetup.user._id, otherSetup.company._id, otherClient._id, { name: 'Otro', projectCode: 'GET-002' });

                const res = await request(app)
                    .delete(`/api/project/${otherProjectRes._id}`)
                    .set(authHeader);

                expect(res.statusCode).toBe(404);
            });
        });
    });

    describe('6. Restaurar Proyecto (PATCH /api/project/:id/restore)', () => {
        let project;
        beforeEach(async () => {
            project = await createTestProject(testUser._id, testCompany._id, testClient._id, { name: 'Project', projectCode: 'RES-1' });
            await Project.softDeleteById(project._id);
        });
        
        describe('Happy Path', () => {
            it('Restauración exitosa', async () => {

                const res = await request(app).patch(`/api/project/${project._id}/restore`).set(authHeader);

                expect(res.statusCode).toBe(200);
                expect(res.body.message).toBe('Proyecto restaurado correctamente');

                const getRes = await request(app).get(`/api/project/${project._id}`).set(authHeader);
                expect(getRes.statusCode).toBe(200);
            });
        });

        describe('Unhappy Paths', () => {
            it('Restaurar proyecto no archivado', async () => {
                const activeProject = await createTestProject(testUser._id, testCompany._id, testClient._id, { name: 'Active', projectCode: 'ACTIVE-1' });
                const res = await request(app).patch(`/api/project/${activeProject._id}/restore`).set(authHeader);

                expect(res.statusCode).toBe(404);
                expect(res.body.code).toBe('PROJECT_NOT_FOUND_OR_NOT_ARCHIVED');
            });

            it('ID no encontrado', async () => {
                const res = await request(app).patch(`/api/project/000000000000000000000000/restore`).set(authHeader);

                expect(res.statusCode).toBe(404);
                expect(res.body.code).toBe('PROJECT_NOT_FOUND_OR_NOT_ARCHIVED');
            });
        });
    });

    describe('7. Proyectos Archivados (GET /api/project/archived)', () => {
        let project;
        beforeEach(async () => {
            project = await createTestProject(testUser._id, testCompany._id, testClient._id, { name: 'Project', projectCode: 'ARC-1' });
            await createTestProject(testUser._id, testCompany._id, testClient._id, { name: 'Project', projectCode: 'ARC-2' });
            await Project.softDeleteById(project._id);
        });

        describe('Happy Path', () => {
            it('Listar archivados', async () => {
                const res = await request(app)
                    .get('/api/project/archived')
                    .set(authHeader);

                expect(res.status).toBe(200);
                expect(res.body.projects.length).toBe(1);
                expect(res.body.totalItem).toBe(1);
                expect(res.body.totalPages).toBe(1);
                expect(res.body.currentPage).toBe(1);
                expect(res.body.projects[0]._id).toBe(project._id.toString());
            });
        });
    });

    describe('8. Edge Cases', () => {
        it('Trimming de espacios', async () => {
            const res = await request(app)
                .post('/api/project')
                .set(authHeader)
                .send({ client: testClient._id, name: '  Trim Me  ', projectCode: '  TRM-01  ' });

            expect(res.statusCode).toBe(201);
            expect(res.body.project.name).toBe('Trim Me');
            expect(res.body.project.projectCode).toBe('TRM-01');
        });

    });
});
