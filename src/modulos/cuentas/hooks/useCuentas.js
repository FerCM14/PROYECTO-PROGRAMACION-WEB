import { useContext } from 'react'
import { CuentasContext } from '../context/CuentasContext'

export const useCuentas = () => useContext(CuentasContext)
