"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, MessageSquare, Send, Sparkles, X, Loader2, ArrowDown } from "lucide-react";
import { useAiChat } from "@/components/site/ai-chat-context";
import { API_URL } from "@/lib/api";
import { cn } from "@/lib/utils";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTIONS = [
  "What is Nihal's core tech stack?",
  "Tell me about Sparq & RentEase",
  "Is he available for contract / remote hire?",
  "How do I initialize contact with him?",
];

const GREETING: Message = {
  role: "assistant",
  content:
    "Hi! I'm Nihal's AI Assistant.\n\nAsk me anything about his stack, production projects (Sparq, RentEase, Mentora, SunCart, etc.), skills, or availability — or pick a prompt below.",
};

/**
 * Visitor-facing Agentic AI assistant with real-time SSE streaming.
 * Styled in dark OS terminal / cyber HUD theme.
 */
export function ChatWidget() {
  const { isOpen, closeChat, toggleChat, unreadCount, showTeaser, dismissTeaser } = useAiChat();
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState("");
  const [atBottom, setAtBottom] = useState(true);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const answerRef = useRef("");

  useEffect(() => {
    const node = scrollRef.current;
    if (!node || !atBottom) return;
    node.scrollTop = node.scrollHeight;
  }, [messages, streaming, isOpen, atBottom]);

  function trackScroll() {
    const node = scrollRef.current;
    if (!node) return;
    const distance = node.scrollHeight - node.scrollTop - node.clientHeight;
    setAtBottom(distance < 56);
  }

  function jumpToLatest() {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
    setAtBottom(true);
  }

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeChat();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeChat]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  async function send(text: string) {
    const question = text.trim();
    if (!question || streaming) return;

    const history: Message[] = [
      ...messages.filter((m) => m.content !== GREETING.content),
      { role: "user", content: question },
    ];
    setMessages([
      ...messages,
      { role: "user", content: question },
      { role: "assistant", content: "" },
    ]);
    setInput("");
    setError("");
    setStreaming(true);

    requestAnimationFrame(() => {
      const node = scrollRef.current;
      if (node) node.scrollTop = node.scrollHeight;
      setAtBottom(true);
    });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(`${API_URL}/ai/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({ messages: history.slice(-20) }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(body?.message ?? "The assistant is currently unavailable.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      answerRef.current = "";

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          const data = frame
            .split("\n")
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trim())
            .join("");

          if (!data) continue;

          let event: { type?: string; text?: string; message?: string };
          try {
            event = JSON.parse(data) as typeof event;
          } catch {
            continue;
          }

          if (event.type === "delta" && event.text) {
            answerRef.current += event.text;
            const answer = answerRef.current;
            setMessages((current) => {
              const next = [...current];
              next[next.length - 1] = { role: "assistant", content: answer };
              return next;
            });
          }

          if (event.type === "error") {
            setError(event.message ?? "The assistant encountered a transient error.");
          }
        }
      }

      if (!answerRef.current.trim()) {
        setError((previous) => previous || "No response received. Please try again.");
      }
    } catch (cause) {
      if ((cause as Error).name !== "AbortError") {
        setError(cause instanceof Error ? cause.message : "Connection failed.");
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
      setMessages((current) =>
        current.filter((m, index) => !(index === current.length - 1 && m.role === "assistant" && !m.content)),
      );
    }
  }

  return (
    <>
      {/* ── Attraction Callout Banner (anchored to the left of the launcher button) ── */}
      {!isOpen && showTeaser && (
        <div
          onClick={toggleChat}
          style={{ position: "fixed" }}
          className="fixed right-[4.25rem] md:right-20 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-10 [@media(max-height:540px)]:hidden z-[69] w-max max-w-[calc(100vw-6rem)] sm:max-w-xs flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl hud !border-acc/40 !bg-[#02040a] text-slate-100 shadow-[0_12px_36px_rgba(0,0,0,0.85)] cursor-pointer hover:border-acc transition-colors duration-200 group animate-in fade-in slide-in-from-right-3"
        >
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
          </span>
          <span className="font-mono text-xs text-slate-200 group-hover:text-acc transition-colors font-medium whitespace-nowrap">
            Ask Nihal&apos;s AI Agent
          </span>
          <span className="font-mono text-[9.5px] uppercase tracking-wider text-acc bg-acc/10 px-1.5 py-0.5 rounded border border-acc/30 shrink-0">
            ⚡ Live
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              dismissTeaser();
            }}
            className="text-slate-500 hover:text-slate-300 ml-0.5 p-0.5 transition-colors cursor-pointer"
            aria-label="Dismiss greeting"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* ── Main Floating Launcher Button (Fixed Bottom-Right) ── */}
      <button
        type="button"
        onClick={toggleChat}
        aria-label={isOpen ? "Close assistant" : "Ask Nihal's Agentic AI"}
        aria-expanded={isOpen}
        style={{ position: "fixed" }}
        className={cn(
          "fixed right-4 md:right-6 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-10 z-[70] grid h-11 w-11 sm:h-12 sm:w-12 place-items-center rounded-2xl hud !border-acc/50 !bg-[#02040a] text-acc shadow-[0_0_24px_rgba(0,0,0,0.85)] transition-[transform,border-color,color] duration-200 hover:scale-105 hover:border-acc active:scale-95 cursor-pointer",
          isOpen && "rotate-90 !border-red-400/40 text-red-400 shadow-[0_0_20px_rgba(248,113,113,0.3)]",
        )}
      >
        {isOpen ? <X size={20} /> : <Bot size={22} className="text-acc" />}
        {!isOpen && unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-[10px] font-bold text-white grid place-items-center animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.9)]">
            {unreadCount}
          </span>
        )}
      </button>

      {/* ── Chat Window Dialog ── */}
      <div
        style={{ position: "fixed" }}
        data-lenis-prevent
        className={cn(
          "fixed inset-x-3 md:inset-auto md:right-6 bottom-[calc(8.5rem+env(safe-area-inset-bottom))] md:bottom-24 z-[85] md:w-[25rem] max-h-[min(32rem,calc(100dvh-11.5rem))] flex flex-col origin-bottom-right overflow-hidden rounded-2xl hud !border-white/15 !bg-[#02040a] shadow-[0_24px_70px_rgba(0,0,0,0.95)] transition-[transform,opacity] duration-200",
          isOpen
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
            : "pointer-events-none translate-y-3 scale-95 opacity-0",
        )}
        role="dialog"
        aria-label="Agentic AI assistant"
        aria-hidden={!isOpen}
      >
        {/* Terminal Header */}
        <div className="shrink-0 flex items-center justify-between border-b border-white/10 px-4 py-3 bg-[#050814]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
            </div>
            <div className="min-w-0 ml-1">
              <p className="font-mono text-xs font-semibold text-slate-200 flex items-center gap-1.5 truncate">
                <Sparkles size={13} className="text-acc shrink-0" />
                ai-agent.sh
              </p>
              <p className="font-mono flex items-center gap-1.5 text-[9.5px] uppercase tracking-widest text-slate-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {streaming ? "streaming telemetry…" : "agentic ai · ready"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeChat}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/5 transition-colors cursor-pointer shrink-0"
            aria-label="Close assistant"
          >
            <X size={15} />
          </button>
        </div>

        {/* Messages Body (flex-1 min-h-0 guarantees smooth inner scrolling & zero overlap) */}
        <div className="relative flex-1 min-h-0 flex flex-col">
          <div
            ref={scrollRef}
            onScroll={trackScroll}
            onWheel={(e) => e.stopPropagation()}
            data-lenis-prevent
            className="thin-scroll flex-1 min-h-[10rem] space-y-3 overflow-y-auto overscroll-contain p-3.5"
          >
            {messages.map((message, index) => (
              <div
                key={index}
                className={cn(
                  "flex",
                  message.role === "user" ? "justify-end" : "justify-start",
                )}
              >
                <div
                  className={cn(
                    "max-w-[90%] whitespace-pre-wrap break-words rounded-xl px-3.5 py-2.5 text-[12px] leading-relaxed font-mono",
                    message.role === "user"
                      ? "rounded-xl border border-acc/45 bg-acc/20 text-white"
                      : "rounded-xl border border-white/10 bg-[#080e1f] text-slate-100",
                  )}
                >
                  {message.role === "assistant" && (
                    <div className="font-mono text-[9px] uppercase tracking-widest text-acc mb-1.5 flex items-center gap-1">
                      <Bot size={11} />
                      AI Agent
                    </div>
                  )}
                  {message.content || (streaming ? <span className="text-acc animate-pulse">▍</span> : "")}
                </div>
              </div>
            ))}
          </div>

          {/* Jump to latest pill */}
          {!atBottom && messages.length > 1 && (
            <button
              type="button"
              onClick={jumpToLatest}
              className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full border border-acc/40 bg-[#050816]/95 px-3 py-1 font-mono text-[10.5px] text-acc shadow-lg transition-colors hover:border-acc cursor-pointer"
            >
              <ArrowDown size={12} />
              Jump to latest
            </button>
          )}
        </div>

        {/* Error notice */}
        {error ? (
          <p className="shrink-0 mx-3.5 mb-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 font-mono text-[11px] text-red-400">
            {error}
          </p>
        ) : null}

        {/* Quick Suggestion Chips */}
        {messages.length <= 1 ? (
          <div className="shrink-0 flex flex-wrap gap-1.5 px-3.5 pb-2.5 pt-2 border-t border-white/10 bg-[#030612]">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => void send(suggestion)}
                className="chip !text-[10.5px] !py-1 !px-2.5 !bg-[#0a1226] !border-white/15 text-slate-200 hover:text-acc hover:border-acc/60 transition-colors cursor-pointer text-left"
              >
                {suggestion}
              </button>
            ))}
          </div>
        ) : null}

        {/* Input Form */}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void send(input);
          }}
          className="shrink-0 flex items-center gap-2 border-t border-white/10 p-3 bg-[#050814]"
        >
          <span className="font-mono text-acc text-xs pl-1 font-bold">{">"}</span>
          <input
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask AI agent about Nihal..."
            aria-label="Message prompt"
            className="h-9 min-w-0 flex-1 rounded-xl border border-white/15 bg-[#091124] px-3 font-mono text-xs text-white outline-none placeholder:text-slate-400 focus:border-acc/60"
          />
          <button
            type="submit"
            disabled={streaming || !input.trim()}
            aria-label="Send message"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl btn-primary text-white transition-opacity disabled:opacity-40 cursor-pointer"
          >
            {streaming ? (
              <Loader2 size={15} className="animate-spin text-acc" />
            ) : (
              <Send size={15} />
            )}
          </button>
        </form>
      </div>
    </>
  );
}
