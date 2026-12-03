import { useContext } from 'react'
import { ReportesContext } from '../context/ReportesContext'

export const useReportes = () => useContext(ReportesContext)
