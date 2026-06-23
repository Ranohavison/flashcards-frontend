import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'motion/react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from './api/client'
import { useAuthStore } from './store/authStore'
import type { Card, Deck, Stats, User } from './types/domain'

type AuthResponse = {
  token: string
  user: User
}

type ReviewMode = 'daily' | 'sprint'

function App() {
  const queryClient = useQueryClient()
  const { token, user, setSession, logout } = useAuthStore()
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'decks' | 'review' | 'stats'>('decks')

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => api<User>('/auth/me'),
    enabled: Boolean(token),
    retry: false,
  })

  useEffect(() => {
    if (meQuery.data) {
      setSession(token, meQuery.data)
    }
  }, [meQuery.data, setSession, token])

  const logoutMutation = useMutation({
    mutationFn: () => api<void>('/auth/logout', { method: 'POST' }),
    onSettled: () => {
      logout()
      queryClient.clear()
    },
  })

  if (!token || (!user && !meQuery.data)) {
    return <AuthScreen />
  }

  return (
    <main className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-950">Leitner Desk</h1>
            <p className="text-sm text-slate-500">{user?.email ?? meQuery.data?.email}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['decks', 'review', 'stats'] as const).map((tab) => (
              <button
                key={tab}
                className={`btn ${activeTab === tab ? 'btn-primary' : 'btn-secondary'}`}
                type="button"
                onClick={() => setActiveTab(tab)}
              >
                {tab === 'decks' ? 'Paquets' : tab === 'review' ? 'Revision' : 'Stats'}
              </button>
            ))}
            <button className="btn btn-secondary" type="button" onClick={() => logoutMutation.mutate()}>
              Deconnexion
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-4 px-4 py-4 sm:px-6 lg:grid-cols-[320px_1fr]">
        <DeckSidebar selectedDeckId={selectedDeckId} onSelect={setSelectedDeckId} />
        {activeTab === 'decks' && <DeckWorkspace selectedDeckId={selectedDeckId} />}
        {activeTab === 'review' && <ReviewWorkspace selectedDeckId={selectedDeckId} />}
        {activeTab === 'stats' && <StatsWorkspace />}
      </div>
    </main>
  )
}

function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const setSession = useAuthStore((state) => state.setSession)

  const mutation = useMutation({
    mutationFn: () =>
      api<AuthResponse>(mode === 'login' ? '/auth/login' : '/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    onSuccess: (data) => setSession(data.token, data.user),
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    mutation.mutate()
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <motion.section
        className="panel w-full max-w-md p-6"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="text-2xl font-bold text-slate-950">Leitner Desk</h1>
        <p className="mt-1 text-sm text-slate-500">Cartes, revisions quotidiennes et progression mesurable.</p>
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <label className="block text-sm font-semibold text-slate-700">
            Email
            <input className="field mt-1" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Mot de passe
            <input
              className="field mt-1"
              type="password"
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {mutation.error && <p className="text-sm text-red-600">{mutation.error.message}</p>}
          <button className="btn btn-primary w-full" type="submit" disabled={mutation.isPending}>
            {mode === 'login' ? 'Se connecter' : "S'inscrire"}
          </button>
        </form>
        <button
          className="mt-4 w-full text-sm font-semibold text-teal-700"
          type="button"
          onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
        >
          {mode === 'login' ? 'Creer un compte' : 'Utiliser un compte existant'}
        </button>
      </motion.section>
    </main>
  )
}

function DeckSidebar({ selectedDeckId, onSelect }: { selectedDeckId: string | null; onSelect: (id: string) => void }) {
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const decksQuery = useQuery({ queryKey: ['decks'], queryFn: () => api<Deck[]>('/decks') })
  const createDeck = useMutation({
    mutationFn: () => api<Deck>('/decks', { method: 'POST', body: JSON.stringify({ name }) }),
    onSuccess: (deck) => {
      setName('')
      onSelect(deck.id)
      queryClient.invalidateQueries({ queryKey: ['decks'] })
    },
  })

  const activeDecks = decksQuery.data?.filter((deck) => !deck.archived) ?? []
  const archivedDecks = decksQuery.data?.filter((deck) => deck.archived) ?? []

  useEffect(() => {
    if (!selectedDeckId && activeDecks[0]) {
      onSelect(activeDecks[0].id)
    }
  }, [activeDecks, onSelect, selectedDeckId])

  return (
    <aside className="panel h-fit p-4">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (name.trim()) createDeck.mutate()
        }}
      >
        <input className="field" placeholder="Nouveau paquet" value={name} onChange={(event) => setName(event.target.value)} />
        <button className="btn btn-primary" type="submit" disabled={createDeck.isPending}>
          Ajouter
        </button>
      </form>
      <DeckList title="Actifs" decks={activeDecks} selectedDeckId={selectedDeckId} onSelect={onSelect} />
      <DeckList title="Archives" decks={archivedDecks} selectedDeckId={selectedDeckId} onSelect={onSelect} />
    </aside>
  )
}

function DeckList({
  title,
  decks,
  selectedDeckId,
  onSelect,
}: {
  title: string
  decks: Deck[]
  selectedDeckId: string | null
  onSelect: (id: string) => void
}) {
  return (
    <section className="mt-5">
      <h2 className="mb-2 text-xs font-bold uppercase text-slate-500">{title}</h2>
      <div className="space-y-2">
        {decks.map((deck) => (
          <button
            key={deck.id}
            className={`w-full rounded-md border px-3 py-2 text-left text-sm font-semibold ${
              selectedDeckId === deck.id ? 'border-teal-700 bg-teal-50 text-teal-900' : 'border-slate-200 bg-white text-slate-700'
            }`}
            type="button"
            onClick={() => onSelect(deck.id)}
          >
            {deck.name}
          </button>
        ))}
        {decks.length === 0 && <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-500">Aucun paquet.</p>}
      </div>
    </section>
  )
}

function DeckWorkspace({ selectedDeckId }: { selectedDeckId: string | null }) {
  const queryClient = useQueryClient()
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const decksQuery = useQuery({ queryKey: ['decks'], queryFn: () => api<Deck[]>('/decks') })
  const deck = decksQuery.data?.find((item) => item.id === selectedDeckId)
  const cardsQuery = useQuery({
    queryKey: ['cards', selectedDeckId],
    queryFn: () => api<Card[]>(`/decks/${selectedDeckId}/cards`),
    enabled: Boolean(selectedDeckId),
  })

  const createCard = useMutation({
    mutationFn: () =>
      api<Card>(`/decks/${selectedDeckId}/cards`, {
        method: 'POST',
        body: JSON.stringify({ question, answer }),
      }),
    onSuccess: () => {
      setQuestion('')
      setAnswer('')
      queryClient.invalidateQueries({ queryKey: ['cards', selectedDeckId] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
    },
  })
  const archiveDeck = useMutation({
    mutationFn: () => api<Deck>(`/decks/${selectedDeckId}/archive`, { method: 'PATCH' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['decks'] }),
  })
  const deleteCard = useMutation({
    mutationFn: (cardId: string) => api<void>(`/cards/${cardId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cards', selectedDeckId] }),
  })

  if (!deck) {
    return <EmptyState title="Selectionnez un paquet" text="Creez ou choisissez un paquet pour gerer ses cartes." />
  }

  return (
    <section className="space-y-4">
      <div className="panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-950">{deck.name}</h2>
          <p className="text-sm text-slate-500">{cardsQuery.data?.length ?? 0} cartes</p>
        </div>
        <button className="btn btn-secondary" type="button" onClick={() => archiveDeck.mutate()}>
          {deck.archived ? 'Restaurer' : 'Archiver'}
        </button>
      </div>

      <form
        className="panel grid gap-3 p-4 md:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (question.trim() && answer.trim()) createCard.mutate()
        }}
      >
        <textarea className="field min-h-28" placeholder="Question" value={question} onChange={(event) => setQuestion(event.target.value)} />
        <textarea className="field min-h-28" placeholder="Reponse" value={answer} onChange={(event) => setAnswer(event.target.value)} />
        <button className="btn btn-primary md:col-span-2" type="submit" disabled={createCard.isPending}>
          Ajouter la carte
        </button>
      </form>

      <div className="grid gap-3 md:grid-cols-2">
        {(cardsQuery.data ?? []).map((card) => (
          <article className="panel p-4" key={card.id}>
            <p className="text-sm font-bold text-slate-950">{card.question}</p>
            <p className="mt-2 text-sm text-slate-600">{card.answer}</p>
            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
              <span>Boite {card.boxLevel}</span>
              <button className="font-semibold text-red-600" type="button" onClick={() => deleteCard.mutate(card.id)}>
                Supprimer
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

function ReviewWorkspace({ selectedDeckId }: { selectedDeckId: string | null }) {
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<ReviewMode>('daily')
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const path = mode === 'daily' ? `/review/due${selectedDeckId ? `?deckId=${selectedDeckId}` : ''}` : `/review/sprint/${selectedDeckId}`
  const cardsQuery = useQuery({
    queryKey: ['review', mode, selectedDeckId],
    queryFn: () => api<Card[]>(path),
    enabled: mode === 'daily' || Boolean(selectedDeckId),
  })
  const cards = cardsQuery.data ?? []
  const card = cards[index]
  const review = useMutation({
    mutationFn: (status: 'SUCCESS' | 'FAILED') =>
      api<Card>(`/review/${card.id}`, { method: 'POST', body: JSON.stringify({ status, sprint: mode === 'sprint' }) }),
    onSuccess: () => {
      setRevealed(false)
      setIndex((value) => Math.min(value + 1, cards.length))
      queryClient.invalidateQueries({ queryKey: ['stats'] })
      queryClient.invalidateQueries({ queryKey: ['review'] })
    },
  })

  const progress = cards.length === 0 ? 0 : Math.min(100, Math.round((index / cards.length) * 100))

  return (
    <section className="space-y-4">
      <div className="panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-950">Revision</h2>
          <p className="text-sm text-slate-500">{mode === 'daily' ? "Cartes dues aujourd'hui" : 'Sprint du paquet selectionne'}</p>
        </div>
        <div className="flex rounded-md border border-slate-300 bg-white p-1">
          <button className={`btn ${mode === 'daily' ? 'btn-primary' : 'btn-secondary'}`} type="button" onClick={() => setMode('daily')}>
            Quotidien
          </button>
          <button className={`btn ${mode === 'sprint' ? 'btn-primary' : 'btn-secondary'}`} type="button" onClick={() => setMode('sprint')}>
            Sprint
          </button>
        </div>
      </div>

      {!card ? (
        <EmptyState title="Revision terminee" text="Aucune carte a traiter dans cette session." />
      ) : (
        <motion.article className="panel p-6" key={card.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <div className="h-2 overflow-hidden rounded bg-slate-100">
            <div className="h-full bg-teal-700 transition-all" style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-6 min-h-48 rounded-md border border-slate-200 bg-slate-50 p-6">
            <p className="text-xs font-bold uppercase text-slate-500">{revealed ? 'Reponse' : 'Question'}</p>
            <p className="mt-3 whitespace-pre-wrap text-xl font-semibold text-slate-950">{revealed ? card.answer : card.question}</p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {!revealed ? (
              <button className="btn btn-primary" type="button" onClick={() => setRevealed(true)}>
                Retourner
              </button>
            ) : (
              <>
                <button className="btn btn-danger" type="button" onClick={() => review.mutate('FAILED')}>
                  Echoue
                </button>
                <button className="btn btn-primary" type="button" onClick={() => review.mutate('SUCCESS')}>
                  Reussi
                </button>
              </>
            )}
          </div>
        </motion.article>
      )}
    </section>
  )
}

function StatsWorkspace() {
  const statsQuery = useQuery({ queryKey: ['stats'], queryFn: () => api<Stats>('/stats') })
  const stats = statsQuery.data
  const boxData = useMemo(() => {
    const counts = new Map((stats?.boxes ?? []).map((box) => [box.boxLevel, box.count]))
    return [1, 2, 3, 4, 5].map((boxLevel) => ({ boxLevel: `B${boxLevel}`, count: counts.get(boxLevel) ?? 0 }))
  }, [stats])

  return (
    <section className="grid gap-4 xl:grid-cols-2">
      <ChartPanel title="Repartition par boite">
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={boxData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="boxLevel" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="count" fill="#0f766e" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartPanel>
      <ChartPanel title="Progression">
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={stats?.progress ?? []}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" minTickGap={24} />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Line dataKey="learned" stroke="#be123c" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </ChartPanel>
    </section>
  )
}

function ChartPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="panel p-4">
      <h2 className="mb-4 text-lg font-bold text-slate-950">{title}</h2>
      {children}
    </article>
  )
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <section className="panel p-8 text-center">
      <h2 className="text-xl font-bold text-slate-950">{title}</h2>
      <p className="mt-2 text-sm text-slate-500">{text}</p>
    </section>
  )
}

export default App
