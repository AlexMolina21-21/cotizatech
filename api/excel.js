const { query } = require('../lib/db');
const { requireAuth } = require('../lib/auth');
const { zipSync, strToU8 } = require('fflate');

module.exports = async function handler(req, res) {
    const usuario = requireAuth(req, res);
    if (!usuario) return;

    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        return res.status(405).json({
            estado: 'error',
            mensaje: 'Metodo no permitido.'
        });
    }

    try {
        const cotizaciones = await query(
            `SELECT id, nombre_cliente, fecha, total
             FROM cotizaciones
             ORDER BY id DESC`
        );

        const productos = await query(
            `SELECT
                c.id AS cotizacion,
                c.nombre_cliente,
                c.fecha,
                e.sku,
                e.categoria,
                e.marca,
                e.modelo,
                d.cantidad,
                d.precio_linea
             FROM detalles_cotizacion d
             INNER JOIN cotizaciones c
                ON c.id = d.cotizacion_id
             LEFT JOIN equipos e
                ON e.id = d.equipo_id
             ORDER BY c.id DESC`
        );

        function escapar(valor) {
            return String(valor ?? '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&apos;');
        }

        function columna(numero) {
            let resultado = '';

            while (numero > 0) {
                const resto = (numero - 1) % 26;
                resultado = String.fromCharCode(65 + resto) + resultado;
                numero = Math.floor((numero - 1) / 26);
            }

            return resultado;
        }

        function celda(valor, referencia, estilo = 0, tipo = 'String') {
            if (valor === null || valor === undefined) valor = '';

            if (tipo === 'Number' && Number.isFinite(Number(valor))) {
                return `<c r="${referencia}" s="${estilo}"><v>${Number(valor)}</v></c>`;
            }

            return `<c r="${referencia}" s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${escapar(valor)}</t></is></c>`;
        }

        function crearHoja(encabezados, filas, formatosMoneda = []) {
            const ultimaColumna = columna(encabezados.length);
            const ultimaFila = filas.length + 1;

            let contenido = '';

            const cabecera = encabezados.map((titulo, indice) =>
                celda(titulo, `${columna(indice + 1)}1`, 1)
            ).join('');

            contenido += `<row r="1">${cabecera}</row>`;

            filas.forEach((fila, indiceFila) => {
                const numeroFila = indiceFila + 2;

                const celdas = fila.map((valor, indiceColumna) => {
                    const referencia = `${columna(indiceColumna + 1)}${numeroFila}`;
                    const esMoneda = formatosMoneda.includes(indiceColumna);
                    const esNumero = typeof valor === 'number' && Number.isFinite(valor);

                    return celda(
                        valor,
                        referencia,
                        esMoneda ? 2 : 0,
                        esNumero ? 'Number' : 'String'
                    );
                }).join('');

                contenido += `<row r="${numeroFila}">${celdas}</row>`;
            });

            const anchos = encabezados.map((titulo, indice) => {
                const maximo = Math.max(
                    String(titulo).length,
                    ...filas.map(fila => String(fila[indice] ?? '').length)
                );

                return `<col min="${indice + 1}" max="${indice + 1}" width="${Math.min(Math.max(maximo + 3, 12), 35)}" customWidth="1"/>`;
            }).join('');

            return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
    <sheetViews>
        <sheetView workbookViewId="0">
            <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
            <selection pane="bottomLeft" activeCell="A2" sqref="A2"/>
        </sheetView>
    </sheetViews>
    <cols>${anchos}</cols>
    <sheetData>${contenido}</sheetData>
    <autoFilter ref="A1:${ultimaColumna}${ultimaFila}"/>
</worksheet>`;
        }

        const filasCotizaciones = cotizaciones.rows.map(c => [
            Number(c.id),
            c.nombre_cliente,
            new Date(c.fecha).toLocaleString('es-EC', {
                timeZone: 'America/Guayaquil'
            }),
            Number(c.total)
        ]);

        const filasProductos = productos.rows.map(p => [
            Number(p.cotizacion),
            p.nombre_cliente,
            new Date(p.fecha).toLocaleString('es-EC', {
                timeZone: 'America/Guayaquil'
            }),
            p.sku ?? '',
            p.categoria ?? '',
            p.marca ?? '',
            p.modelo ?? '',
            Number(p.cantidad),
            Number(p.precio_linea)
        ]);

        const archivos = {
            '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Default Extension="xml" ContentType="application/xml"/>
    <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
    <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
    <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
    <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`),

            '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
    <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),

            'xl/workbook.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
    <sheets>
        <sheet name="Cotizaciones" sheetId="1" r:id="rId1"/>
        <sheet name="Productos" sheetId="2" r:id="rId2"/>
    </sheets>
</workbook>`),

            'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
    <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
    <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
    <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`),

            'xl/styles.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
    <numFmts count="1">
        <numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/>
    </numFmts>
    <fonts count="2">
        <font><sz val="11"/><name val="Calibri"/></font>
        <font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font>
    </fonts>
    <fills count="3">
        <fill><patternFill patternType="none"/></fill>
        <fill><patternFill patternType="gray125"/></fill>
        <fill><patternFill patternType="solid"><fgColor rgb="FF005A2B"/><bgColor indexed="64"/></patternFill></fill>
    </fills>
    <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
    <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="3">
        <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
        <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center"/></xf>
        <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
    </cellXfs>
    <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`),

            'xl/worksheets/sheet1.xml': strToU8(crearHoja(
                ['N° Cotizacion', 'Cliente', 'Fecha', 'Total'],
                filasCotizaciones,
                [3]
            )),

            'xl/worksheets/sheet2.xml': strToU8(crearHoja(
                ['Cotizacion', 'Cliente', 'Fecha', 'SKU', 'Categoria', 'Marca', 'Modelo', 'Cantidad', 'Subtotal'],
                filasProductos,
                [8]
            ))
        };

        const archivo = zipSync(archivos, {
            level: 6
        });

        res.setHeader(
            'Content-Type',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader(
            'Content-Disposition',
            'attachment; filename="CotizaTech_Reporte.xlsx"'
        );
        res.setHeader('Cache-Control', 'no-store');

        return res.status(200).send(Buffer.from(archivo));

    } catch (error) {
        console.error('Error al generar Excel:', error);

        return res.status(500).json({
            estado: 'error',
            mensaje: 'No se pudo generar el reporte Excel.'
        });
    }
};
