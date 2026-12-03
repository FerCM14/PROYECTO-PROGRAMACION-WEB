import { useContext } from 'react'
import { SolicitudesContext } from '../context/SolicitudesContext'

export const useSolicitudes = () => useContext(SolicitudesContext)
