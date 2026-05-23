// src/services/api.ts
import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1',
})

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('access_token')
      // Only redirect to login if we're not already on the login or register page
      const path = window.location.hash.replace(/^#/, '') || window.location.pathname
      if (path !== '/login' && path !== '/register') {
        window.location.href = '/#/login'
      }
    }
    return Promise.reject(error)
  }
)

export default api
