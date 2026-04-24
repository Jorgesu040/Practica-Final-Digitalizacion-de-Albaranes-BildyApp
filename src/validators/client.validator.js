import { z } from "zod";
import {nameField, cifOrNifField, emailField, addressSchema, objectIdSchema} from "./reusable.validator.js";


export const createClientSchema = z.object({
    body: z.object({
        name: nameField,
        cif: cifOrNifField,
        email: emailField.optional(),
        phone: z.string().trim().min(1, { error: 'El teléfono no puede estar vacío' }).optional(),
        address: addressSchema.optional()
    })
})

export const updateClientSchema = z.object({
    body: z.object({
        name: nameField.optional(),
        email: emailField.optional(),
        phone: z.string().trim().min(1, { error: 'El teléfono no puede estar vacío' }).optional(),
        address: addressSchema.optional()
    }),
    params: z.object({
        id: objectIdSchema
    })
})

export const getClientsSchema = z.object({
    query: z.object({
        page: z.coerce.number().int().positive( { error: 'El número de página debe ser un entero positivo' }).optional(),
        limit: z.coerce.number().int().positive( { error: 'El límite debe ser un entero positivo' }).optional(),
        name: z.string().trim().optional(),
        sort: z.enum(['createdAt', '-createdAt'], { error: 'El campo de ordenación no es válido' }).optional()
    })
})

export const deleteClientSchema = z.object({
    params: z.object({
        id: objectIdSchema
    }),
    query: z.object({
        soft: z.stringbool().optional()
    })
})


