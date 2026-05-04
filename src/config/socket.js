// Configuración de Socket.IO

import { Server } from 'socket.io';
import { authMiddleware } from '../middleware/auth.socket.js';

let ioInstance;

export const configureSocket = (httpServer) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || '*',
    }
  });

  // Usar middleware de autenticación
  ioInstance.use(authMiddleware);

  ioInstance.on('connection', (socket) => {
    console.log(`[*] Cliente de socket conectado: ${socket.id} (Usuario: ${socket.user.email})`);

    // Unir al usuario a la "room" de su compañía si tiene una
    if (socket.user.company) {
      const companyRoom = socket.user.company.toString();
      socket.join(companyRoom);
      console.log(`[*] Socket ${socket.id} unido a la sala de la compañía: ${companyRoom}`);
    }

    socket.on('disconnect', () => {
      console.log(`[*] Cliente de socket desconectado: ${socket.id}`);
    });
  });

  return ioInstance;
};

// Obtener la instancia de IO para poder emitir eventos desde los controladores
export const getIo = () => {
  if (!ioInstance) {
    throw new Error('Socket.io no ha sido inicializado.');
  }
  return ioInstance;
};
