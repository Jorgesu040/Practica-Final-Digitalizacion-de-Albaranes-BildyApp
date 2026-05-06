import mongoose from 'mongoose'
import {softDeletePlugin} from "../plugins/softDelete.plugin.js";

const workerSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'El nombre del trabajador es requerido'],
        trim: true
    },
    hours: {
        type: Number,
        required: [true, 'Las horas del trabajador son requeridas'],
        min: [0, 'Las horas no pueden ser negativas']
    }
}, { _id: false })

const deliveryNoteSchema = new mongoose.Schema(
    {
        // - Referencias
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },
        company: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Company',
            required: true
        },
        client: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Client',
            required: true
        },
        project: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Project',
            required: true
        },

        // - Datos generales
        format: {
            type: String,
            enum: {
                values: ['material', 'hours'],
                message: '{VALUE} no es un formato válido'
            },
            default: 'material',
            required: true
        },
        description: {
            type: String,
            trim: true,
            required: true
        },
        workDate: {
            type: Date,
            required: true
        },

        // - Campos formato material
        material: {
            type: String,
            trim: true,
            required: function () {
                return this.format === 'material'
            }
        },
        quantity: {
            type: Number,
            min: 0,
            required: function () {
                return this.format === 'material'
            }
        },
        unit: {
            type: String,
            trim: true,
            required: function () {
                return this.format === 'material'
            }
        },
        // - Campos formato horas
        hours: {
            type: Number,
            min: 0,
            required: function () {
                return this.format === 'hours'
            }
        },

        workers: {
            type: [workerSchema],
            validate: {
                validator: function () {
                    return this.format === 'hours'
                },

                message: 'Debe haber al menos un trabajador para el formato de horas'
            },
            default: undefined
        },

        // - Firma
        signed: {
            type: Boolean,
            default: false
        },
        signedAt: {
            type: Date
        },
        signatureUrl: {
            type: String,
            trim: true
        },

        // - PDF generado
        pdfUrl: {
            type: String,
            trim: true
        },

        // - public_id(s) de Cloudinary
        pdfPublicId: {
            type: String,
            trim: true
        },
        signaturePublicId: {
            type: String,
            trim: true
        }
    },
    {
        timestamps: true,
        id: false,
        versionKey: false
    }
)

deliveryNoteSchema.pre('validate', function (next) {
    if (this.format === 'material') {
        this.hours = undefined
        this.workers = undefined
    }

    if (this.format === 'hours') {
        this.material = undefined
        this.quantity = undefined
        this.unit = undefined
    }

    next()
})

deliveryNoteSchema.set('toJSON', { virtuals: true });
deliveryNoteSchema.set('toObject', { virtuals: true });

deliveryNoteSchema.plugin(softDeletePlugin);

// Índices para optimizar consultas frecuentes y el Dashboard
deliveryNoteSchema.index({ company: 1, deleted: 1, workDate: -1 }); // Listado cronológico y Dashboard por mes
deliveryNoteSchema.index({ company: 1, deleted: 1, project: 1, format: 1 }); // Dashboard: horas por proyecto
deliveryNoteSchema.index({ company: 1, deleted: 1, client: 1 }); // Filtrado por cliente
deliveryNoteSchema.index({ company: 1, deleted: 1, signed: 1 }); // Filtrado por estado de firma

const DeliveryNote = mongoose.model('DeliveryNote', deliveryNoteSchema)

export default DeliveryNote