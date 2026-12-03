import { useContext } from 'react'
import { PrestamoContext } from '../context/PrestamoContext'

export const usePrestamo = () => useContext(PrestamoContext)
