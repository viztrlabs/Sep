import React from 'react';

export default function VirtualTourLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="fixed inset-0 w-screen h-screen overflow-hidden bg-black select-none">
      {children}
    </main>
  );
}
