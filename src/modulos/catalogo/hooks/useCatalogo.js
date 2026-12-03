import { useContext } from 'react'
import { CatalogoContext } from '../context/CatalogoContext'

export const useCatalogo = () => useContext(CatalogoContext)
