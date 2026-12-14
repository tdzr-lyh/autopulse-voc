import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({mode})=>({
  plugins: [react(),mode==='pages' && {
    name:'preload-reviews',
    transformIndexHtml(){
      return [{tag:'link',attrs:{rel:'preload',href:'./reviews.json',as:'fetch',crossorigin:'anonymous'}}]
    }
  }]
}))
