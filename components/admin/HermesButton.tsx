'use client';

import React, { useState, useCallback } from 'react';
import { Send, X, Minimize2, Maximize2, Bot } from 'lucide-react';

interface HermesChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface HermesButtonProps {
  user?: {
    id: string;
    name?: string;
    email?: string;
    role?: 'SUPER_ADMIN' | 'ADMIN' | 'USER' | 'CLIENT';
  } | null;
}

export const HermesButton: React.FC<HermesButtonProps> = ({ user }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<HermesChatMessage[]>([
    {
      id: '1',
      role: 'assistant',
      content: 'Hi! I am Hermes, your AI assistant. How can I help you with VizTR today?',
      timestamp: new Date(),
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isApiAvailable, setIsApiAvailable] = useState(true);

  const sendMessage = useCallback(async () => {
    if (!inputValue.trim() || isSending) return;

    const userMsg: HermesChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    setIsSending(true);

    try {
      const response = await fetch('/api/hermes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user?.id || 'anonymous',
          message: inputValue,
        }),
      });

      const data = await response.json().catch(() => null);
      if (response.ok && data?.content) {
        setIsApiAvailable(true);
        const assistantMsg: HermesChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: data.content,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, assistantMsg]);
      } else {
        const assistantMsg: HermesChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: data?.error || 'Sorry, I am having trouble connecting. Please try again.',
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, assistantMsg]);
      }
    } catch {
      setIsApiAvailable(false);
      const assistantMsg: HermesChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Unable to reach the assistant right now. Please try again shortly.',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } finally {
      setIsSending(false);
    }
  }, [inputValue, isSending, user?.id]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => {
          setIsOpen(true);
          setIsMinimized(false);
        }}
        className="fixed bottom-6 right-6 w-12 h-12 rounded-md bg-[#dbfcff] hover:bg-[#dbfcff]/90 shadow-lg hover:shadow-[#dbfcff]/30 transition-all duration-300 flex items-center justify-center z-50 group cursor-pointer"
        title="Hermes AI Assistant"
      >
        <div className="relative">
          <Bot className="w-6 h-6 text-black" />
          <div className="absolute -top-1 -right-1 w-3 h-3 bg-[#131314] rounded-full flex items-center justify-center">
            <div className="w-1.5 h-1.5 bg-[#dbfcff] rounded-full animate-pulse" />
          </div>
        </div>
        <span className="absolute bottom-full right-0 mb-2 px-2.5 py-1 bg-[#201f20] border border-[#353436] text-[10px] font-mono text-white rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
          Hermes AI
        </span>
      </button>
    );
  }

  return (
    <div
      className={`fixed bottom-6 right-6 z-50 transition-all duration-300 ${
        isMinimized ? 'w-14 h-14' : 'w-80 sm:w-96'
      }`}
    >
      <div className="w-full h-full bg-[#201f20] border border-[#353436] rounded-lg shadow-2xl shadow-black/50 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-3 border-b border-[#353436] bg-[#131314] rounded-t-lg">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-md bg-[#dbfcff]/20 border border-[#dbfcff]/40 flex items-center justify-center">
              <Bot className="w-4 h-4 text-[#dbfcff]" />
            </div>
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-1">
                Hermes AI Assistant
                <span
                  className={`text-[10px] ${isApiAvailable ? 'text-[#dbfcff]' : 'text-[#71717A]'}`}
                >
                  {isApiAvailable ? '●' : '○'}
                </span>
              </div>
              <div className="text-[9px] text-[#71717A]">
                {user ? `${user.name || user.email}` : 'AI Assistant'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setIsMinimized(true)}
              className="p-1 rounded hover:bg-[#353436] text-[#A1A1AA] hover:text-white transition-colors"
              title="Minimize"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setIsOpen(false);
                setIsMinimized(false);
              }}
              className="p-1 rounded hover:bg-[#353436] text-[#A1A1AA] hover:text-white transition-colors"
              title="Close"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {!isMinimized && (
          <>
            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-3 space-y-3 max-h-60">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] px-3 py-2 rounded-lg text-xs font-mono ${
                      msg.role === 'user'
                        ? 'bg-[#dbfcff]/20 text-white border border-[#dbfcff]/40'
                        : 'bg-[#131314] text-[#E4E4E7] border border-[#353436]'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}
              {isSending && (
                <div className="flex justify-start">
                  <div className="max-w-[85%] px-3 py-2 rounded-lg text-xs font-mono bg-[#131314] text-[#E4E4E7] border border-[#353436]">
                    Hermes is thinking...
                  </div>
                </div>
              )}
            </div>

            {/* Input */}
            <div className="p-2 border-t border-[#353436]">
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={isApiAvailable ? "Ask Hermes..." : "Simulation mode - ask anything"}
                  className="flex-1 px-2.5 py-1.5 bg-[#131314] border border-[#353436] rounded-md text-xs text-white placeholder-[#71717A] focus:outline-none focus:border-[#dbfcff]"
                  disabled={isSending}
                />
                <button
                  onClick={sendMessage}
                  disabled={!inputValue.trim() || isSending}
                  className="p-1.5 rounded-md bg-[#dbfcff] text-black hover:bg-[#dbfcff]/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  title="Send"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default HermesButton;
