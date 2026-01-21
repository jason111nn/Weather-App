import { createApp } from 'vue'
import App from './App.vue'
import './style.css'
import { Input } from 'postcss'

createApp(App).mount('#app')

function btn(){
    localStorage.getItem('token')

}