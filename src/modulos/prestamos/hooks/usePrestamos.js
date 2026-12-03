import { useContext } from 'react'
import { PrestamosContext } from '../context/PrestamosContext'

export const usePrestamos = () => useContext(PrestamosContext)
