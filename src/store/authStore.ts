import { create } from 'zustand'
import type { User } from '../types/domain'

type AuthState = {
  token: string | null
  user: User | null
  setSession: (token: string | null, user: User | null) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  token: localStorage.getItem('flashcards_token'),
  user: null,
  setSession: (token, user) => {
    if (token) {
      localStorage.setItem('flashcards_token', token)
    } else {
      localStorage.removeItem('flashcards_token')
    }
    set({ token, user })
  },
  logout: () => {
    localStorage.removeItem('flashcards_token')
    set({ token: null, user: null })
  },
}))
