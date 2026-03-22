import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import faviconUrl from './assets/fireball.png?url'

const setPageIcons = (href) => {
  let link = document.querySelector("link[rel='icon']")
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    link.type = 'image/png'
    document.head.appendChild(link)
  }
  link.href = href

  const appleSizes = ['180x180', '152x152', '120x120']
  appleSizes.forEach((sizes) => {
    let apple = document.querySelector(`link[rel='apple-touch-icon'][sizes='${sizes}']`)
    if (!apple) {
      apple = document.createElement('link')
      apple.rel = 'apple-touch-icon'
      apple.setAttribute('sizes', sizes)
      document.head.appendChild(apple)
    }
    apple.href = href
  })
  let appleDefault = document.querySelector("link[rel='apple-touch-icon']:not([sizes])")
  if (!appleDefault) {
    appleDefault = document.createElement('link')
    appleDefault.rel = 'apple-touch-icon'
    document.head.appendChild(appleDefault)
  }
  appleDefault.href = href
}

setPageIcons(faviconUrl)

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

