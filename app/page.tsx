'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { callAIAgent, extractText } from '@/lib/aiAgent'
import type { AIAgentResponse } from '@/lib/aiAgent'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { HiChatBubbleLeftRight, HiPaperAirplane, HiPlus, HiUser, HiExclamationCircle, HiArrowPath } from 'react-icons/hi2'
import { FiCpu } from 'react-icons/fi'
import { CgSpinner } from 'react-icons/cg'

// --- Constants ---
const CHAT_AGENT_ID = '699b652e978865675630652c'

const THEME_VARS = {
  '--background': '0 0% 100%',
  '--foreground': '0 0% 9%',
  '--card': '0 0% 99%',
  '--card-foreground': '0 0% 9%',
  '--primary': '0 0% 9%',
  '--primary-foreground': '0 0% 98%',
  '--secondary': '0 0% 96%',
  '--secondary-foreground': '0 0% 9%',
  '--muted': '0 0% 94%',
  '--muted-foreground': '0 0% 45%',
  '--border': '0 0% 90%',
  '--input': '0 0% 85%',
  '--destructive': '0 84% 60%',
  '--ring': '0 0% 9%',
  '--radius': '0.875rem',
} as React.CSSProperties

// --- Types ---
interface Message {
  id: string
  role: 'user' | 'assistant' | 'error'
  content: string
  timestamp: number
}

// --- Sample data ---
const SAMPLE_MESSAGES: Message[] = [
  {
    id: 'sample-1',
    role: 'user',
    content: 'Can you explain what machine learning is?',
    timestamp: Date.now() - 300000,
  },
  {
    id: 'sample-2',
    role: 'assistant',
    content: '**Machine Learning** is a subset of artificial intelligence (AI) that enables systems to learn and improve from experience without being explicitly programmed.\n\n### Key Concepts\n\n- **Supervised Learning**: The model learns from labeled training data\n- **Unsupervised Learning**: The model finds patterns in unlabeled data\n- **Reinforcement Learning**: The model learns through trial and error with rewards\n\n### Common Applications\n\n1. Image and speech recognition\n2. Natural language processing\n3. Recommendation systems\n4. Fraud detection\n5. Autonomous vehicles\n\nWould you like me to dive deeper into any of these areas?',
    timestamp: Date.now() - 280000,
  },
  {
    id: 'sample-3',
    role: 'user',
    content: 'Tell me more about natural language processing.',
    timestamp: Date.now() - 240000,
  },
  {
    id: 'sample-4',
    role: 'assistant',
    content: '## Natural Language Processing (NLP)\n\nNLP is a branch of AI focused on the interaction between computers and human language. It combines computational linguistics with statistical and deep learning models.\n\n### Core Tasks in NLP\n\n- **Tokenization**: Breaking text into words or subwords\n- **Named Entity Recognition (NER)**: Identifying entities like people, places, organizations\n- **Sentiment Analysis**: Determining the emotional tone of text\n- **Machine Translation**: Translating between languages (e.g., Google Translate)\n- **Text Summarization**: Condensing long texts into key points\n\n### Modern NLP Models\n\nRecent advances have been driven by **Transformer** architectures, which power models like:\n\n1. **BERT** - Bidirectional understanding of context\n2. **GPT** - Generative text capabilities\n3. **T5** - Text-to-text framework\n\nThese models are pre-trained on massive text corpora and can be fine-tuned for specific tasks.',
    timestamp: Date.now() - 220000,
  },
]

// --- Helpers ---
function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp)
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function formatInline(text: string): React.ReactNode {
  // Handle **bold** and `code` markers
  const parts = text.split(/(\*\*.*?\*\*|`.*?`)/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      )
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={i} className="px-1.5 py-0.5 rounded bg-muted font-mono text-xs">
          {part.slice(1, -1)}
        </code>
      )
    }
    return part
  })
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm leading-relaxed">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// --- Error Boundary ---
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// --- Sub-components (defined as functions, not exported) ---

function TypingIndicator() {
  return (
    <div className="flex items-start gap-3 px-4 md:px-6 py-2">
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-secondary flex items-center justify-center">
        <FiCpu className="w-4 h-4 text-muted-foreground" />
      </div>
      <div className="bg-card/75 backdrop-blur-md border border-white/18 rounded-2xl rounded-tl-md px-4 py-3 shadow-sm">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  )
}

function ChatBubble({
  message,
  onRetry,
}: {
  message: Message
  onRetry?: () => void
}) {
  const isUser = message.role === 'user'
  const isError = message.role === 'error'

  if (isError) {
    return (
      <div className="flex items-start gap-3 px-4 md:px-6 py-2">
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-red-50 flex items-center justify-center">
          <HiExclamationCircle className="w-4 h-4 text-destructive" />
        </div>
        <div className="flex flex-col gap-1.5 max-w-[80%] md:max-w-[70%]">
          <div className="bg-red-50 border border-red-200 rounded-2xl rounded-tl-md px-4 py-3 shadow-sm">
            <p className="text-sm text-destructive leading-relaxed">{message.content}</p>
          </div>
          {onRetry && (
            <button
              onClick={onRetry}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors self-start ml-1"
            >
              <HiArrowPath className="w-3 h-3" />
              Retry
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className={`flex items-start gap-3 px-4 md:px-6 py-2 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${isUser ? 'bg-primary' : 'bg-secondary'}`}>
        {isUser ? (
          <HiUser className="w-4 h-4 text-primary-foreground" />
        ) : (
          <FiCpu className="w-4 h-4 text-muted-foreground" />
        )}
      </div>
      <div className={`flex flex-col gap-1 max-w-[80%] md:max-w-[70%] ${isUser ? 'items-end' : 'items-start'}`}>
        <div
          className={`px-4 py-3 shadow-sm ${isUser ? 'bg-primary text-primary-foreground rounded-2xl rounded-tr-md' : 'bg-card/75 backdrop-blur-md border border-white/18 rounded-2xl rounded-tl-md text-foreground'}`}
        >
          {isUser ? (
            <p className="text-sm leading-relaxed">{message.content}</p>
          ) : (
            renderMarkdown(message.content)
          )}
        </div>
        <span className="text-[11px] text-muted-foreground px-1 tracking-tight">
          {formatTime(message.timestamp)}
        </span>
      </div>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
      <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mb-6 shadow-sm">
        <HiChatBubbleLeftRight className="w-8 h-8 text-muted-foreground" />
      </div>
      <h2 className="text-xl font-semibold text-foreground mb-2 tracking-tight">
        Ask me anything to get started
      </h2>
      <p className="text-sm text-muted-foreground max-w-sm text-center leading-relaxed">
        I can help answer questions, analyze topics, generate ideas, and much more. Type a message below to begin our conversation.
      </p>
    </div>
  )
}

function AgentInfoBar({ isActive }: { isActive: boolean }) {
  return (
    <div className="px-4 md:px-6 py-3 border-t border-border bg-card/50 backdrop-blur-sm">
      <div className="flex items-center gap-3 max-w-3xl mx-auto">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${isActive ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}`} />
          <span className="text-xs text-muted-foreground font-medium">Chat Agent</span>
        </div>
        <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 border-border text-muted-foreground">
          {isActive ? 'Processing...' : 'Ready'}
        </Badge>
      </div>
    </div>
  )
}

// --- Main Page Component ---
export default function Page() {
  const [messages, setMessages] = useState<Message[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [sessionId, setSessionId] = useState('')
  const [showSampleData, setShowSampleData] = useState(false)
  const [lastUserMessage, setLastUserMessage] = useState('')

  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Initialize session ID on mount
  useEffect(() => {
    setSessionId(generateId())
  }, [])

  // Auto-scroll to bottom when messages change or loading changes
  useEffect(() => {
    if (scrollRef.current) {
      const viewport = scrollRef.current.querySelector('[data-radix-scroll-area-viewport]')
      if (viewport) {
        viewport.scrollTop = viewport.scrollHeight
      }
    }
  }, [messages, isLoading, showSampleData])

  const displayMessages = showSampleData && messages.length === 0 ? SAMPLE_MESSAGES : messages

  const handleSendMessage = useCallback(
    async (messageText?: string) => {
      const text = (messageText ?? inputValue).trim()
      if (!text || isLoading) return

      setLastUserMessage(text)
      setInputValue('')

      const userMessage: Message = {
        id: generateId(),
        role: 'user',
        content: text,
        timestamp: Date.now(),
      }

      setMessages((prev) => [...prev, userMessage])
      setIsLoading(true)

      try {
        const result: AIAgentResponse = await callAIAgent(text, CHAT_AGENT_ID, {
          session_id: sessionId,
        })

        if (result.success && result.response) {
          const responseText = extractText(result.response)
          const assistantMessage: Message = {
            id: generateId(),
            role: 'assistant',
            content: responseText || 'I received your message but had no response to share.',
            timestamp: Date.now(),
          }
          setMessages((prev) => [...prev, assistantMessage])
        } else {
          const errorMessage: Message = {
            id: generateId(),
            role: 'error',
            content: result?.error ?? result?.response?.message ?? 'Something went wrong. Please try again.',
            timestamp: Date.now(),
          }
          setMessages((prev) => [...prev, errorMessage])
        }
      } catch (err) {
        const errorMessage: Message = {
          id: generateId(),
          role: 'error',
          content: err instanceof Error ? err.message : 'An unexpected error occurred.',
          timestamp: Date.now(),
        }
        setMessages((prev) => [...prev, errorMessage])
      } finally {
        setIsLoading(false)
        inputRef.current?.focus()
      }
    },
    [inputValue, isLoading, sessionId]
  )

  const handleRetry = useCallback(() => {
    if (lastUserMessage) {
      // Remove the last error message
      setMessages((prev) => {
        const lastIdx = prev.length - 1
        if (lastIdx >= 0 && prev[lastIdx].role === 'error') {
          return prev.slice(0, lastIdx)
        }
        return prev
      })
      handleSendMessage(lastUserMessage)
    }
  }, [lastUserMessage, handleSendMessage])

  const handleNewChat = useCallback(() => {
    setMessages([])
    setInputValue('')
    setIsLoading(false)
    setSessionId(generateId())
    setLastUserMessage('')
    inputRef.current?.focus()
  }, [])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSendMessage()
      }
    },
    [handleSendMessage]
  )

  return (
    <ErrorBoundary>
      <div
        style={{
          ...THEME_VARS,
          backgroundImage: 'linear-gradient(135deg, hsl(0 0% 99%) 0%, hsl(210 10% 98%) 35%, hsl(0 0% 98%) 70%, hsl(220 8% 99%) 100%)',
        }}
        className="min-h-screen h-screen flex flex-col bg-background text-foreground font-sans tracking-tight"
      >
        {/* Header */}
        <header className="flex items-center justify-between px-4 md:px-6 py-3 border-b border-border bg-card/60 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-primary flex items-center justify-center shadow-sm">
              <HiChatBubbleLeftRight className="w-4 h-4 text-primary-foreground" />
            </div>
            <h1 className="text-lg font-semibold tracking-tight text-foreground">Chat</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <label htmlFor="sample-toggle" className="text-xs text-muted-foreground font-medium cursor-pointer select-none">
                Sample Data
              </label>
              <Switch
                id="sample-toggle"
                checked={showSampleData}
                onCheckedChange={setShowSampleData}
              />
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleNewChat}
              className="h-8 gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <HiPlus className="w-4 h-4" />
              <span className="hidden sm:inline text-xs font-medium">New Chat</span>
            </Button>
          </div>
        </header>

        {/* Chat Thread */}
        <div className="flex-1 overflow-hidden">
          {displayMessages.length === 0 && !isLoading ? (
            <EmptyState />
          ) : (
            <ScrollArea ref={scrollRef} className="h-full">
              <div className="max-w-3xl mx-auto py-6 space-y-1">
                {displayMessages.map((msg, idx) => (
                  <ChatBubble
                    key={msg.id}
                    message={msg}
                    onRetry={
                      msg.role === 'error' && idx === displayMessages.length - 1
                        ? handleRetry
                        : undefined
                    }
                  />
                ))}
                {isLoading && <TypingIndicator />}
              </div>
            </ScrollArea>
          )}
        </div>

        {/* Agent Status Bar */}
        <AgentInfoBar isActive={isLoading} />

        {/* Input Bar */}
        <div className="border-t border-border bg-card/60 backdrop-blur-md px-4 md:px-6 py-3">
          <div className="max-w-3xl mx-auto flex items-center gap-3">
            <div className="flex-1 relative">
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type a message..."
                disabled={isLoading}
                className="w-full px-4 py-2.5 bg-secondary/50 border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </div>
            <Button
              onClick={() => handleSendMessage()}
              disabled={isLoading || !inputValue.trim()}
              size="sm"
              className="h-10 w-10 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm disabled:opacity-40"
            >
              {isLoading ? (
                <CgSpinner className="w-4 h-4 animate-spin" />
              ) : (
                <HiPaperAirplane className="w-4 h-4" />
              )}
            </Button>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}
