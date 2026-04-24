import { version } from 'mongoose'
import swaggerJsdoc from 'swagger-jsdoc'
import { de } from 'zod/v4/locales';

const options = {
    definition: {
        openapi: '3.0.3',
        info: {
            info: 'API DOCS: BildyApp: API REST',
            version: '1.0.0',
            description: 'Backend de BildyApp: API REST profesional (Node.js/Express) para gestión de albaranes. Incluye autenticación, onboarding y administración de cuentas. Implementa lógica de negocio (clientes, proyectos, albaranes), notificaciones en tiempo real, subida de archivos (Cloudinary/R2), testing automatizado y despliegue con Docker.',
            license: {
                name: 'MIT',
                url: '<https://spdx.org/licenses/MIT.html>'
            },
            contact: {
                name: 'Jorgesu040',
                url: '<https://github.com/Jorgesu040>'
            }
        }
    },
    servers: [
        {
            url: '<http://localhost:3000>',
            description: 'Servidor de desarrollo de Bildy App Backend'

        }
    ],
    components: {
        securitySchemes: {
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT'
            }
        },
        schemas: {
            // reusable.validator.js
            Email: { type: 'string', format: 'email', maxLength: 254 },
            Password: { type: 'string', format: 'password', minLength: 8, description: 'Mínimo 8 caracteres, 1 mayúscula, 1 minúscula, 1 número' },
            Name: { type: 'string', minLength: 2, maxLength: 99 },
            LastName: { type: 'string', minLength: 2, maxLength: 99 },
            NIF: { type: 'string', minLength: 9, maxLength: 9, pattern: '^\\d{8}[A-Z]$' },
            CIF: { type: 'string', minLength: 9, maxLength: 9, pattern: '^[ABCDEFGHJNPQRSUVW]\\d{7}[0-9A-J]$' },
            CifOrNif: { 
                oneOf: [
                    { $ref: '#/components/schemas/CIF' },
                    { $ref: '#/components/schemas/NIF' }
                ],
                description: 'CIF o NIF válido'
            },
            ObjectId: { type: 'string', pattern: '^[0-9a-fA-F]{24}$', description: 'ID de MongoDB válido' },
            Address: {
                type: 'object',
                required: ['street', 'number', 'postal', 'city', 'province'],
                properties: {
                    street: { type: 'string', description: 'Calle' },
                    number: { type: 'string', description: 'Número' },
                    postal: { type: 'string', description: 'Código postal' },
                    city: { type: 'string', description: 'Ciudad' },
                    province: { type: 'string', description: 'Provincia' }
                }
            },

            // USUARIOS Y AUTENTICACIÓN (user.validator.js)
            Register: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                    email: { $ref: '#/components/schemas/Email' },
                    password: { $ref: '#/components/schemas/Password' }
                }
            },
            Login: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                    email: { $ref: '#/components/schemas/Email' },
                    password: { $ref: '#/components/schemas/Password' }
                }
            },
            EmailValidation: {
                type: 'object',
                required: ['code'],
                properties: {
                    code: { type: 'string', description: 'Código de 6 dígitos', pattern: '^\\d{6}$' }
                }
            },
            OnboardingUser: {
                type: 'object',
                required: ['name', 'lastName', 'nif', 'address'],
                properties: {
                    name: { $ref: '#/components/schemas/Name' },
                    lastName: { $ref: '#/components/schemas/LastName' },
                    nif: { $ref: '#/components/schemas/NIF' },
                    address: { $ref: '#/components/schemas/Address' }
                }
            },
            InviteUser: {
                type: 'object',
                required: ['email', 'password', 'name', 'lastName', 'nif'],
                properties: {
                    email: { $ref: '#/components/schemas/Email' },
                    password: { $ref: '#/components/schemas/Password' },
                    name: { $ref: '#/components/schemas/Name' },
                    lastName: { $ref: '#/components/schemas/LastName' },
                    nif: { $ref: '#/components/schemas/NIF' }
                }
            },
            CompanyData: {
                type: 'object',
                required: ['isFreelance'],
                properties: {
                    isFreelance: { type: 'boolean', description: 'Indica si es autónomo (true) o empresa (false)' },
                    name: { $ref: '#/components/schemas/Name' },
                    cif: { $ref: '#/components/schemas/CIF' },
                    address: { $ref: '#/components/schemas/Address' }
                }
            },
            NewPassword: {
                type: 'object',
                required: ['currentPassword', 'newPassword'],
                properties: {
                    currentPassword: { $ref: '#/components/schemas/Password' },
                    newPassword: { $ref: '#/components/schemas/Password' }
                }
            },
            RefreshToken: {
                type: 'object',
                required: ['refreshToken'],
                properties: {
                    refreshToken: { type: 'string', description: 'Token de refresco' }
                }
            },

            // CLIENTES (client.validator.js)
            CreateClient: {
                type: 'object',
                required: ['name', 'cif'],
                properties: {
                    name: { $ref: '#/components/schemas/Name' },
                    cif: { $ref: '#/components/schemas/CifOrNif' },
                    email: { $ref: '#/components/schemas/Email' },
                    phone: { type: 'string' },
                    address: { $ref: '#/components/schemas/Address' }
                }
            },
            UpdateClient: {
                type: 'object',
                properties: {
                    name: { $ref: '#/components/schemas/Name' },
                    email: { $ref: '#/components/schemas/Email' },
                    phone: { type: 'string' },
                    address: { $ref: '#/components/schemas/Address' }
                }
            },

            // PROYECTOS (project.validator.js)
            CreateProject: {
                type: 'object',
                required: ['name', 'client', 'projectCode'],
                properties: {
                    name: { $ref: '#/components/schemas/Name' },
                    client: { $ref: '#/components/schemas/ObjectId' },
                    projectCode: { type: 'string' },
                    email: { $ref: '#/components/schemas/Email' },
                    address: { $ref: '#/components/schemas/Address' },
                    notes: { type: 'string' }
                }
            },
            UpdateProject: {
                type: 'object',
                properties: {
                    name: { $ref: '#/components/schemas/Name' },
                    email: { $ref: '#/components/schemas/Email' },
                    address: { $ref: '#/components/schemas/Address' },
                    notes: { type: 'string' }
                }
            },

            // ALBARANES (deliverynote.validator.js)
            Worker: {
                type: 'object',
                required: ['name', 'hours'],
                properties: {
                    name: { type: 'string' },
                    hours: { type: 'number', minimum: 0, exclusiveMinimum: true }
                }
            },
            CreateDeliveryNote: {
                type: 'object',
                required: ['project', 'workDate', 'description', 'format'],
                properties: {
                    project: { $ref: '#/components/schemas/ObjectId' },
                    workDate: { type: 'string', format: 'date-time' },
                    description: { type: 'string' },
                    format: { type: 'string', enum: ['material', 'hours'] },
                    // Campos formato material 
                    material: { type: 'string', description: 'Requerido si format es "material"' },
                    quantity: { type: 'number', description: 'Requerido si format es "material"', minimum: 0, exclusiveMinimum: true },
                    unit: { type: 'string', description: 'Requerido si format es "material"' },
                    // Campos formato hours
                    hours: { type: 'number', description: 'Requerido si format es "hours"', minimum: 0, exclusiveMinimum: true },
                    workers: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/Worker' },
                        description: 'Requerido si format es "hours"'
                    }
                }
            },
            // Formato de respuesta de cuando sucede un error:
            Error: {
                type: 'object',
                properties: {
                    error: {type : 'boolean', example: true},
                    message: {type: 'string', example: 'Descripción del error'}
                }
            }
        }
    },
    apis: ['./src/routes/*.js']
};

export default swaggerJsdoc(options)