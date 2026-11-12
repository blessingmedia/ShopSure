import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ShopSure runtime error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#f5faf6] px-6 text-center">
          <div className="max-w-sm rounded-2xl border border-[#dce9df] bg-white p-6 shadow-card">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-brand-700">
              ShopSure
            </p>
            <h2 className="mt-3 text-xl font-black text-ink">Something went wrong</h2>
            <p className="mt-2 text-sm leading-5 text-subtle">
              The prototype hit an unexpected UI error. Refreshing usually restores the app.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-5 rounded-full bg-brand-700 px-5 py-2.5 text-sm font-bold text-white"
            >
              Reload app
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}