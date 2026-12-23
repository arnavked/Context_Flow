import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3001/api',
  timeout: 10_000,
  withCredentials: true, // send the session cookie
  headers: { 'Content-Type': 'application/json' },
})
