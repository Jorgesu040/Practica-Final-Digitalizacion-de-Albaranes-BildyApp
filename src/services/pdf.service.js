import PDFDocument from 'pdfkit'

const addCompanyAndUserDetails =  (doc, company, user) => {
    doc.fontSize(12).font('Helvetica-Bold').text('Empresa emisora');
    doc.fontSize(10).font('Helvetica')
        .text(company?.name || '-')
        .text(`CIF: ${company?.cif || '-'}`)
        .text(`Responsable: ${user?.fullName || '-'}`)
        .text(`Email: ${user?.email || '-'}`);
    doc.moveDown(1);
}

const addClientDetails = (doc, client) => {
    doc.fontSize(12).font('Helvetica-Bold').text('Cliente');
    doc.fontSize(10).font('Helvetica')
        .text(client?.name || '-')
        .text(`CIF: ${client?.cif || '-'}`)
        .text(`Email: ${client?.email || '-'}`);
    doc.moveDown(1);
}

const addProjectDetails = (doc, project) => {
    doc.fontSize(12).font('Helvetica-Bold').text('Proyecto');
    doc.fontSize(10).font('Helvetica')
        .text(project?.name || '-')
        .text(`Código: ${project?.projectCode || '-'}`);
    doc.moveDown(1);
}

const addDeliveryNoteDetails = (doc, deliveryNote) => {

    // Delivery Note Description
    if (deliveryNote.description) {
        doc.fontSize(12).font('Helvetica-Bold').text('Descripción');
        doc.fontSize(10).font('Helvetica').text(deliveryNote.description);
        doc.moveDown(1);
    }

    // Delivery Note format details
    doc.fontSize(12).font('Helvetica-Bold').text('Detalle del trabajo');
    doc.moveDown(0.5);

    if (deliveryNote.format === 'hours') {
        if (deliveryNote.workers?.length > 0) {
            // Tabla de workers
            doc.fontSize(10).font('Helvetica-Bold').text('Operario', 50, doc.y, {width: 300, continued: true});
            doc.text('Horas', {align: 'right'});
            // Ref: https://pdfkit.org/docs/vector.html
            doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
            doc.moveDown(0.3);

            deliveryNote.workers.forEach(w => {
                doc.font('Helvetica').text(w.name, 50, doc.y, {width: 300, continued: true});
                doc.text(`${w.hours}h`, {align: 'right'});
            });

            const totalHours = deliveryNote.workers.reduce((sum, w) => sum + w.hours, 0);
            doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
            doc.font('Helvetica-Bold').text('Total', 50, doc.y, {width: 300, continued: true});
            doc.text(`${totalHours}h`, {align: 'right'});
        } else {
            doc.fontSize(10).font('Helvetica').text(`Horas trabajadas: ${deliveryNote.hours}h`);
        }
    } else if (deliveryNote.format === 'material') {
        doc.fontSize(10).font('Helvetica')
            .text(`Material: ${deliveryNote.material}`)
            .text(`Cantidad: ${deliveryNote.quantity} ${deliveryNote.unit}`);
    }
    doc.moveDown(1.5);
}

const addSignatureBlock = (doc, deliveryNote, bufferedImage) => {
    doc.fontSize(12).font('Helvetica-Bold').text('Firma del cliente');
    doc.moveDown(0.5);
    if (bufferedImage)
        doc.image(bufferedImage, { width: 200, height: 100, align: 'center' });
    else {
        doc.rect(doc.page.width / 2 - 100, doc.y, 200, 100).stroke();
        doc.fontSize(10).font('Helvetica-Oblique').fillColor('gray')
            .text('Albarán aún no firmado', doc.page.width / 2 - 50, doc.y + 40);
    }
    doc.moveDown(2);

    doc.fontSize(10).font('Helvetica')
        .text(`Firmado el: ${deliveryNote.signedAt}`);
}

/**
 * Genera el contenido del albarán en un documento PDF.
 * @param {Object} deliveryNote - Datos del albarán.
 * @param {NodeJS.WritableStream} destinationStream - Stream donde se volcará el PDF en tiempo real.
 * @param {Buffer} bufferedImage - Imagen de la firma en formato Buffer (opcional, solo si el albarán está firmado).
 */
export const generatePDFStream = (deliveryNote, destinationStream, bufferedImage = null) => {

    const doc = new PDFDocument({margin: 50, size: 'A4', bufferPages: true});

    doc.pipe(destinationStream);

    // Header
    doc.fontSize(20).font('Helvetica-Bold').text('ALBARÁN', {align: 'center'});
    doc.moveDown(0.5);
    doc.fontSize(10).font('Helvetica').text(`Fecha de trabajo: ${deliveryNote.workDate}`, {align: 'right'});
    doc.moveDown(1);

    // Company
    addCompanyAndUserDetails(doc, deliveryNote.company, deliveryNote.user);

    // Client
    addClientDetails(doc, deliveryNote.client);

    // Project
    addProjectDetails(doc, deliveryNote.project);

    // Delivery Note
    addDeliveryNoteDetails(doc, deliveryNote);

    // Firma
    if (deliveryNote.signed) {
        addSignatureBlock(doc, deliveryNote, bufferedImage);
    } else {
        doc.fontSize(10).font('Helvetica').fillColor('gray').text('Pendiente de firma');
    }

    // Pie de página global para todas las páginas
    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
        doc.switchToPage(i);
        doc.fontSize(8).fillColor('gray')
            .text(`Página ${i + 1} de ${pages.count} — Documento generado el ${new Date().toLocaleDateString('es-ES')}`,
                50, doc.page.height - 50, {align: 'center', width: 500});
    }

    doc.end()
}