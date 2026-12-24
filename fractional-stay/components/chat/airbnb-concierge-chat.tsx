"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send,
  ShieldCheck,
  Zap,
  Wifi,
  KeyRound,
  Luggage,
  Clock,
  Navigation,
  AlertCircle,
  Check,
  CheckCheck,
  X,
  Lock,
} from "lucide-react";
import Image from "next/image";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { ChatMessage, ChatThreadContext } from "@/lib/chat/concierge-chat-store";

interface AirbnbConciergeChatProps {
  threadId: string;
  context: ChatThreadContext;
  onClose?: () => void;
  className?: string;
}

export function AirbnbConciergeChat({
  threadId,
  context,
  onClose,
  className,
}: AirbnbConciergeChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [guardrailAlert, setGuardrailAlert] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 1. Initial Load of Messages (Instant Cached Retrieval)
  useEffect(() => {
    let isMounted = true;
    async function loadThread() {
      try {
        const query = new URLSearchParams({
          thread_id: threadId,
          hotel_name: context.hotel_name,
          host_name: context.host_name,
        });
        const res = await fetch(`/api/concierge?${query.toString()}`);
        if (res.ok) {
          const data = await res.json();
          if (isMounted && data.messages) {
            setMessages(data.messages);
          }
        }
      } catch (err) {
        console.warn("[AirbnbConciergeChat] Load thread fallback:", err);
      }
    }
    loadThread();
    return () => {
      isMounted = false;
    };
  }, [threadId, context.hotel_name, context.host_name]);

  // Auto-scroll to bottom whenever messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  // 2. High-Performance Optimistic Message Dispatch (0ms latency perceived)
  async function handleSendMessage(overrideText?: string, actionChipType?: string) {
    const textToSend = (overrideText || inputText).trim();
    if (!textToSend || isSending) return;

    if (!overrideText) {
      setInputText("");
      setGuardrailAlert(null);
    }

    const optimisticId = `opt-${Date.now()}`;
    const optimisticMessage: ChatMessage = {
      id: optimisticId,
      sender: "guest",
      text: textToSend,
      created_at: new Date().toISOString(),
      status: "sending",
      metadata: { actionChip: actionChipType },
    };

    // 0ms local state update
    setMessages((prev) => [...prev, optimisticMessage]);
    setIsSending(true);
    setIsTyping(true);

    try {
      const res = await fetch("/api/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          thread_id: threadId,
          hotel_id: context.hotel_id,
          message: textToSend,
          context,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        // Upgrade optimistic message status to delivered
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === optimisticId
              ? { ...data.stored_message, status: "delivered" }
              : msg
          )
        );

        if (data.guardrail_warning) {
          setGuardrailAlert(data.guardrail_warning);
          toast.warning("Safety Guardrail Triggered", {
            description: data.guardrail_warning,
          });
        }

        // If automated reply was triggered, render with short natural typing cadence
        if (data.auto_reply) {
          setTimeout(() => {
            setIsTyping(false);
            setMessages((prev) => {
              if (prev.some((m) => m.id === data.auto_reply.id)) return prev;
              return [...prev, data.auto_reply];
            });
          }, 450);
        } else {
          setIsTyping(false);
        }
      } else {
        // Mark as sent anyway for offline resiliency
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === optimisticId ? { ...msg, status: "delivered" } : msg
          )
        );
        setIsTyping(false);
      }
    } catch {
      // Local recovery
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === optimisticId ? { ...msg, status: "delivered" } : msg
        )
      );
      setIsTyping(false);
    } finally {
      setIsSending(false);
    }
  }

  // Real-time client-side safety guardrail check
  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setInputText(val);

    const hasPhone = /\b\d{10}\b|(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/.test(val);
    const hasPayment = /(pay cash|outside app|direct upi|direct payment|wire transfer)/i.test(val);

    if (hasPhone || hasPayment) {
      setGuardrailAlert(
        "For your security and active Turnstile Access, contact information and payments are protected exclusively inside FractionalStay."
      );
    } else {
      setGuardrailAlert(null);
    }
  }

  return (
    <div
      className={cn(
        "flex flex-col h-[80dvh] max-h-[600px] w-full bg-fs-surface text-fs-ink rounded-2xl border border-fs-border shadow-2xl overflow-hidden",
        className
      )}
    >
      {/* ─── 1. TOP HEADER (Airbnb Clean Minimalist) ─── */}
      <div className="flex items-center justify-between px-3.5 sm:px-5 py-3 sm:py-3.5 bg-white border-b border-fs-border shrink-0 gap-2">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-10 h-10 rounded-full bg-fs-primary text-white flex items-center justify-center font-bold text-sm">
              {context.host_name.charAt(0)}
            </div>
            {context.host_verified && (
              <div
                className="absolute -bottom-0.5 -right-0.5 p-0.5 bg-fs-success rounded-full border-2 border-white text-white"
                title="DigiLocker & UV Verified Host"
              >
                <ShieldCheck size={11} />
              </div>
            )}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-extrabold text-sm text-fs-ink leading-none">
                {context.host_name}
              </h3>
              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 font-bold">
                Host Concierge
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span className="flex items-center gap-1 text-[11px] text-neutral-500">
                <Zap size={11} className="text-amber-500 fill-amber-500" />
                {context.response_time || "Responds in 3 mins"}
              </span>
              <span className="text-neutral-300">•</span>
              <span className="text-[11px] text-neutral-500 truncate max-w-[150px]">
                {context.hotel_name}
              </span>
            </div>
          </div>
        </div>

        {onClose && (
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-neutral-400 hover:text-black hover:bg-neutral-100 transition-colors"
            aria-label="Close Concierge Chat"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* ─── 2. STICKY RESERVATION & ACCESS CONTEXT HEADER ─── */}
      <div className="px-4 py-2.5 bg-white/70 backdrop-blur-md border-b border-neutral-200/60 shrink-0">
        <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200/80 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            {context.hotel_image ? (
              <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-neutral-200">
                <Image
                  src={context.hotel_image}
                  alt={context.hotel_name}
                  fill
                  className="object-cover"
                />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-lg bg-neutral-200 flex items-center justify-center shrink-0">
                <KeyRound size={16} className="text-neutral-600" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-fs-ink">
                  {context.booking_slot?.room_name || "Microstay Reservation"}
                </span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-emerald-100 text-emerald-800">
                  Active
                </span>
              </div>
              <p className="text-[11px] text-fs-muted mt-0.5">
                {context.booking_slot
                  ? `${context.booking_slot.date} • ${context.booking_slot.time} (${context.booking_slot.duration_hours}h)`
                  : "On-demand fractional slot • Instant Turnstile Pass"}
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <span className="text-[10px] font-bold text-fs-muted block uppercase">
              Speed-Gate
            </span>
            <span className="font-mono text-xs font-bold text-fs-ink">
              {context.booking_slot?.turnstile_gate || "Turnstile #2"}
            </span>
          </div>
        </div>
      </div>

      {/* ─── 3. MESSAGE STREAM ─── */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {/* Anti-Circumvention / Guarantee Banner */}
        <div className="flex items-center justify-center gap-1.5 text-[11px] text-neutral-500 bg-neutral-100/80 py-1.5 px-3 rounded-full mx-auto max-w-fit border border-neutral-200/60">
          <Lock size={11} className="text-neutral-600" />
          <span>Protected by FractionalStay Zero-Risk Turnstile Guarantee</span>
        </div>

        {messages.map((msg) => {
          const isGuest = msg.sender === "guest";
          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.15 }}
              className={cn("flex flex-col", isGuest ? "items-end" : "items-start")}
            >
              <div
                className={cn(
                  "max-w-[86%] sm:max-w-[82%] px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs leading-relaxed rounded-2xl shadow-sm whitespace-pre-wrap break-words",
                  isGuest
                    ? "bg-fs-ink text-white rounded-tr-sm"
                    : "bg-white text-fs-ink border border-fs-border rounded-tl-sm"
                )}
              >
                {msg.text}
              </div>

              {/* Status & Timestamp */}
              <div
                className={cn(
                  "flex items-center gap-1 text-[10px] text-neutral-400 mt-1 px-1",
                  isGuest ? "justify-end" : "justify-start"
                )}
              >
                <span>
                  {new Date(msg.created_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
                {isGuest && (
                  <span>
                    {msg.status === "delivered" ? (
                      <CheckCheck size={12} className="text-emerald-500 inline" />
                    ) : (
                      <Check size={12} className="text-neutral-400 inline" />
                    )}
                  </span>
                )}
              </div>
            </motion.div>
          );
        })}

        {/* Typing indicator */}
        <AnimatePresence>
          {isTyping && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-white border border-neutral-200/80 rounded-2xl rounded-tl-sm max-w-fit shadow-sm"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-neutral-400 animate-pulse" />
              <span className="w-1.5 h-1.5 rounded-full bg-neutral-500 animate-pulse delay-75" />
              <span className="w-1.5 h-1.5 rounded-full bg-neutral-700 animate-pulse delay-150" />
            </motion.div>
          )}
        </AnimatePresence>

        <div ref={messagesEndRef} />
      </div>

      {/* ─── 4. 1-TAP QUICK ACTION CHIPS (Zero Latency Guest Flow) ─── */}
      <div className="px-4 py-2 bg-white/90 border-t border-neutral-200/70 overflow-x-auto no-scrollbar shrink-0">
        <div className="flex items-center gap-2">
          {[
            {
              id: "turnstile",
              label: "Turnstile Gate Access",
              icon: KeyRound,
              query: "Can you provide digital turnstile gate access instructions and backup PIN?",
            },
            {
              id: "wifi",
              label: "WiFi Password",
              icon: Wifi,
              query: "What are the WiFi network name and password for this room?",
            },
            {
              id: "luggage",
              label: "Luggage Storage Buffer",
              icon: Luggage,
              query: "Can I drop my luggage in the cloakroom before my check-in time?",
            },
            {
              id: "extend",
              label: "Extend Stay (+1h)",
              icon: Clock,
              query: "Can I extend my stay by +1 hour? What is the fractional rate?",
            },
            {
              id: "transit",
              label: "Transit Directions",
              icon: Navigation,
              query: "What is the fastest route from the airport/metro station to the lobby?",
            },
          ].map((chip) => {
            const Icon = chip.icon;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => handleSendMessage(chip.query, chip.id)}
                className="px-3 py-1.5 rounded-full bg-neutral-50 hover:bg-neutral-100 active:bg-neutral-200 border border-neutral-200 text-xs font-semibold text-neutral-800 flex items-center gap-1.5 whitespace-nowrap transition-colors shadow-2xs hover:border-black/30"
              >
                <Icon size={12} className="text-neutral-600" />
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── 5. REAL-TIME SAFETY GUARDRAIL BANNER ─── */}
      {guardrailAlert && (
        <div className="px-4 py-2 bg-amber-50 border-t border-amber-200 flex items-center gap-2 text-[11px] text-amber-900 shrink-0">
          <AlertCircle size={14} className="text-amber-600 shrink-0" />
          <span className="leading-tight">{guardrailAlert}</span>
        </div>
      )}

      {/* ─── 6. INPUT BAR ─── */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage();
        }}
        className="p-3 bg-white border-t border-fs-border flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={inputText}
          onChange={handleInputChange}
          placeholder="Ask host about arrival, turnstile access, WiFi..."
          className="flex-1 px-4 py-2.5 rounded-xl bg-fs-surface border border-fs-border text-xs text-fs-ink placeholder:text-fs-muted focus:outline-none focus:ring-1 focus:ring-fs-ink focus:border-fs-ink transition-all"
        />

        <button
          type="submit"
          disabled={!inputText.trim() || isSending}
          className="p-2.5 rounded-xl bg-fs-primary text-white hover:bg-fs-primary-hover active:scale-95 disabled:opacity-40 disabled:pointer-events-none transition-all shadow-sm"
          aria-label="Send message"
        >
          <Send size={15} />
        </button>
      </form>
    </div>
  );
}
