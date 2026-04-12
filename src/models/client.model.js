import mongoose from 'mongoose'
import {checkFormatCIF, checkFormatNIF} from "../utils/validatorUtils.js";
import address from "./address.model.js";
import {softDeletePlugin} from "../plugins/softDelete.plugin.js";

const clientSchema = new mongoose.Schema(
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
        // Nombre del cliente
        name: {
            type: String,
            trim: true,
            required: true
        },
        cif: {
            type: String,
            required: [true, 'El identificador fiscal es requerido'],
            unique: true,
            trim: true,
            uppercase: true,
            minlength: [9, 'El identificador fiscal debe tener exactamente 9 caracteres'],
            maxlength: [9, 'El identificador fiscal debe tener exactamente 9 caracteres'],
            validate: {
                validator: function(value) {
                    if (this.isFreelance) {
                        return checkFormatNIF(value);
                    }

                    return checkFormatCIF(value);
                },
                message: 'El identificador fiscal no es válido para el tipo de compañía'
            }
        },
        email: {
            type: String,
            required: [true, 'El email es requerido'],
            lowercase: true,
            trim: true,
            match: [/^\S+@\S+\.\S+$/, 'Email no válido'],
            maxlength: [254, 'El email no puede exceder 254 caracteres'],
            default: undefined
        },
        phone: {
            // TODO: que checks aplicamos al phone?
            type: String,
            trim: true,
            default: undefined
        },
        address
    },
    {
        timestamps: true,
        id: false,
        versionKey: false
    }
)

clientSchema.set('toJSON', { virtuals: true });
clientSchema.set('toObject', { virtuals: true });

clientSchema.plugin(softDeletePlugin);

const Client = mongoose.model('Client', clientSchema)

export default Client