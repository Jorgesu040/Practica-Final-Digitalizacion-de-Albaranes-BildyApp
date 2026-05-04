import sharp from 'sharp';

class ImageService {
    /**
     * Optimiza una imagen de firma:
     * - Redimensiona a un máximo de 800px de ancho.
     * - Devuelve dos buffers: uno en WebP para la nube y otro en PNG para PDFKit.
     * 
     * @param {Buffer} buffer - Buffer de la imagen original.
     * @returns {Promise<{webpBuffer: Buffer, pngBuffer: Buffer}>}
     */
    async processSignature(buffer) {
        // Redimensionar una sola vez para eficiencia
        const baseSharp = sharp(buffer)
            .resize({ width: 800, withoutEnlargement: true });

        const [webpBuffer, pngBuffer] = await Promise.all([
            baseSharp.clone().webp({ quality: 80 }).toBuffer(),
            baseSharp.clone().png().toBuffer()
        ]);

        return { webpBuffer, pngBuffer };
    }

    /**
     * Optimiza una imagen genérica a WebP.
     * @param {Buffer} buffer 
     * @param {number} width 
     * @returns {Promise<Buffer>}
     */
    async optimizeToWebp(buffer, width = 800) {
        return sharp(buffer)
            .resize({ width, withoutEnlargement: true })
            .webp({ quality: 80 })
            .toBuffer();
    }
}

export default new ImageService();
