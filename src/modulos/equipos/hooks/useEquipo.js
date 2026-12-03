import { useContext } from 'react'
import { EquipoContext } from '../context/EquipoContext'

export const useEquipo = () => useContext(EquipoContext)
