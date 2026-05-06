import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import mongoSanitize from 'express-mongo-sanitize'
import morganBody from 'morgan-body';
import { loggerStream } from './services/logger.service.js';
import dbConnect, { checkDatabaseConnection } from './config/db.js'
import routes from './routes/index.js'
import { errorHandler, notFound } from './middleware/error-handler.js';
import swaggerUi from 'swagger-ui-express';
import swaggerSpecs from './docs/swagger.js';
import { createServer } from 'node:http';
import { configureSocket } from './config/socket.js';
import { AppError } from './utils/AppError.js';
import mongoose from 'mongoose';

const app = express();
const httpServer = createServer(app);
const io = configureSocket(httpServer);

const apiRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        error: true,
        code: 'TOO_MANY_REQUESTS',
        message: 'Demasiadas peticiones, inténtalo más tarde'
    }
});

// Fix para mongo sanitize en Express 5
const mongoSanitizeExpress5 = (req, res, next) => {
    ['body', 'params', 'query'].forEach((key) => {
        if (req[key] && typeof req[key] === 'object') {
            mongoSanitize.sanitize(req[key]);
        }
    });

    next();
};

// Middleware globales
app.use(cors({
    origin: process.env.CLIENT_URL || '*'
}));
app.use(helmet())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(mongoSanitizeExpress5)

// Logging con morgan-body (solo errores, sin colores, y enviando a Slack)
morganBody(app, {
    noColors: true,
    skip: (req, res) => res.statusCode < 400, // Solo errores
    stream: loggerStream
});

// Swagger UI
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpecs));

app.use('/uploads', express.static('uploads'));

// Health chech
app.get('/health', async (req, res) => {

    const healthcheck = {
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV || 'development',
    }

    try {
        // Verificar conexión a BD
        await checkDatabaseConnection();
        healthcheck.db = 'connected';
    } catch (error) {
        throw AppError.internal(error.message, 'DATABASE_CONNECTION_ERROR');
    }

    res.json(healthcheck);

});

// Routes API (index.routes.js)
app.use('/api', apiRateLimit, routes)

// Middleware de errores (noFound y errorHandler)
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 3000;

let server;

const startServer = async () => {
    await dbConnect();
    server = httpServer.listen(PORT, () => {
        console.log(`Servidor lanzado correctamente sobre el puerto ${PORT}`)
    })
}

try {
    if (process.env.NODE_ENV !== 'test') {
        await startServer();
    }
} catch (err) {
    console.error('Error al iniciar el servidor:', err);
    process.exit(1);
}

const shutdown = async (signal) => {
    console.log(`\n${signal} recibido. Cerrando servidor de forma ordenada...`);

    if (server) {
        server.close(async () => {
            console.log('Servidor HTTP cerrado');

            // Cerrar Socket.IO
            if (io) {
                io.close();
                console.log('Socket.IO cerrado');
            }

            // Cerrar conexiones de BD
            try {
                await mongoose.connection.close();
                console.log('MongoDB desconectado');
            } catch (err) {
                console.error('Error cerrando MongoDB:', err);
            }

            process.exit(0);
        });

        // Forzar cierre después de 10s
        setTimeout(() => {
            console.error('Forzando cierre por timeout (10s)');
            process.exit(1);
        }, 10000).unref();
    } else {
        process.exit(0);
    }
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default app;