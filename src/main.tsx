import { createRoot, hydrateRoot } from 'react-dom/client'
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import '@fontsource-variable/dm-sans/wght.css'
import App from './App'
import './styles.css'
import './three/hero.css'
import './movement.css'
import './film/film.css'
import './shop.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing Aura root')

const app = <App path={window.location.pathname} />
if (root.querySelector('main')) {
  hydrateRoot(root, app)
} else {
  createRoot(root).render(app)
}
