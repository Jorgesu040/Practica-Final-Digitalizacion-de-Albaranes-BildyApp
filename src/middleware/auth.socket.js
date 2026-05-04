// src/middleware/auth.socket.js
// Middleware de autenticación para Socket.IO

import { verifyAccessToken } from '../utils/handleJwt.js';
import User from '../models/user.model.js';
import { AppError } from '../utils/AppError.js';

// Middleware de autenticación
export const authMiddleware = async (socket, next) => {
  const token = socket.handshake.auth.token;

  if (!token) {
    return next(AppError.unauthorized('Token no proporcionado', 'NOT_SESSION'));
  }

  try {
    const decoded = verifyAccessToken(token);
    
    if (!decoded || !decoded._id) {
      return next(AppError.unauthorized('Token de autenticación inválido', 'NOT_SESSION'));
    }

    // Buscamos el usuario para tener su compañía
    const user = await User.findById(decoded._id).select('+company');
    
    if (!user) {
      return next(AppError.unauthorized('Usuario no encontrado', 'USER_NOT_FOUND'));
    }

    socket.user = user;
    next();
  } catch (error) {
    console.error('Error en authMiddleware (Socket):', error);
    next(AppError.internal('Error en la autenticación', 'SOCKET_AUTH_ERROR'));
  }
};
