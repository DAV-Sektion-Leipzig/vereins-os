import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import './index.css'
import { router } from './App.tsx'
import { UmgebungsBand } from '@/components/layout/UmgebungsBand'
import { Toaster } from '@/components/ui/sonner'
// Löscht Entwürfe beim Abmelden, auch wenn die Anwesenheitserfassung nicht geöffnet war
import '@/lib/draft'
import { umgebung } from '@/lib/version'

// Im Browser-Tab sofort erkennbar, ob man im Testsystem ist
if (umgebung() !== 'produktiv') document.title = `[TEST] ${document.title}`

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UmgebungsBand />
    <RouterProvider router={router} />
    <Toaster />
  </StrictMode>,
)
