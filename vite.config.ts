/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// GitHub Pages serves the app from a subfolder; the deploy workflow passes it with --base.
export default defineConfig({
    plugins: [react(), tailwindcss()],
    server: {
        port: 5190,
        // Docker Desktop bind mounts don't always deliver file events on macOS.
        watch: process.env.VITE_POLL ? { usePolling: true, interval: 300 } : undefined,
    },
    preview: { port: 5190 },
    // The charts and database libraries are needed on the first screen, so splitting them out gains nothing.
    build: { chunkSizeWarningLimit: 1000 },
    test: {
        environment: 'jsdom',
        include: ['tests/unit/**/*.test.ts'],
    },
});
