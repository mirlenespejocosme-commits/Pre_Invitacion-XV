const mongoose = require('mongoose');

const confirmacionSchema = new mongoose.Schema(
  {
    nombreCompleto: {
      type: String,
      required: [true, 'El nombre y apellidos son obligatorios'],
      trim: true,
      maxlength: [140, 'El nombre es demasiado largo'],
    },
    asistira: {
      type: Boolean,
      required: [true, 'Debes indicar si asistirás o no'],
    },
    cantidadAcompanantes: {
      type: Number,
      default: 0,
      min: [0, 'La cantidad de acompañantes no puede ser negativa'],
      max: [10, 'Máximo 10 acompañantes por registro'],
    },
    nombresAcompanantes: {
      type: String,
      default: '',
      trim: true,
      maxlength: [400, 'El texto de acompañantes es demasiado largo'],
    },
    whatsapp: {
      type: String,
      required: [true, 'El número de WhatsApp es obligatorio'],
      trim: true,
      maxlength: [30, 'El número de WhatsApp es demasiado largo'],
    },
    nombreNorm: {
      type: String,
      trim: true,
      index: true,
      unique: true,
      sparse: true,
    },
    whatsappNorm: {
      type: String,
      trim: true,
      index: true,
      unique: true,
      sparse: true,
    },
    mensaje: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'El mensaje es demasiado largo'],
    },
    origen: {
      type: String,
      default: 'pre-invitacion',
      trim: true,
    },
  },
  {
    timestamps: true,
    collection: 'confirmaciones',
  }
);

module.exports = mongoose.model('Confirmacion', confirmacionSchema);
