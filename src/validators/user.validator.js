import {checkFormatCIF} from "../utils/validatorUtils.js";
import {z} from "zod";

import {
    addressSchema,
    emailField,
    lastNameField,
    nameField,
    nifField,
    passwordField,
    refreshTokenField
} from "./reusable.validator.js";

// Esquemas de validación para rutas relacionadas con usuarios
// Escritos para Zod 4, siguiendo guía de migración: https://zod.dev/v4/changelog


const credentialsBody = z.object({
    email: emailField,
    password: passwordField
});

// Now compose your main schemas
export const registerSchema = z.object({
    body: credentialsBody
});

export const emailValidationSchema = z.object({
    body: z.object({
        code: z.string()
            .trim()
            .regex(/^\d{6}$/, {error: 'El código debe tener exactamente 6 dígitos'}),
    })
});

export const loginSchema = z.object({
    body: credentialsBody
});

export const onboardingUserSchema = z.object({
    body: z.object({
        name: nameField,
        lastName: lastNameField,
        nif: nifField,
        address: addressSchema
    })
})

// Esquema para la ruta de invitación, que combina campos de login y onboarding
export const inviteSchema = z.object({
    body: loginSchema.shape.body.extend({
        name: nameField,
        lastName: lastNameField,
        nif: nifField
    })
});

export const companyDataSchema = z.object({
    body: z.object({
        isFreelance: z.boolean(),
        name: z.string()
            .min(2, {error: 'Mínimo 2 caracteres'})
            .max(99, {error: 'Máximo 99 caracteres'})
            .trim()
            .optional(),
        cif: z.string()
            .length(9, {error: 'El NIF/CIF debe tener exactamente 9 caracteres'})
            .toUpperCase()
            .optional(),
        address: addressSchema.optional()

    }).superRefine((data, ctx) => {
        if (data.isFreelance) {
            // Un autónomo no debe enviar datos corporativos para evitar inconsistencias con su perfil.
            if (data.cif || data.name || data.address) {
                ctx.addIssue({
                    code: "custom",
                    message: "Si es autónomo, no debe enviar CIF, nombre ni dirección (se extraen automáticamente)",
                    path: ['isFreelance']
                });
            }
            // Una empresa sí requiere obligatoriamente estos datos, verificamos presencia
        } else if (!data.cif || !data.name || !data.address) {
            ctx.addIssue({
                code: "custom",
                message: "El CIF, nombre y dirección son obligatorios para una empresa",
                path: ['isFreelance']
            });
        // Validación CIF (Sociedad)
        } else if (!checkFormatCIF(data.cif)) {
            ctx.addIssue({
                code: "custom",
                message: "El CIF no es válido",
                path: ['cif']
            });
        }
    })
})

export const imageFileSchema = z.object({
    fieldname: z.string(),
    originalname: z.string(),
    mimetype: z.string().refine(
        (value) => ["image/jpeg", "image/png", "image/gif", "image/webp"].includes(value),
        {error: 'Solo imágenes (jpeg, png, gif, webp)'}
    ),
    size: z.number().max(5 * 1024 * 1024, {error: 'Máximo 5MB'})
})

export const newPasswordSchema = z.object({
    body: z.object({
        currentPassword: passwordField,
        newPassword: passwordField,
    }).refine((data) => data.currentPassword !== data.newPassword, {
        error: "Las contraseñas han de ser distintas",
        path: ["newPassword"],
    }),
})

export const refreshTokenSchema = z.object({
    body: z.object({
        refreshToken: refreshTokenField
    })
});

export const logoutSchema = z.object({
    body: z.object({
        refreshToken: refreshTokenField
    })
});

export const deleteUserSchema = z.object({
    query: z.object({
        soft: z.stringbool().optional()
    })
});


