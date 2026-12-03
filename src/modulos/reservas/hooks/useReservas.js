import { useContext } from 'react'
import { ReservasContext } from '../context/ReservasContext'

export const useReservas = () => useContext(ReservasContext)
