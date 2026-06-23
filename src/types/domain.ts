export type User = {
  id: string
  email: string
}

export type Deck = {
  id: string
  name: string
  archived: boolean
  createdAt: string
}

export type Card = {
  id: string
  question: string
  answer: string
  boxLevel: number
  nextReviewDate: string
  deckId: string
  createdAt: string
}

export type Stats = {
  boxes: Array<{ boxLevel: number; count: number }>
  progress: Array<{ date: string; learned: number }>
}
