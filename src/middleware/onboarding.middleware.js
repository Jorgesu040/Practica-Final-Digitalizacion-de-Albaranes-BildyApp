import { AppError } from '../utils/AppError.js';

const hasCompany = (req, res, next) => {
    if (!req.user) {
        return next(AppError.unauthorized('No hay usuario autenticado', 'NOT_SESSION'));
    }

    if (!req.user.company) {
        return next(AppError.forbidden('Debes completar el onboarding primero', 'ONBOARDING_INCOMPLETE'));
    }

    next();
};

export default hasCompany;
