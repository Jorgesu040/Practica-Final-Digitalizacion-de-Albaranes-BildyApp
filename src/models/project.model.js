import mongoose from 'mongoose'
import address from "./address.model.js";
import {softDeletePlugin} from "../plugins/softDelete.plugin.js";

const projectSchema = new mongoose.Schema(
    {
        // Usuario que lo creó
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },
        // Compañía a la que pertenece
        company: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Company',
            required: true
        },
        // Cliente asociado
        client: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Client',
            required: true
        },

        // Nombre del proyecto
        name: {
            type: String,
            trim: true,
            required: true
        },
        // Código interno único por empresa
        projectCode: {
            type: String,
            trim: true,
            required: true
        },
        address,
        // Email de contacto del proyecto
        email: {
            type: String,
            lowercase: true,
            trim: true,
            match: [/^\S+@\S+\.\S+$/, 'Email no válido'],
            maxlength: [254, 'El email no puede exceder 254 caracteres']
        },
        // Notas adicionales
        notes: {
            type: String,
            trim: true,
            default: undefined
        },
        active: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true,
        id: false,
        versionKey: false
    }
)

projectSchema.set('toJSON', { virtuals: true });
projectSchema.set('toObject', { virtuals: true });

projectSchema.plugin(softDeletePlugin);

// Índice compuesto: el projectCode solo es único dentro de la misma empresa
projectSchema.index({ projectCode: 1, company: 1 }, { unique: true });

// Índices para optimizar consultas frecuentes
projectSchema.index({ company: 1, deleted: 1, name: 1 }); // Búsqueda parcial por nombre filtrada por compañía
projectSchema.index({ company: 1, deleted: 1, client: 1 }); // Filtrado por cliente
projectSchema.index({ company: 1, deleted: 1, active: 1 }); // Filtrado por proyectos activos
projectSchema.index({ company: 1, deleted: 1, createdAt: -1 }); // Listado ordenado por fecha

const Project = mongoose.model('Project', projectSchema)

export default Project