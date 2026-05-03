import nodemailer from 'nodemailer';

/**
 * Configuracion de nodemailer para enviar correos.
 * Basado en: https://nodemailer.com/guides/using-gmail
 */
const transporter = nodemailer.createTransport({
    service: 'gmail',
    secure: true,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

/**
 * Función genérica para enviar un correo electrónico.
 * @param {string} to - Destinatario del correo.
 * @param {string} subject - Asunto del correo.
 * @param {string} text - Cuerpo del correo en texto plano.
 * @param {string} [html] - Cuerpo del correo en HTML
 * @returns {Promise<object>} - Información del correo enviado.
 * @throws {Error} - Si ocurre un error al enviar el correo.
 */
const sendEmail = async (to, subject, text, html) => {
    try {
        const mailOptions = {
            from: `"BildyApp" <${process.env.EMAIL_USER}>`,
            to,
            subject,
            text,
            html: html || text,
        };

        const info = await transporter.sendMail(mailOptions);
        console.log(`[MAIL] Email sent: ${info.messageId}`);
        return info;
    } catch (error) {
        console.error(`[MAIL ERROR] ${error.message}`);
        throw error;
    }
};

export default {
    sendEmail
};
