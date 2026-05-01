import jwt from 'jsonwebtoken';
import User from '../src/models/user.model.js';
import Company from '../src/models/company.model.js';
import Client from '../src/models/client.model.js';
import Project from '../src/models/project.model.js';
import DeliveryNote from '../src/models/deliveryNote.model.js';

// Dirección base obligatoria para varios modelos
export const dummyAddress = {
    street: '(Fr)U-Tad',
    number: '123',
    postal: '28000',
    city: 'Madrid',
    province: 'Madrid'
};

// NIFs validos para tests
export const testNifs = [
    '00000000T',
    '00000001R',
    '00000002W',
    '00000003A',
    '00000004G',
    '00000005M',
    '00000006Y',
    '00000007F',
    '00000008P',
    '00000009D',
    '00000010X',
    '00000011B'
];

// CIFs validos para tests
export const testCifs = [
    'B00000018',
    'B00000026',
    'B00000034',
    'B00000042',
    'B00000059',
    'B00000067',
    'B00000075',
    'B00000083',
    'B00000091',
    'B00000109',
    'B00000117',
    'B00000125',
    'B00000133'
];

/**
 * Genera un token JWT válido para los tests.
 */
export const generateTestToken = (userId, role = 'guest') => {
    const secret = process.env.JWT_SECRET || 'test_secret_key_12345';
    return jwt.sign(
        { _id: userId, role },
        secret,
        { expiresIn: '1h' }
    );
};

/**
 * Cabecera Authorization lista para requests.
 */
export const createAuthHeader = (token) => ({
    Authorization: `Bearer ${token}`
});

/**
 * Crea un usuario de prueba con rol y devuelve token.
 */
export const setupUserWithRole = async (role = 'guest', overrides = {}) => {
    const user = await User.create({
        email: overrides.email || 'test@bildy.com',
        password: 'Password123!',
        name: 'Test User',
        lastName: 'User Surnames',
        role,
        status: 'verified',
        address: dummyAddress,
        ...overrides.user
    });

    const token = generateTestToken(user._id, user.role);

    return { user, token, authHeader: createAuthHeader(token) };
};

/**
 * Crea un usuario su compañía base en la base de datos de pruebas.
 * Retorna el usuario, la compañía y un token JWT listo para usar en las cabeceras.
 */
export const setupUserAndCompany = async (overrides = {}) => {
    const user = await User.create({
        email: overrides.email || 'test@bildy.com',
        password: 'Password123!', 
        name: 'Test User',
        lastName: 'User Surnames',
        role: 'admin',
        status: 'verified',
        address: dummyAddress,
        ...overrides.user
    });

    const company = await Company.create({
        owner: user._id,
        name: 'Bildy Test Company',
        cif: testCifs[0],
        address: dummyAddress,
        ...overrides.company
    });

    // Simulamos la relación
    if (!user.company) {
        user.company = company._id;
        await user.save();
    }

    const token = generateTestToken(user._id, user.role);

    return { user, company, token, authHeader: createAuthHeader(token) };
};

/**
 * Crea un cliente asociado a un usuario y una compañía.
 */
export const createTestClient = async (userId, companyId, overrides = {}) => {
    return await Client.create({
        user: userId,
        company: companyId,
        name: 'Cliente de Prueba',
        cif: testCifs[0],
        email: 'cliente@prueba.com',
        address: dummyAddress,
        ...overrides
    });
};

/**
 * Crea un proyecto asociado a un cliente.
 */
export const createTestProject = async (userId, companyId, clientId, overrides = {}) => {
    return await Project.create({
        user: userId,
        company: companyId,
        client: clientId,
        name: 'Proyecto Central',
        projectCode: 'PROJ-001',
        address: dummyAddress,
        ...overrides
    });
};

/**
 * Crea un albarán de tipo 'material'.
 */
export const createTestDeliveryNoteMaterial = async (userId, companyId, clientId, projectId, overrides = {}) => {
    return await DeliveryNote.create({
        user: userId,
        company: companyId,
        client: clientId,
        project: projectId,
        format: 'material',
        description: 'Entrega de 100 sacos de cemento',
        workDate: new Date(),
        material: 'Cemento Portland',
        quantity: 100,
        unit: 'Sacos',
        ...overrides
    });
};

/**
 * Crea un albarán de tipo 'hours' (horas de trabajo).
 */
export const createTestDeliveryNoteHours = async (userId, companyId, clientId, projectId, overrides = {}) => {
    return await DeliveryNote.create({
        user: userId,
        company: companyId,
        client: clientId,
        project: projectId,
        format: 'hours',
        description: 'Jornada de albañilería',
        workDate: new Date(),
        hours: 8,
        workers: [
            { name: 'Juan Pérez', hours: 4 },
            { name: 'Ana Gómez', hours: 4 }
        ],
        ...overrides
    });
};
