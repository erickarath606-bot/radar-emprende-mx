/** Misma tabla que pipeline/src/radar/states.py (abreviatura, nombre, columna, fila). */
export interface StateInfo { code: string; name: string; col: number; row: number }

export const STATES: StateInfo[] = [
  ['AGS', 'Aguascalientes', 2, 2], ['BC', 'Baja California', 0, 0], ['BCS', 'Baja California Sur', 0, 1],
  ['CAM', 'Campeche', 8, 3], ['COA', 'Coahuila', 3, 0], ['COL', 'Colima', 1, 4], ['CHIS', 'Chiapas', 7, 4],
  ['CHH', 'Chihuahua', 2, 0], ['CDMX', 'Ciudad de México', 4, 3], ['DUR', 'Durango', 2, 1],
  ['GTO', 'Guanajuato', 3, 2], ['GRO', 'Guerrero', 3, 4], ['HGO', 'Hidalgo', 5, 2], ['JAL', 'Jalisco', 1, 3],
  ['MEX', 'Estado de México', 3, 3], ['MICH', 'Michoacán', 2, 3], ['MOR', 'Morelos', 4, 4], ['NAY', 'Nayarit', 1, 2],
  ['NL', 'Nuevo León', 4, 0], ['OAX', 'Oaxaca', 5, 4], ['PUE', 'Puebla', 6, 3], ['QRO', 'Querétaro', 4, 2],
  ['QROO', 'Quintana Roo', 9, 3], ['SLP', 'San Luis Potosí', 4, 1], ['SIN', 'Sinaloa', 1, 1], ['SON', 'Sonora', 1, 0],
  ['TAB', 'Tabasco', 7, 3], ['TAM', 'Tamaulipas', 5, 1], ['TLAX', 'Tlaxcala', 5, 3], ['VER', 'Veracruz', 6, 2],
  ['YUC', 'Yucatán', 9, 2], ['ZAC', 'Zacatecas', 3, 1],
].map(([code, name, col, row]) => ({ code, name, col, row }) as StateInfo)

const BY_CODE = new Map(STATES.map((s) => [s.code, s]))
export const stateName = (code: string) => BY_CODE.get(code)?.name ?? code
