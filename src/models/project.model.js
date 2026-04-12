import mongoose from 'mongoose'
import address from "./address.model.js";
import {softDeletePlugin} from "../plugins/softDelete.plugin.js";

const projectSchema = new mongoose.Schema(
    {
        // Usuario que lo creó
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        // Compañía a la que pertenece
        company: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Company'
        },
        // Cliente asociado
        client: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Client'
        },

        // Nombre del proyecto
        name: {
            type: String,
            trim: true
        },
        // TODO: Select false??
        // Código interno único
        projectCode: {
            type: String,
            unique: true,
            trim: true
        },
        address,

        // Email de contacto del proyecto
        email: {
            type: String,
            unique: true,
            required: [true, 'El email es requerido'],
            lowercase: true,
            trim: true,
            match: [/^\S+@\S+\.\S+$/, 'Email no válido'],
            maxlength: [254, 'El email no puede exceder 254 caracteres']
        },
        // Notas adicionales
        notes: {
            type: String,
            trim: true,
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

const Project = mongoose.model('Project', projectSchema)

export default Project