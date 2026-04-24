import { z } from "zod";
import {nameField, emailField, addressSchema, objectIdSchema} from "./reusable.validator.js";


export const createProjectSchema = z.object({
    body: z.object({
        name: nameField,
        client: objectIdSchema,
        projectCode: z.string().trim().min(1, { error: 'El código de proyecto no puede estar vacío' }),
        email: emailField.optional(),
        address: addressSchema.optional(),
        notes: z.string().trim().optional()
    })
})

export const updateProjectSchema = z.object({
    body: z.object({
        name: nameField.optional(),
        email: emailField.optional(),
        address: addressSchema.optional(),
        notes: z.string().trim().optional()
    }),
    params: z.object({
        id: objectIdSchema
    })
})

export const getProjectsSchema = z.object({
    query: z.object({
        page: z.coerce.number().int().positive( { error: 'El número de página debe ser un entero positivo' }).optional(),
        limit: z.coerce.number().int().positive( { error: 'El límite debe ser un entero positivo' }).optional(),
        name: z.string().trim().optional(),
        client: objectIdSchema.optional(),
        active: z.stringbool({ error: 'El valor de active debe ser true o false' }).optional(),
        sort: z.enum(['createdAt', '-createdAt'], { error: 'El campo de ordenación no es válido' }).optional()
    })
})

export const deleteProjectSchema = z.object({
    params: z.object({
        id: objectIdSchema
    }),
    query: z.object({
        soft: z.stringbool().optional()
    })
})

