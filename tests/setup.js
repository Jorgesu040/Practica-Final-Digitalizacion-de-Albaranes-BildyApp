import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

let mongoServer;

/**
 * Conecta a la base de datos en memoria antes de ejecutar las pruebas.
 */
export const connectDB = async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_12345';
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await mongoose.connect(uri);
};

/**
 * Cierra la conexión y detiene el servidor de memoria después de todas las pruebas.
 */
export const dropDB = async () => {
    if (mongoose.connection.readyState === 1) {
        await mongoose.connection.dropDatabase();
        await mongoose.connection.close();
    }
    if (mongoServer) {
        await mongoServer.stop();
    }
};

/**
 * Limpia todas las colecciones entre pruebas para evitar interferencias.
 */
export const dropCollections = async () => {
    if (mongoose.connection.readyState === 1) {
        const collections = mongoose.connection.collections;
        for (const key in collections) {
            const collection = collections[key];
            await collection.deleteMany();
        }
    }
};
