require('dotenv').config();

const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const ExcelJS = require('exceljs');
const Confirmacion = require('./models/Confirmacion');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/invitacionXV';
const ADMIN_KEY = process.env.ADMIN_KEY || 'xv2026';

// Configuración de CORS para permitir conexiones desde GitHub Pages o local
const rawOrigins = (process.env.CORS_ORIGIN || '*').trim();
const corsOptions =
  rawOrigins === '*'
    ? { origin: '*' }
    : {
        origin: rawOrigins
          .split(',')
          .map((o) => o.trim())
          .filter(Boolean),
      };

app.use(cors(corsOptions));
app.use(express.json({ limit: '256kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Middleware de protección simple para el panel de organizadores
function requireAdmin(req, res, next) {
  const provided = req.headers['x-admin-key'] || '';
  if (!provided || provided !== ADMIN_KEY) {
    return res.status(401).json({ error: 'Clave de organizador inválida.' });
  }
  return next();
}

function calcularResumen(registros) {
  const totalRegistros = registros.length;
  const asisten = registros.filter((r) => r.asistira);
  const noAsisten = registros.filter((r) => !r.asistira);
  const totalAcompanantes = asisten.reduce(
    (sum, r) => sum + (Number(r.cantidadAcompanantes) || 0),
    0
  );
  return {
    totalRegistros,
    confirmados: asisten.length,
    noAsisten: noAsisten.length,
    totalAcompanantes,
    totalPersonas: asisten.length + totalAcompanantes,
  };
}

function normalizarNombre(raw) {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function soloDigitos(raw) {
  return String(raw || '').replace(/\D/g, '');
}

const PHONE_RULES = {
  '+51': {
    pais: 'Perú',
    regex: /^9\d{8}$/,
    error: 'En Perú (+51), el número debe tener 9 dígitos y empezar con 9 (ej. 987654321).',
  },
  '+52': {
    pais: 'México',
    regex: /^\d{10}$/,
    error: 'En México (+52), el número debe tener 10 dígitos.',
  },
  '+54': {
    pais: 'Argentina',
    regex: /^\d{10,11}$/,
    error: 'En Argentina (+54), el número debe tener 10 u 11 dígitos.',
  },
  '+56': {
    pais: 'Chile',
    regex: /^9\d{8}$/,
    error: 'En Chile (+56), el número debe tener 9 dígitos y empezar con 9.',
  },
  '+57': {
    pais: 'Colombia',
    regex: /^3\d{9}$/,
    error: 'En Colombia (+57), el número debe tener 10 dígitos y empezar con 3.',
  },
  '+593': {
    pais: 'Ecuador',
    regex: /^(9\d{8}|09\d{8})$/,
    error: 'En Ecuador (+593), el número debe tener 9 dígitos y empezar con 9.',
  },
  '+591': {
    pais: 'Bolivia',
    regex: /^[67]\d{7}$/,
    error: 'En Bolivia (+591), el número debe tener 8 dígitos y empezar con 6 o 7.',
  },
  '+34': {
    pais: 'España',
    regex: /^[67]\d{8}$/,
    error: 'En España (+34), el número debe tener 9 dígitos y empezar con 6 o 7.',
  },
  '+1': {
    pais: 'EE. UU. / Canadá',
    regex: /^\d{10}$/,
    error: 'En EE. UU. / Canadá (+1), el número debe tener 10 dígitos.',
  },
};

function validarYNormalizarWhatsapp(rawWhatsapp, rawCodigo) {
  const texto = String(rawWhatsapp || '').trim();
  let codigo = String(rawCodigo || '').trim();
  let localDigits = '';

  if (codigo && PHONE_RULES[codigo]) {
    const rawDigits = soloDigitos(texto);
    const codeDigits = soloDigitos(codigo);
    localDigits = rawDigits.startsWith(codeDigits) && rawDigits.length > codeDigits.length + 7
      ? rawDigits.slice(codeDigits.length)
      : rawDigits;
  } else {
    const match = texto.match(/^(\+\d{1,3})\s*(.*)$/);
    if (match && PHONE_RULES[match[1]]) {
      codigo = match[1];
      localDigits = soloDigitos(match[2]);
    } else {
      const allDigits = soloDigitos(texto);
      if (allDigits.length < 7 || allDigits.length > 15) {
        return { error: 'Por favor ingresa un número de WhatsApp válido.' };
      }
      return {
        whatsapp: texto.replace(/[^\d+\s()-]/g, '').trim(),
        whatsappNorm: allDigits,
      };
    }
  }

  const rule = PHONE_RULES[codigo];
  if (!rule.regex.test(localDigits)) {
    return { error: rule.error };
  }

  // En Ecuador, 09XXXXXXXX y 9XXXXXXXX son el mismo número
  const localNorm = codigo === '+593' ? localDigits.replace(/^0/, '') : localDigits;
  return {
    whatsapp: `${codigo} ${localNorm}`,
    whatsappNorm: `${soloDigitos(codigo)}${localNorm}`,
  };
}

// Estado del servidor y la conexión con MongoDB
app.get('/api/health', (req, res) => {
  const mongoConectado = mongoose.connection.readyState === 1;
  res.json({
    ok: true,
    mongoConectado,
    baseDatos: mongoose.connection.name || 'invitacionXV',
    timestamp: new Date().toISOString(),
  });
});

// Guardar nueva confirmación de la pre-invitación
app.post('/api/confirmaciones', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        error: 'La base de datos MongoDB no está conectada en este momento.',
      });
    }

    const nombreCompleto = String(req.body.nombreCompleto || '').replace(/\s+/g, ' ').trim();
    const asistira = req.body.asistira;
    const mensaje = String(req.body.mensaje || '').trim();

    if (!nombreCompleto || nombreCompleto.length < 3) {
      return res.status(400).json({
        error: 'Por favor ingresa tu nombre y apellidos.',
      });
    }

    if (typeof asistira !== 'boolean') {
      return res.status(400).json({
        error: 'Por favor indica si asistirás o no al evento.',
      });
    }

    const phoneResult = validarYNormalizarWhatsapp(req.body.whatsapp, req.body.codigoPais);
    if (phoneResult.error) {
      return res.status(400).json({ error: phoneResult.error });
    }

    const { whatsapp, whatsappNorm } = phoneResult;
    const nombreNorm = normalizarNombre(nombreCompleto);

    // Verificar duplicados incluyendo registros antiguos sin campos normalizados
    const existentes = await Confirmacion.find(
      {},
      { nombreCompleto: 1, whatsapp: 1, nombreNorm: 1, whatsappNorm: 1 }
    ).lean();

    const dupWhatsapp = existentes.find((r) => {
      const rTelNorm = r.whatsappNorm || soloDigitos(r.whatsapp);
      return rTelNorm && rTelNorm === whatsappNorm;
    });
    if (dupWhatsapp) {
      return res.status(409).json({
        error:
          'Este número de WhatsApp ya registró una confirmación. Si necesitas cambiar un dato, contáctanos.',
      });
    }

    const dupNombre = existentes.find((r) => {
      const rNomNorm = r.nombreNorm || normalizarNombre(r.nombreCompleto);
      return rNomNorm && rNomNorm === nombreNorm;
    });
    if (dupNombre) {
      return res.status(409).json({
        error:
          'Ya existe una confirmación registrada con este nombre y apellidos. Si necesitas cambiar un dato, contáctanos.',
      });
    }

    const cantidadAcompanantes = asistira
      ? Math.max(0, Math.min(10, Number.parseInt(req.body.cantidadAcompanantes, 10) || 0))
      : 0;
    const nombresAcompanantes =
      asistira && cantidadAcompanantes > 0
        ? String(req.body.nombresAcompanantes || '').trim()
        : '';

    const doc = await Confirmacion.create({
      nombreCompleto,
      nombreNorm,
      asistira,
      cantidadAcompanantes,
      nombresAcompanantes,
      whatsapp,
      whatsappNorm,
      mensaje,
      origen: 'pre-invitacion',
    });

    return res.status(201).json({
      ok: true,
      mensaje: asistira
        ? '¡Confirmación recibida! Qué alegría contar contigo.'
        : 'Gracias por avisarnos. Te llevaremos presente en este día especial.',
      registro: doc,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({
        error:
          'Esta persona o número de WhatsApp ya registró una confirmación anteriormente.',
      });
    }
    console.error('Error al guardar confirmación:', err);
    return res.status(500).json({
      error: err.name === 'ValidationError' ? err.message : 'No se pudo guardar la confirmación.',
    });
  }
});

// Listar todas las confirmaciones (panel organizador)
app.get('/api/confirmaciones', requireAdmin, async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'MongoDB no está conectado.' });
    }
    const registros = await Confirmacion.find().sort({ createdAt: -1 }).lean();
    res.json({
      ok: true,
      resumen: calcularResumen(registros),
      registros,
    });
  } catch (err) {
    console.error('Error al listar confirmaciones:', err);
    res.status(500).json({ error: 'Error al consultar las confirmaciones.' });
  }
});

// Eliminar una confirmación por ID (panel organizador)
app.delete('/api/confirmaciones/:id', requireAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'ID inválido.' });
    }
    const eliminado = await Confirmacion.findByIdAndDelete(req.params.id);
    if (!eliminado) {
      return res.status(404).json({ error: 'Registro no encontrado.' });
    }
    res.json({ ok: true, id: req.params.id });
  } catch (err) {
    console.error('Error al eliminar registro:', err);
    res.status(500).json({ error: 'No se pudo eliminar el registro.' });
  }
});

// Exportar confirmaciones a un archivo Excel (.xlsx)
app.get('/api/exportar-excel', requireAdmin, async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'MongoDB no está conectado.' });
    }

    const registros = await Confirmacion.find().sort({ createdAt: -1 }).lean();
    const resumen = calcularResumen(registros);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Invitación Virtual XV Años';
    workbook.created = new Date();

    // Hoja 1: Lista detallada de invitados
    const sheet = workbook.addWorksheet('Confirmaciones', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });

    sheet.columns = [
      { header: 'N°', key: 'nro', width: 6 },
      { header: 'Nombre y Apellidos', key: 'nombreCompleto', width: 32 },
      { header: '¿Asistirá?', key: 'asistiraTexto', width: 14 },
      { header: 'Cant. Acompañantes', key: 'cantidadAcompanantes', width: 20 },
      { header: 'Total Personas', key: 'totalPersonas', width: 15 },
      { header: 'WhatsApp', key: 'whatsapp', width: 20 },
      { header: 'Mensaje', key: 'mensaje', width: 40 },
      { header: 'Fecha de Registro', key: 'fecha', width: 22 },
    ];

    const headerRow = sheet.getRow(1);
    headerRow.height = 26;
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFF8EB' }, size: 11 };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF6B1D2E' },
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFC89D4A' } },
        bottom: { style: 'medium', color: { argb: 'FFC89D4A' } },
        left: { style: 'thin', color: { argb: 'FFC89D4A' } },
        right: { style: 'thin', color: { argb: 'FFC89D4A' } },
      };
    });

    registros.forEach((r, idx) => {
      const fecha = r.createdAt
        ? new Date(r.createdAt).toLocaleString('es-PE', {
            dateStyle: 'short',
            timeStyle: 'short',
          })
        : '';
      const totalFila = r.asistira ? 1 + (Number(r.cantidadAcompanantes) || 0) : 0;

      const row = sheet.addRow({
        nro: idx + 1,
        nombreCompleto: r.nombreCompleto,
        asistiraTexto: r.asistira ? 'Sí asistirá' : 'No asistirá',
        cantidadAcompanantes: r.asistira ? Number(r.cantidadAcompanantes) || 0 : 0,
        totalPersonas: totalFila,
        whatsapp: r.whatsapp,
        mensaje: r.mensaje || '-',
        fecha,
      });

      const fillArgb = idx % 2 === 0 ? 'FFFFFBF2' : 'FFF6EBDC';
      row.eachCell((cell, colNumber) => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: fillArgb },
        };
        cell.alignment = {
          vertical: 'middle',
          horizontal: [1, 3, 4, 5, 8].includes(colNumber) ? 'center' : 'left',
          wrapText: true,
        };
        cell.border = {
          bottom: { style: 'thin', color: { argb: 'FFE2D1B3' } },
          left: { style: 'thin', color: { argb: 'FFE2D1B3' } },
          right: { style: 'thin', color: { argb: 'FFE2D1B3' } },
        };
      });

      const statusCell = row.getCell('asistiraTexto');
      statusCell.font = {
        bold: true,
        color: { argb: r.asistira ? 'FF1D5E3A' : 'FF8C2633' },
      };
    });

    // Fila de totales
    const totalRow = sheet.addRow({
      nro: '',
      nombreCompleto: 'TOTAL CONFIRMADOS',
      asistiraTexto: `${resumen.confirmados} sí / ${resumen.noAsisten} no`,
      cantidadAcompanantes: resumen.totalAcompanantes,
      totalPersonas: resumen.totalPersonas,
      whatsapp: '',
      mensaje: '',
      fecha: '',
    });
    totalRow.height = 24;
    totalRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FF3A2418' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF0DEB8' },
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = {
        top: { style: 'medium', color: { argb: 'FFC89D4A' } },
        bottom: { style: 'double', color: { argb: 'FFC89D4A' } },
      };
    });
    totalRow.getCell('nombreCompleto').alignment = { vertical: 'middle', horizontal: 'left' };

    // Hoja 2: Resumen rápido
    const summarySheet = workbook.addWorksheet('Resumen');
    summarySheet.columns = [
      { header: 'Indicador', key: 'indicador', width: 32 },
      { header: 'Valor', key: 'valor', width: 16 },
    ];
    summarySheet.getRow(1).eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFF8EB' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF6B1D2E' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });
    summarySheet.addRows([
      { indicador: 'Total de respuestas recibidas', valor: resumen.totalRegistros },
      { indicador: 'Invitados que SÍ asisten', valor: resumen.confirmados },
      { indicador: 'Invitados que NO asisten', valor: resumen.noAsisten },
      { indicador: 'Total de acompañantes confirmados', valor: resumen.totalAcompanantes },
      { indicador: 'TOTAL DE PERSONAS ESTIMADAS', valor: resumen.totalPersonas },
    ]);
    summarySheet.getRow(6).font = { bold: true };

    const fechaArchivo = new Date().toISOString().slice(0, 10);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="confirmaciones-xv-${fechaArchivo}.xlsx"`
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Error al exportar Excel:', err);
    res.status(500).json({ error: 'No se pudo generar el archivo Excel.' });
  }
});

// Rutas amigables para el frontend
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

async function startServer() {
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`MongoDB conectado en la base: ${mongoose.connection.name}`);
  } catch (err) {
    console.warn(
      'Advertencia: No se pudo conectar a MongoDB todavía. Verifica que mongod esté activo.',
      err.message
    );
  }

  app.listen(PORT, () => {
    console.log(`Servidor listo en http://localhost:${PORT}`);
    console.log(`Panel organizadores: http://localhost:${PORT}/admin`);
  });
}

startServer();
