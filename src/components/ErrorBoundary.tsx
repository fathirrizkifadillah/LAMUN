import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Tetap tenang tanpa menampilkan stack trace teknis ke warga
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] bg-[#F7F6F3] text-[#111111] flex items-center justify-center p-5">
          <main className="w-full max-w-md rounded-md border border-[#DFDDD6] bg-white p-6 space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-[0.06em] text-[#5C5B57]">
                LAMUN · Desa Muncang
              </p>
              <h1 className="text-lg font-extrabold text-[#111111]">
                Halaman Mengalami Kendala
              </h1>
              <p className="text-xs text-[#5C5B57] leading-relaxed">
                Maaf, tampilan sempat terhenti. Tekan tombol muat ulang di bawah, atau hubungi
                langsung nomor darurat jika mendesak.
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="pressable cursor-pointer w-full min-h-[48px] rounded-md bg-[#111111] text-white text-sm font-bold"
              >
                Muat Ulang Halaman
              </button>
              <a
                href="tel:112"
                className="pressable w-full min-h-[48px] rounded-md border border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C] text-sm font-bold flex items-center justify-center"
              >
                Telepon Darurat 112
              </a>
            </div>
          </main>
        </div>
      );
    }

    return this.props.children;
  }
}
