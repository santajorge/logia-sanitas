'use client'

import ColumnaManager from '../components/ColumnaManager'

export default function ColumnaSurPage() {
  return (
    <ColumnaManager
      grado={2}
      titulo="Columna Sur"
      subtitulo="Gestión de Compañeros y Plan de Instrucción."
      textoCarga="Pasando lista en la Columna Sur..."
      etiquetaFecha="Aumento"
      driveClave="drive_columna_sur"
    />
  )
}
