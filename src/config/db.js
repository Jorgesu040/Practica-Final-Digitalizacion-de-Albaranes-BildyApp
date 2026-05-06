import mongoose from 'mongoose';

const dbConnect = async () => {
    const DB_URI = process.env.DB_URI;

    if (!DB_URI) {
        console.error("La URI del fichero .env (DB_URI) no está configurada");
        process.exit(1);
    }

    try {
        await mongoose.connect(DB_URI);
        console.log('[*] Conectado a MongoDB')
    } catch (error) {
        console.error('[-] Error conectándose a la BD de mongo: ', error.message);
        process.exit(1)
    }
};

export const checkDatabaseConnection = async () => {
    await mongoose.connection.db.admin().ping();
    return true;
};


mongoose.connection.on('disconnected', () => {
    console.warn('[:(] Desconectado de MongoDB');
    
});

mongoose.connection.on('error', (err) => {
  console.error('[:(] Error en MongoDB:', err.message);
});


export default dbConnect;


