import { useContext } from 'react'
import { DatosContext } from '../context/DatosContext'

export const useActualizacion = () => useContext(DatosContext)
