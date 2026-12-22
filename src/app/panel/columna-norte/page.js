'use client'

import ColumnaManager from '../components/ColumnaManager'

export default function ColumnaNortePage() {
  return (
    <ColumnaManager
      grado={1}
      titulo="Columna Norte"
      subtitulo="Gestión de Aprendices y Plan de Instrucción."
      textoCarga="Pasando lista en la Columna Norte..."
      etiquetaFecha="Iniciado"
      driveClave="drive_columna_norte"
    />
  )
}
