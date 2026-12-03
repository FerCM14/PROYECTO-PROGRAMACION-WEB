import { useContext } from 'react'
import { AprobacionesContext } from '../context/AprobacionesContext'

export const useAprobaciones = () => useContext(AprobacionesContext)
