import {z} from "zod"
import {objectIdSchema} from "./reusable.validator.js";

const workerSchema = z.object({
    name: z.string().trim().min(1, {error: 'El nombre del trabajador no puede estar vacío'}),
    hours: z.number().positive({error: 'Las horas deben ser un número positivo'})
})

export const createDeliveryNoteSchema = z.object({
    body: z.object({
        project: objectIdSchema,
        workDate: z.coerce.date({error: 'La fecha de trabajo debe ser una fecha válida'}),
        description: z.string().trim().min(1, {error: 'La descripción no puede estar vacía'}),
        format: z.enum(['material', 'hours'], {error: 'El formato debe ser "material" o "hours"'}),

        // Material:
        material: z.string().trim().min(1, {error: 'El material no puede estar vacío'}).optional(),
        quantity: z.number().positive({error: 'La cantidad debe ser un número positivo'}).optional(),
        unit: z.string().trim().min(1, {error: 'La unidad no puede estar vacía'}).optional(),

        // Hours:
        hours: z.number().positive({error: 'Las horas deben ser un número positivo'}).optional(),
        workers: z.array(workerSchema).optional()
    }).superRefine( (data, ctx) => {
        if (data.format === 'material') {
            if (!data.material || !data.quantity || !data.unit) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: 'Para el formato "material" se requieren los campos material, quantity y unit',
                    path: ['format']
                })
            }
        } else if (data.format === 'hours') {
            if (!data.hours || !data.workers || data.workers.length === 0) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: 'Para el formato "hours" se requieren los campos hours y al menos un trabajador',
                    path: ['format']
                })
            }
        }
    })
})

export const getDeliveryNotesSchema = z.object({
    query: z.object({
        page: z.coerce.number().int().positive({error: 'El número de página debe ser un entero positivo'}).optional(),
        limit: z.coerce.number().int().positive({error: 'El límite debe ser un entero positivo'}).optional(),
        project: objectIdSchema.optional(),
        client: objectIdSchema.optional(),
        format: z.enum(['material', 'hours'], {error: 'El formato debe ser "material" o "hours'}).optional(),
        signed: z.stringbool({error: 'El valor de signed debe ser true o false'}).optional(),
        from: z.coerce.date({error: 'La fecha de inicio debe ser una fecha válida'}).optional(),
        to: z.coerce.date({error: 'La fecha de fin debe ser una fecha válida'}).optional(),
        sort: z.enum(['workDate', '-workDate'], {error: 'El campo de ordenación no es válido'}).optional()
    }).superRefine((data, ctx) => {
        if (data.from && data.to && data.from > data.to) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: 'La fecha de inicio no puede ser posterior a la fecha de fin',
                path: ['from', 'to']
            })
        }
        if (!data.from && data.to || data.from && !data.to) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: 'Ambas fechas "from" y "to" deben estar presentes para filtrar por rango de fechas',
                path: ['from', 'to']
            })
        }
    })
})

export const signatureFileSchema = z.object({
    mimetype: z.enum(['image/png', 'image/jpeg', 'image/jpg'], {
        error: 'La firma debe ser una imagen PNG o JPG'
    })
});

