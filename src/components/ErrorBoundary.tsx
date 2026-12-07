import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'حدث خطأ غير متوقع في التطبيق',
    };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#F8F9FA] text-[#14171A] flex items-center justify-center p-6"
        >
          <div className="max-w-lg w-full bg-white border border-[#E2E5E9] rounded-xl p-8">
            <h1 className="text-xl font-bold mb-2">تعذّر إكمال العملية الحالية</h1>
            <p className="text-sm text-[#4A525D] leading-relaxed mb-6">
              حدث خلل تقني أثناء الاتصال بقاعدة البيانات أو عرض المكون. يمكنك إعادة تحميل الصفحة للمتابعة.
            </p>
            <div className="bg-[#F8F9FA] border border-[#E2E5E9] rounded-lg p-3 text-xs font-mono text-[#4A525D] break-words mb-6" dir="ltr">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#1D4ED8] text-white text-sm font-medium rounded-lg hover:bg-[#1E40AF] transition-colors cursor-pointer"
            >
              إعادة تحميل المنصة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
