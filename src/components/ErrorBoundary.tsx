import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Ha ocurrido un error inesperado.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'No fue posible completar esta acción. Verifica tu conexión o permisos.';
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string };
        if (parsed?.error?.includes('Quota exceeded')) {
          friendly = 'Se ha alcanzado el límite diario de consultas. Intenta nuevamente mañana.';
        } else if (parsed?.error?.includes('Missing or insufficient permissions')) {
          friendly = 'No tienes autorización para realizar esta operación en este espacio.';
        }
      } catch {
        // Keep clean fallback message
      }

      return (
        <div className="min-h-dvh bg-[#F7F4EF] text-[#29252E] flex items-center justify-center p-5">
          <div className="max-w-md w-full bg-white/75 border border-[#29252E]/10 rounded-3xl p-6 sm:p-8 text-center shadow-sm">
            <img
              src="/assets/aistudio/Girasol_feliz_con_gafas_azules__1__e266380e.png"
              alt="Girasol 一日三秋"
              className="w-16 h-16 mx-auto mb-5 object-contain opacity-95"
            />
            <h1 className="font-editorial text-2xl font-semibold mb-3">
              Algo necesita tu atención
            </h1>
            <p className="text-sm text-[#29252E]/75 leading-relaxed mb-6">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-medium hover:brightness-95 transition min-h-[44px]"
            >
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
