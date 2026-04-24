// Reusable field schemas

import { z } from 'zod';
import { checkFormatNIF, checkFormatCIF } from '../utils/validatorUtils.js';

export const emailField = z.string()
    .trim()
    .toLowerCase()
    .email({ error: "El dato recibido no tiene forma de correo" })
    .max(254, { error: 'El email no puede exceder 254 caracteres' });
export const passwordField = z.string().min(8, { error: "La contraseña debe tener al menos 8 caracteres" })
    .regex(/[A-Z]/, { error: 'Debe contener mayúscula' })
    .regex(/[a-z]/, { error: 'Debe contener minúscula' })
    .regex(/\d/, { error: 'Debe contener número' });

export const refreshTokenField = z.string()
    .trim()
    .min(1, { error: 'El refresh token es obligatorio' });

export const addressSchema = z.object({
    street: z.string().trim().min(1, { error: 'La calle es obligatoria' }),
    number: z.string().trim().min(1, { error: 'El número es obligatorio' }),
    postal: z.string().trim().min(1, { error: 'El código postal es obligatorio' }),
    city: z.string().trim().min(1, { error: 'La ciudad es obligatoria' }),
    province: z.string().trim().min(1, { error: 'La provincia es obligatoria' })
})

export const nameField = z.string()
    .min(2, { error: 'Mínimo 2 caracteres' })
    .max(99, { error: 'Máximo 99 caracteres' })
    .trim();

export const lastNameField = z.string()
    .min(2, { error: 'Mínimo 2 caracteres' })
    .max(99, { error: 'Máximo 99 caracteres' })
    .trim();

export const nifField = z.string()
    .length(9, { error: 'El NIF debe tener exactamente 9 caracteres' })
    .toUpperCase()
    .regex(/^\d{8}[A-Z]$/, { error: 'El NIF debe tener 8 dígitos seguidos de una letra' })
    .refine(checkFormatNIF, { error: 'El NIF no es válido' });

export const cifField = z.string()
    .length(9, { error: 'El CIF debe tener exactamente 9 caracteres' })
    .toUpperCase()
    .regex(/^[ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J]$/, { error: 'El CIF no tiene el formato correcto' })
    .refine(checkFormatCIF, { error: 'El CIF no es válido' });

export const cifOrNifField = z.union([cifField, nifField], {
    error: 'El identificador fiscal no es un CIF ni un NIF válido'
});

// ObjectId de MongoDB
export const objectIdSchema = z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'ID no válido');


export const paramsIdSchema = z.object({
    params: z.object({
        id: objectIdSchema
    })
});