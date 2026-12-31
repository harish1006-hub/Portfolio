import { createRoot } from 'react-dom/client'
import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource-variable/inter'
import 'lenis/dist/lenis.css'
import './ui/app.css'
import { App } from './ui/App'

createRoot(document.getElementById('root')!).render(<App />)
