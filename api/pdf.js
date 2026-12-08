
const { query } = require('../lib/db');
const { requireAuth } = require('../lib/auth');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

module.exports = async function handler(req, res) {
    const usuario = requireAuth(req, res);
    if (!usuario) return;

    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        return res.status(405).json({
            estado: 'error',
            mensaje: 'Método no permitido.'
        });
    }

    const id = Number(req.query?.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            estado: 'error',
            mensaje: 'Identificador de cotización no válido.'
        });
    }

    try {
        const resultado = await query(
            `SELECT id, nombre_cliente, fecha, total
             FROM cotizaciones
             WHERE id = $1`,
            [id]
        );

        const cotizacion = resultado.rows[0];

        if (!cotizacion) {
            return res.status(404).json({
                estado: 'error',
                mensaje: 'Cotización no encontrada.'
            });
        }

        const detalles = await query(
            `SELECT e.sku, e.marca, e.modelo,
                    d.cantidad, d.precio_linea
             FROM detalles_cotizacion d
             INNER JOIN equipos e ON e.id = d.equipo_id
             WHERE d.cotizacion_id = $1
             ORDER BY d.id`,
            [id]
        );

        const pdf = await PDFDocument.create();
        const font = await pdf.embedFont(StandardFonts.Helvetica);
        const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

        const width = 595.28;
        const height = 841.89;
        const margin = 45;

        let page;
        let y;

        function nuevaPagina() {
            page = pdf.addPage([width, height]);
            y = height - 55;

            page.drawText('COTIZATECH', {
                x: margin,
                y,
                size: 22,
                font: bold,
                color: rgb(0.35, 0.08, 0.12)
            });

            y -= 35;

            page.drawText('FACTURA INTERNA - COTIZACION', {
                x: margin,
                y,
                size: 13,
                font: bold
            });

            y -= 35;
        }

        function texto(contenido, x, posicionY, size = 10, fuente = font) {
            page.drawText(String(contenido), {
                x,
                y: posicionY,
                size,
                font: fuente,
                color: rgb(0.12, 0.12, 0.12)
            });
        }

        function dinero(valor) {
            return '$' + Number(valor).toFixed(2);
        }

        nuevaPagina();

        texto(`Cotizacion N. ${cotizacion.id}`, margin, y, 11, bold);
        y -= 22;

        texto(`Cliente: ${cotizacion.nombre_cliente}`, margin, y);
        y -= 20;

        const fecha = new Date(cotizacion.fecha).toLocaleString('es-EC', {
            timeZone: 'America/Guayaquil'
        });

        texto(`Fecha: ${fecha}`, margin, y);
        y -= 35;

        function encabezadoTabla() {
            page.drawLine({
                start: { x: margin, y },
                end: { x: width - margin, y },
                thickness: 1
            });

            y -= 20;

            texto('SKU', margin, y, 9, bold);
            texto('Producto', 135, y, 9, bold);
            texto('Cant.', 355, y, 9, bold);
            texto('Subtotal', 445, y, 9, bold);

            y -= 12;

            page.drawLine({
                start: { x: margin, y },
                end: { x: width - margin, y },
                thickness: 0.5
            });

            y -= 20;
        }

        encabezadoTabla();

        for (const item of detalles.rows) {
            if (y < 100) {
                nuevaPagina();
                encabezadoTabla();
            }

            const producto = `${item.marca} ${item.modelo}`;

            texto(item.sku, margin, y, 8);
            texto(producto.substring(0, 38), 135, y, 8);
            texto(item.cantidad, 355, y, 8);
            texto(dinero(item.precio_linea), 445, y, 8);

            y -= 23;
        }

        if (y < 100) {
            nuevaPagina();
        }

        y -= 10;

        page.drawLine({
            start: { x: margin, y },
            end: { x: width - margin, y },
            thickness: 1
        });

        y -= 35;

        texto(`TOTAL: ${dinero(cotizacion.total)}`, 370, y, 14, bold);

        y -= 55;

        texto('Documento interno de CotizaTech.', margin, y, 9);
        y -= 15;
        texto('Este documento no constituye una factura tributaria.', margin, y, 9);

        const bytes = await pdf.save();

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader(
            'Content-Disposition',
            `inline; filename="cotizacion-${id}.pdf"`
        );
        res.setHeader('Cache-Control', 'no-store');

        return res.status(200).send(Buffer.from(bytes));

    } catch (error) {
        console.error('Error al generar PDF:', error);

        return res.status(500).json({
            estado: 'error',
            mensaje: 'No se pudo generar el documento PDF.'
        });
    }
};
