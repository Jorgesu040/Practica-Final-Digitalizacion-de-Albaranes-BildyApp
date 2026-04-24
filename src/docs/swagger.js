import { version } from 'mongoose'
import swaggerJsdoc from 'swagger-jsdoc'
import { de } from 'zod/v4/locales';

const options = {
    definition: {
        openapi: '3.0.3',
        info: {
            title: 'API DOCS: BildyApp: API REST',
            version: '1.0.0',
            description: 'Backend de BildyApp: API REST profesional (Node.js/Express) para gestión de albaranes. Incluye autenticación, onboarding y administración de cuentas. Implementa lógica de negocio (clientes, proyectos, albaranes), notificaciones en tiempo real, subida de archivos (Cloudinary/R2), testing automatizado y despliegue con Docker.',
            license: {
                name: 'MIT',
                url: 'https://spdx.org/licenses/MIT.html'
            },
            contact: {
                name: 'Jorgesu040',
                url: 'https://github.com/Jorgesu040'
            }
        },
        servers: [
            {
                url: 'http://localhost:3000',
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
                Email: { 
                    type: 'string', 
                    format: 'email', 
                    maxLength: 254, 
                    example: 'usuario@example.com' 
                },
                Password: { 
                    type: 'string', 
                    format: 'password', 
                    minLength: 8, 
                    description: 'Mínimo 8 caracteres, 1 mayúscula, 1 minúscula, 1 número',
                    example: 'Password123'
                },
                Name: { 
                    type: 'string', 
                    minLength: 2, 
                    maxLength: 99, 
                    example: 'Juan' 
                },
                LastName: { 
                    type: 'string', 
                    minLength: 2, 
                    maxLength: 99, 
                    example: 'Pérez' 
                },
                NIF: { 
                    type: 'string', 
                    minLength: 9, 
                    maxLength: 9, 
                    pattern: '^\\d{8}[A-Z]$',
                    example: '12345678Z'
                },
                CIF: { 
                    type: 'string', 
                    minLength: 9, 
                    maxLength: 9, 
                    pattern: '^[ABCDEFGHJNPQRSUVW]\\d{7}[0-9A-J]$',
                    example: 'B12345674'
                },
                CifOrNif: { 
                    oneOf: [
                        { $ref: '#/components/schemas/CIF' },
                        { $ref: '#/components/schemas/NIF' }
                    ],
                    description: 'CIF o NIF válido',
                    example: 'B12345674'
                },
                ObjectId: { 
                    type: 'string', 
                    pattern: '^[0-9a-fA-F]{24}$', 
                    description: 'ID de MongoDB válido',
                    example: '64f1a2b3c4d5e6f7a8b9c0d1'
                },
                Address: {
                    type: 'object',
                    required: ['street', 'number', 'postal', 'city', 'province'],
                    properties: {
                        street: { type: 'string', description: 'Calle', example: 'Calle Mayor' },
                        number: { type: 'string', description: 'Número', example: '10' },
                        postal: { type: 'string', description: 'Código postal', example: '28001' },
                        city: { type: 'string', description: 'Ciudad', example: 'Madrid' },
                        province: { type: 'string', description: 'Provincia', example: 'Madrid' }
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
                        code: { 
                            type: 'string', 
                            description: 'Código de 6 dígitos', 
                            pattern: '^\\d{6}$',
                            example: '123456'
                        }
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
                        isFreelance: { type: 'boolean', description: 'Indica si es autónomo (true) o empresa (false)', example: false },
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
                        newPassword: { 
                            $ref: '#/components/schemas/Password',
                            example: 'NewPassword123'
                        }
                    }
                },
                RefreshToken: {
                    type: 'object',
                    required: ['refreshToken'],
                    properties: {
                        refreshToken: { 
                            type: 'string', 
                            description: 'Token de refresco',
                            example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
                        }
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
                        phone: { type: 'string', example: '600123456' },
                        address: { $ref: '#/components/schemas/Address' }
                    }
                },
                UpdateClient: {
                    type: 'object',
                    properties: {
                        name: { $ref: '#/components/schemas/Name' },
                        email: { $ref: '#/components/schemas/Email' },
                        phone: { type: 'string', example: '600123456' },
                        address: { $ref: '#/components/schemas/Address' }
                    }
                },

                // PROYECTOS (project.validator.js)
                CreateProject: {
                    type: 'object',
                    required: ['name', 'client', 'projectCode'],
                    properties: {
                        name: { $ref: '#/components/schemas/Name', example: 'Proyecto Reforma' },
                        client: { $ref: '#/components/schemas/ObjectId' },
                        projectCode: { type: 'string', example: 'PRJ-2024-001' },
                        email: { $ref: '#/components/schemas/Email' },
                        address: { $ref: '#/components/schemas/Address' },
                        notes: { type: 'string', example: 'Notas adicionales sobre el proyecto' }
                    }
                },
                UpdateProject: {
                    type: 'object',
                    properties: {
                        name: { $ref: '#/components/schemas/Name' },
                        email: { $ref: '#/components/schemas/Email' },
                        address: { $ref: '#/components/schemas/Address' },
                        notes: { type: 'string', example: 'Notas actualizadas' }
                    }
                },

                // ALBARANES (deliverynote.validator.js)
                Worker: {
                    type: 'object',
                    required: ['name', 'hours'],
                    properties: {
                        name: { type: 'string', example: 'Juan Trabajador' },
                        hours: { type: 'number', minimum: 0, exclusiveMinimum: true, example: 8 }
                    }
                },
                CreateDeliveryNote: {
                    type: 'object',
                    required: ['project', 'workDate', 'description', 'format'],
                    properties: {
                        project: { $ref: '#/components/schemas/ObjectId' },
                        workDate: { type: 'string', format: 'date-time', example: '2024-10-27T10:00:00Z' },
                        description: { type: 'string', example: 'Instalación de tuberías' },
                        format: { type: 'string', enum: ['material', 'hours'], example: 'hours' },
                        // Campos formato material 
                        material: { type: 'string', description: 'Requerido si format es "material"', example: 'Tubería PVC' },
                        quantity: { type: 'number', description: 'Requerido si format es "material"', minimum: 0, exclusiveMinimum: true, example: 5 },
                        unit: { type: 'string', description: 'Requerido si format es "material"', example: 'metros' },
                        // Campos formato hours
                        hours: { type: 'number', description: 'Requerido si format es "hours"', minimum: 0, exclusiveMinimum: true, example: 16 },
                        workers: {
                            type: 'array',
                            items: { $ref: '#/components/schemas/Worker' },
                            description: 'Requerido si format es "hours"',
                            example: [{ name: 'Juan Trabajador', hours: 8 }, { name: 'Maria Obrera', hours: 8 }]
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
        }
    },
    apis: ['./src/routes/*.js']
};

export default swaggerJsdoc(options)